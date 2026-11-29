// ABIL-01D/A — R3 deterministic combat-local state; no DOM, saves, RNG or account mutations.
// Integration must supply actual resolved events, not attempted effects. Experimental until all kits and UI are ready.
function factionSides(){return ['A','B'];}

function unitFor(B,uid){return B.units.find(u=>u.uid===uid);}

function factionUnit(u){return !!(u?.alive&&u.def?.f?.includes('atr'));}

function atreidesEligible(B,u){const s=B.atreides?.sides[u?.side];return !!(u?.alive&&s&&(factionUnit(u)||(s.leader==='muaddib'&&u.def?.f?.includes('frem'))));}

function initializeAtreides(B){if(B.atreides)throw Error('Atreides state already initialized');const sides={};for(const side of factionSides()){const leader=B.leader[side];const lv=B.units.find(u=>u.side===side&&u.idx===0&&u.def.id===leader)?.sk?.leader||1;const cap=leader==='leto'?6:leader==='muaddib'?8:0;const initial=cap===6?(lv>=6?2:1):cap===8?(lv>=6?3:2):0;sides[side]={leader,cap,points:initial,cover:null,breach:null,voice:{},stats:{initial,earned:0,spent:0,wasted:0,reset:0,causes:{},commands:{}}};}B.atreides={sides,serial:0,root:null};return B.atreides;}

function beginAtreidesRoot(B,actor){const a=B.atreides;if(!a)return false;if(a.root)throw Error('Previous Atreides root not closed');if(!actor?.alive||unitFor(B,actor.uid)!==actor)throw Error('Invalid Atreides root actor');a.root={id:++a.serial,actor:actor.uid,side:actor.side,credits:{A:null,B:null},spent:false,helpers:[],covered:null,gl:false};return true;}

function earnCandidate(B,side,cause){const a=B.atreides,s=a?.sides[side],root=a?.root;if(!s?.cap||!root||root.credits[side]||root.spent&&root.side===side||!B.units.some(u=>u.side===side&&atreidesEligible(B,u)))return false;root.credits[side]=cause;return true;}

function spendAtreides(B,actor,cost,command,legal){const a=B.atreides,s=a?.sides[actor?.side],root=a?.root;if(!root||root.actor!==actor?.uid||root.spent||!atreidesEligible(B,actor)||legal!==true||![1,2,3].includes(cost)||typeof command!=='string'||!command||s.points<Math.max(1,cost-(s.discount?1:0)))return false;cost=Math.max(1,cost-(s.discount?1:0));delete s.discount;s.points-=cost;s.stats.spent+=cost;s.stats.commands[command]=(s.stats.commands[command]||0)+1;root.spent=true;root.credits[actor.side]=null;return true;}

function grantProphecy(B,actor){const a=B.atreides,s=a?.sides[actor?.side],root=a?.root;if(!root||root.actor!==actor?.uid||root.gl||s?.leader!=='muaddib'||actor.def.id!=='muaddib'||!actor.alive||B.over||B.wavePending||s.prophecyGranted||!actor.glOn||!actor.glUsed)return false;root.gl=true;s.prophecyGranted=true;const gain=Math.min(2,s.cap-s.points);s.points+=gain;s.stats.earned+=gain;s.stats.wasted+=2-gain;s.stats.causes.prophecy=(s.stats.causes.prophecy||0)+gain;return true;}

function clearInvalidAtreides(B){const a=B.atreides;if(!a)return;for(const side of factionSides()){const s=a.sides[side];if(s.cover){const p=unitFor(B,s.cover.protector),t=unitFor(B,s.cover.target);if(!p?.alive||!t?.alive||p.side!==side||t.side!==side||p.fx?.isolation||t.fx?.isolation||!t.fx?.atrCover) {if(t)delete t.fx.atrCover;s.cover=null;}}if(s.breach){const t=unitFor(B,s.breach.target);if(!t?.alive||t.side===side||!t.fx?.['atrBreach'+side]){if(t)delete t.fx['atrBreach'+side];s.breach=null;}}for(const uid of Object.keys(s.voice)){const t=unitFor(B,uid);if(!t?.alive||!t.fx?.voiced||t.side===side)delete s.voice[uid];}}}

function finishAtreidesRoot(B){const a=B.atreides,root=a?.root;if(!root)return false;clearInvalidAtreides(B);for(const side of factionSides()){const s=a.sides[side];for(const k of ['cover','breach']){const link=s[k];if(link&&link.target===root.actor&&link.created<root.id){link.turns--;if(link.turns<=0){const t=unitFor(B,link.target);if(t)delete t.fx[k==='cover'?'atrCover':'atrBreach'+side];s[k]=null;}}}if(s.discount?.owner===root.actor&&s.discount.root<root.id)delete s.discount;const cause=root.credits[side];if(cause&&s.cap&&B.units.some(u=>u.side===side&&atreidesEligible(B,u))){const gain=s.points<s.cap?1:0;s.points+=gain;s.stats.earned+=gain;s.stats.wasted+=1-gain;s.stats.causes[cause]=(s.stats.causes[cause]||0)+gain;}}a.root=null;return true;}

function resetAtreidesWave(B){const a=B.atreides;if(!a)return;if(a.root)throw Error('Atreides wave advanced inside root');for(const side of factionSides()){const s=a.sides[side];s.stats.reset+=s.points;s.points=0;s.cover=null;s.breach=null;s.voice={};delete s.discount;delete s.prep;}for(const u of B.units){delete u.fx.atrCover;delete u.fx.atrBreachA;delete u.fx.atrBreachB;}}

function validCoverProtector(p){return !!(p?.alive&&!p.fx?.isolation&&!p.fx?.stun&&!p.fx?.fear&&!p.fx?.voiced);}

function setAtreidesCover(B,protector,target,enhanced=false){const a=B.atreides,s=a?.sides[protector?.side];if(!a?.root||!s||!validCoverProtector(protector)||!target?.alive||protector===target||protector.side!==target.side||target.fx?.isolation||target.fx?.atrBuffBlock||unitFor(B,protector.uid)!==protector||unitFor(B,target.uid)!==target)return false;if(enhanced&&(!a.root.spent||a.root.side!==protector.side))return false;if(s.cover){const old=unitFor(B,s.cover.target);if(old)delete old.fx.atrCover;}s.cover={protector:protector.uid,target:target.uid,turns:2,created:a.root.id,enhanced:!!enhanced};target.fx.atrCover=1;return true;}

function interceptAtreides(B,attacker,target,{direct=false,single=false,dt='',unavoidable=false}={}){const a=B.atreides,root=a?.root,s=a?.sides[target?.side];const original={target,multiplier:1,protected:null};if(!root||root.actor!==attacker?.uid||root.covered||!direct||!single||unavoidable||!['blade','fast','laser'].includes(dt)||!target?.alive||attacker.side===target.side||!s?.cover||s.cover.target!==target.uid||!target.fx?.atrCover)return original;const link=s.cover,p=unitFor(B,link.protector);s.cover=null;delete target.fx.atrCover;if(!validCoverProtector(p)||p.side!==target.side||target.fx.isolation)return original;root.covered={protector:p.uid,target:target.uid,enhanced:link.enhanced};if(atreidesEligible(B,p)&&atreidesEligible(B,target))earnCandidate(B,p.side,'cover');return {target:p,multiplier:link.enhanced?.75:1,protected:target};}

function placeAtreidesBreach(B,source,target,applied){const a=B.atreides,s=a?.sides[source?.side];if(!a?.root||!s||!source?.alive||!target?.alive||source.side===target.side||applied!==true||unitFor(B,source.uid)!==source||unitFor(B,target.uid)!==target)return false;const flag='atrBreach'+source.side;const old=s.breach;const paid=old?.target===target.uid&&target.fx[flag]&&old.credited; if(old){const t=unitFor(B,old.target);if(t)delete t.fx[flag];}s.breach={source:source.uid,target:target.uid,credited:!!paid,turns:2,created:a.root.id};target.fx[flag]=1;return true;}

function breachFor(B,source,target){if(!source||!target)return null;const m=B.atreides?.sides[source?.side]?.breach;return m?.target===target?.uid&&target?.alive&&target.side!==source.side&&target.fx?.['atrBreach'+source.side]?m:null;}

function creditAtreidesBreachHit(B,actor,target,landed){const a=B.atreides,root=a?.root,m=breachFor(B,actor,target);if(!root||root.actor!==actor?.uid||root.spent||landed!==true||!m||m.credited||m.source===actor.uid||!atreidesEligible(B,actor))return false;const creator=unitFor(B,m.source);if(!atreidesEligible(B,creator)||creator.side!==actor.side)return false;if(!earnCandidate(B,actor.side,'breach'))return false;m.credited=true;return true;}

function consumeAtreidesBreach(B,actor,target,landed){const a=B.atreides,m=breachFor(B,actor,target);if(!a?.root?.spent||a.root.side!==actor?.side||landed!==true||!m)return false;delete target.fx['atrBreach'+actor.side];a.sides[actor.side].breach=null;return true;}

function creditAtreidesAid(B,actor,target,{healed=0,cleansed=0}={}){const root=B.atreides?.root;if(!root||root.actor!==actor?.uid||actor===target||actor.side!==target?.side||!atreidesEligible(B,actor)||!atreidesEligible(B,target)||!(Number.isFinite(healed)&&healed>0&&healed>=target.maxHp*.05||Number.isInteger(cleansed)&&cleansed>0))return false;return earnCandidate(B,actor.side,'aid');}

function creditAtreidesAvoidance(B,attacker,target,{foresight=false,dodge=false,direct=false}={}){const a=B.atreides;if(!a?.root||a.root.actor!==attacker?.uid||attacker.side===target?.side||!atreidesEligible(B,target)||!direct)return false;return foresight?earnCandidate(B,target.side,'foresight'):dodge&&a.sides[target.side].leader==='muaddib'?earnCandidate(B,target.side,'dodge'):false;}

function creditAtreidesStealth(B,actor,target,{fromStealth=false,landed=false}={}){const a=B.atreides;return !!(a?.root?.actor===actor?.uid&&atreidesEligible(B,actor)&&actor.def.f.includes('frem')&&a.sides[actor.side].leader==='muaddib'&&actor.side!==target?.side&&fromStealth&&landed&&earnCandidate(B,actor.side,'stealth'));}

function recordAtreidesVoice(B,source,target){const a=B.atreides,s=a?.sides[source?.side];if(!a?.root||a.root.actor!==source?.uid||source.def.id!=='jessica'||!atreidesEligible(B,source)||!target?.alive||target.side===source.side||!target.fx?.voiced)return false;for(const side of factionSides())delete a.sides[side].voice[target.uid];s.voice[target.uid]=source.uid;return true;}

function creditAtreidesVoiceDenial(B,target){const a=B.atreides;if(!a?.root||a.root.actor!==target?.uid||!target.fx?.voiced)return false;const side=target.side==='A'?'B':'A',s=a.sides[side],source=unitFor(B,s.voice[target.uid]);delete s.voice[target.uid];return !!(atreidesEligible(B,source)&&source.side===side&&earnCandidate(B,side,'voice'));}

function reserveAtreidesHelper(B,actor,helper){const root=B.atreides?.root;if(!root?.spent||root.actor!==actor?.uid||!atreidesEligible(B,helper)||!atreidesEligible(B,actor)||helper.side!==actor.side||helper===actor||root.helpers.length>=2||root.helpers.includes(helper.uid)||helper.fx?.stun||helper.fx?.fear||helper.fx?.voiced||helper.fx?.isolation)return false;root.helpers.push(helper.uid);return true;}

export { atreidesEligible, initializeAtreides, beginAtreidesRoot, spendAtreides, grantProphecy, clearInvalidAtreides, finishAtreidesRoot, resetAtreidesWave, setAtreidesCover, interceptAtreides, placeAtreidesBreach, breachFor, creditAtreidesBreachHit, consumeAtreidesBreach, creditAtreidesAid, creditAtreidesAvoidance, creditAtreidesStealth, recordAtreidesVoice, creditAtreidesVoiceDenial, reserveAtreidesHelper };
