// LEGEND-05B: retain the existing Baron entry point, fixed squads and model.
import { baronBH9EventModel } from '../../logic/baron-bh9-event.js';
import { BARON_BH9_ENCOUNTERS } from '../../data/baron-legend-encounters.js';
import { S } from '../../core/state.js';
import { legendDossierHtml, legendStage, mountLegendDossier, registerLegendBaron, LEGEND_UI } from './legend.js';
function legendBaronModel(save){
 const model=baronBH9EventModel(save);
 return {...model,requirements:BARON_BH9_ENCOUNTERS.requirements,hero:save.roster.baron_legend,owned:model.unlocked};
}
registerLegendBaron(legendBaronModel);
function selectBaronStage(i){
 if(!Number.isInteger(i)||i<0||i>4)return false;
 LEGEND_UI.stage.baron_legend=i;LEGEND_UI.tab='stages';return true;
}
function baronJourneyHtml(save,active=legendStage(legendBaronModel(save))){
 // Shared shell uses data-bh9-start / data-bh9-stage / data-open with the existing delegates.
 return legendDossierHtml(legendBaronModel(save),save,active);
}
function renderBaronJourney(){
 const root=document.getElementById('view');
 if(root){root.innerHTML=baronJourneyHtml(S);mountLegendDossier('baron_legend');}
}
export { baronJourneyHtml, selectBaronStage, renderBaronJourney };
