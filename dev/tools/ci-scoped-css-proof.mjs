// Not a general CSS parser: a deliberately restricted lexical proof of
// byte equality outside existing simple scoped paint declarations. Unknown
// syntax is never an exemption. Top-level at-rule bodies are opaque.
import { git, changedPaths } from './ci-inputs.mjs';
import { isDoc } from './ci-policy.mjs';
import { MODE_CSS, SCOPED_CSS_PROOF, modeCssPaths, scopedCssCandidate, validateScopedCssSelection } from './ci-scoped-css-policy.mjs';

const PAINT=/^(\s*(?:color|background-color|border-color|border-(?:top|right|bottom|left)-color|outline-color|text-decoration-color|fill|stroke)\s*:\s*)(?:#[a-f0-9]{3,4}|#[a-f0-9]{6}|#[a-f0-9]{8}|transparent|currentcolor)(\s*)$/i;
const SIMPLE=/^(?:[ \t\r\n>]|[.#][a-zA-Z_][\w-]*|[a-zA-Z][\w-]*|\*|:{1,2}(?:hover|focus|focus-visible|active|disabled|checked|before|after)(?![\w-]))+$/;
function scopedSelector(prelude,root){
  // Remove only leading comments/whitespace; they are retained verbatim in
  // the skeleton. Unknown selector syntax (including :has/:is, sibling
  // combinators, attribute syntax, escaping) simply receives no masking.
  const selector=prelude.replace(/^(?:\s|\/\*[\s\S]*?\*\/)*/,'').trim();
  return selector.length>0&&selector.split(',').every(raw=>{
    const s=raw.trim();
    if(s===root)return true;
    if(!s.startsWith(root)||!/[ \t\r\n>]/.test(s[root.length]||''))return false;
    const tail=s.slice(root.length);
    return SIMPLE.test(tail)&&!/[+~\\()[\]@]/.test(tail);
  });
}

// Visit only top-level delimiters, with CSS comments, quoted strings,
// escaped characters, () and [] handled before braces/semicolons.
function topLevel(source,visitor){
  let brace=0,par=0,bracket=0,quote=null,comment=false;
  for(let i=0;i<source.length;i++){
    const c=source[i],next=source[i+1];
    if(comment){if(c==='*'&&next==='/'){comment=false;i++;}continue;}
    if(quote){
      if(c==='\\'){if(i+1>=source.length)return false;i++;continue;}
      if(c===quote)quote=null;
      else if(c==='\n'||c==='\r')return false;
      continue;
    }
    if(c==='/'&&next==='*'){comment=true;i++;continue;}
    if(c==='"'||c==="'"){quote=c;continue;}
    if(c==='\\'){if(i+1>=source.length)return false;i++;continue;}
    if(c==='('){par++;continue;}
    if(c===')'){if(--par<0)return false;continue;}
    if(c==='['){bracket++;continue;}
    if(c===']'){if(--bracket<0)return false;continue;}
    if(par||bracket)continue;
    if(c==='{'){if(brace++===0)visitor('open',i);continue;}
    if(c==='}'){if(--brace<0)return false;if(brace===0)visitor('close',i);continue;}
    if(c===';'&&brace===0)visitor('semicolon',i);
  }
  return !brace&&!par&&!bracket&&!quote&&!comment;
}
function paintBody(body){
  // No nested declarations/rules. Keep every unknown property/value byte.
  const edits=[];let cursor=0,nested=false;
  const check=end=>{
    const raw=body.slice(cursor,end),m=PAINT.exec(raw);
    if(m)edits.push([cursor+m[1].length,end-m[2].length]);
    cursor=end+1;
  };
  if(!topLevel(body,(kind,i)=>{if(kind==='semicolon')check(i);else nested=true;})||nested)return null;
  check(body.length);
  let skeleton='',start=0;
  for(const [a,b] of edits){skeleton+=body.slice(start,a)+'[CI_SCOPED_PAINT]';start=b;}
  return skeleton+body.slice(start);
}
function skeleton(source,root){
  // Sentinel may not be supplied by the file itself.
  if(typeof source!=='string'||source.includes('[CI_SCOPED_PAINT]'))return null;
  let preludeStart=0,bodyStart=-1,prelude='',cursor=0,out='',invalid=false;
  const ok=topLevel(source,(kind,i)=>{
    if(kind==='semicolon'){preludeStart=i+1;return;}
    if(kind==='open'){prelude=source.slice(preludeStart,i);bodyStart=i+1;return;}
    if(bodyStart<0){invalid=true;return;}
    if(scopedSelector(prelude,root)){
      const masked=paintBody(source.slice(bodyStart,i));
      if(masked!==null){
        out+=source.slice(cursor,bodyStart)+masked;cursor=i;
      }
    }
    preludeStart=i+1;bodyStart=-1;
  });
  return ok&&!invalid?out+source.slice(cursor):null;
}
export function compareScopedCss(before,after,file){
  const root=Object.hasOwn(MODE_CSS,file)?MODE_CSS[file]:null;
  if(!root||before===after)return null;
  const a=skeleton(before,root),b=skeleton(after,root);
  return a!==null&&a===b?SCOPED_CSS_PROOF:null;
}
export function proveScopedCss(base,head,cwd=process.cwd()){
  try{
    const paths=changedPaths(base,head,cwd);
    if(!scopedCssCandidate(paths,isDoc))return null;
    for(const p of modeCssPaths(paths,isDoc)){
      const a=git(['show',base+':'+p],cwd),b=git(['show',head+':'+p],cwd);
      if(compareScopedCss(a,b,p)!==SCOPED_CSS_PROOF)return null;
    }
    return SCOPED_CSS_PROOF;
  }catch{return null;}
}
// The gate checks the complete actual event diff independently of the
// planner. A valid proof for a superset must not authorize an omitted path.
export function verifyFocusedPaths(plan,eventName,event,head,cwd=process.cwd()){
  if(!['pull_request','push'].includes(eventName))throw Error('Focused execution requires actual PR/push diff');
  const base=eventName==='pull_request'?event.pull_request?.base?.sha:event.before;
  const actual=changedPaths(base,head,cwd);
  if(JSON.stringify(actual)!==JSON.stringify(plan.paths))
    throw Error('Focused plan paths do not match complete checkout diff');
  return actual;
}
export function verifyScopedCssPlan(plan,eventName,event,head,cwd=process.cwd()){
  validateScopedCssSelection(plan,isDoc);
  if(plan.scoped_css_proof===undefined)return;
  verifyFocusedPaths(plan,eventName,event,head,cwd);
  const base=eventName==='pull_request'?event.pull_request?.base?.sha:event.before;
  if(!['pull_request','push'].includes(eventName)||proveScopedCss(base,head,cwd)!==plan.scoped_css_proof)
    throw Error('Scoped CSS proof does not match actual checkout diff');
}
