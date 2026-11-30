// A deliberately narrow positive semantic pilot. Unknown event changes keep
// all existing ART scenarios. This module has no parser/runtime dependencies.
export const EVENT_FILE='dev/src/ui/events.js';
export const EVENT_NODE_PROOF='campaign-node-guard-v1';
export const EVENT_NODE_CASES=Object.freeze(['expedition','combat']);
export function validateEventSelection(plan){
 if(plan.art_event_proof===undefined)return plan;
 if(plan.scope!=='focused'||plan.art_event_proof!==EVENT_NODE_PROOF||
    !plan.paths.includes(EVENT_FILE))throw Error('Invalid ART event proof');
 return plan;
}
export function eventArtPaths(plan){
 validateEventSelection(plan);
 return plan.art_event_proof===EVENT_NODE_PROOF
   ? plan.paths.filter(p=>p!==EVENT_FILE):plan.paths;
}
