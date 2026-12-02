// Positive scope contract: only existing paint declarations inside these
// reviewed mode roots can bypass unrelated HUD/gear/recycler/item acceptance.
// All shared CSS, imports, layout, selector additions and mixed runtime edits
// retain the previous routing. No inference from filename alone.
export const SCOPED_CSS_PROOF='scoped-mode-paint-values-v1';
export const MODE_CSS=Object.freeze({
  'dev/src/styles/roster-art.css':'.roster-art',
  'dev/src/styles/raid-art.css':'.raid-art',
  'dev/src/styles/squad-art.css':'#sq-art',
  'dev/src/styles/battle-result-art.css':'#battle .br-result',
});
export function modeCssPaths(paths,isDoc){
  return paths.filter(p=>!isDoc(p)&&p!=='dev/version.json');
}
export function scopedCssCandidate(paths,isDoc){
  if(!Array.isArray(paths))return false;
  const code=modeCssPaths(paths,isDoc);
  return code.length>0&&code.every(p=>Object.hasOwn(MODE_CSS,p));
}
export function validateScopedCssSelection(plan,isDoc){
  if(plan.scoped_css_proof===undefined)return plan;
  if(plan.scope!=='focused'||plan.scoped_css_proof!==SCOPED_CSS_PROOF||
     plan.art_event_proof!==undefined||!scopedCssCandidate(plan.paths,isDoc))
    throw Error('Invalid scoped CSS proof');
  return plan;
}
