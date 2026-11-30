// Only campaign-node validation is admitted. Byte-exact equality outside
// ONE direct click-handler branch; both versions must satisfy the same
// side-effect-limited grammar. No generic function-name based exemption.
import { parse } from 'acorn';
import { git, changedPaths } from './ci-inputs.mjs';
import { EVENT_FILE, EVENT_NODE_PROOF } from './ci-event-policy.mjs';
const ast=s=>parse(s,{ecmaVersion:'latest',sourceType:'module'});
function normalized(node){
 return JSON.stringify(node,(k,v)=>['start','end','loc','raw'].includes(k)?undefined:v);
}
const expr=s=>ast(s).body[0].expression;
const statements=s=>ast(s).body.map(normalized);
const equal=(a,b)=>normalized(a)===normalized(b);
const guard=expr('d.node !== undefined');
const oldTail=statements("closeInfo(true); if (BT && BT.B) leaveBattle(); openSquadSel('camp', +d.node);");
const newTail=statements("closeInfo(true); if (BT && BT.B) leaveBattle(); openSquadSel('camp', i);");
const oldReturn=oldTail[2],newReturn=newTail[2];
const initialization=statements('const i=Number(d.node);')[0];
const terms=['Number.isInteger(i)','NODES[i]','nodeOpen(i)'].map(expr);
function predicate(n){
 if(!n)return false;
 if(n.type==='UnaryExpression'&&n.operator==='!')return terms.some(t=>equal(n.argument,t));
 return n.type==='LogicalExpression'&&['&&','||'].includes(n.operator)&&predicate(n.left)&&predicate(n.right);
}
function tailMatches(body,tail,ret){
 return body.length===3&&normalized(body[0])===tail[0]&&normalized(body[1])===tail[1]&&
   body[2].type==='ReturnStatement'&&normalized({type:'ExpressionStatement',expression:body[2].argument})===ret;
}
function admitted(branch){
 if(branch.type!=='IfStatement'||branch.alternate||!equal(branch.test,guard)||branch.consequent.type!=='BlockStatement')return false;
 const body=branch.consequent.body;
 if(tailMatches(body,oldTail,oldReturn))return true;
 if(body.length!==5||normalized(body[0])!==initialization)return false;
 const gate=body[1];
 return gate.type==='IfStatement'&&!gate.alternate&&gate.consequent.type==='ReturnStatement'&&
   gate.consequent.argument===null&&predicate(gate.test)&&tailMatches(body.slice(2),newTail,newReturn);
}
function locate(source){
 const candidates=ast(source).body.filter(n=>{
  const e=n.expression;
  return n.type==='ExpressionStatement'&&e?.type==='CallExpression'&&
    equal(e.callee,expr('document.addEventListener'))&&e.arguments.length===2&&
    e.arguments[0].type==='Literal'&&e.arguments[0].value==='click'&&
    e.arguments[1].type==='ArrowFunctionExpression'&&e.arguments[1].body.type==='BlockStatement';
 });
 if(candidates.length!==1)return null;
 const matches=candidates[0].expression.arguments[1].body.body.filter(n=>n.type==='IfStatement'&&equal(n.test,guard));
 return matches.length===1&&admitted(matches[0])?matches[0]:null;
}
export function compareEventSource(before,after){
 try{
  if(before===after)return null;
  const a=locate(before),b=locate(after);
  if(!a||!b)return null;
  const skeleton=(s,n)=>s.slice(0,n.start)+'[CI_CAMPAIGN_NODE]'+s.slice(n.end);
  return skeleton(before,a)===skeleton(after,b)?EVENT_NODE_PROOF:null;
 }catch{return null;}
}
export function proveEventSelection(base,head,cwd=process.cwd()){
 try{
  const paths=changedPaths(base,head,cwd);
  if(!paths.includes(EVENT_FILE))return null;
  // Router/proof changes must use the unfiltered candidate bootstrap path.
  if(paths.some(p=>p.startsWith('dev/tools/ci-')||p.startsWith('.github/workflows/')))return null;
  return compareEventSource(git(['show',base+':'+EVENT_FILE],cwd),git(['show',head+':'+EVENT_FILE],cwd));
 }catch{return null;}
}
export function verifyEventPlan(plan,eventName,event,head,cwd=process.cwd()){
 if(plan.art_event_proof===undefined)return;
 const base=eventName==='pull_request'?event.pull_request?.base?.sha:event.before;
 if(!['pull_request','push'].includes(eventName)||proveEventSelection(base,head,cwd)!==plan.art_event_proof)
   throw Error('ART event proof does not match actual checkout diff');
}
