import {atreidesEligible, initializeAtreides, beginAtreidesRoot, spendAtreides, grantProphecy, clearInvalidAtreides, finishAtreidesRoot, resetAtreidesWave, setAtreidesCover, interceptAtreides, placeAtreidesBreach, breachFor, creditAtreidesBreachHit, consumeAtreidesBreach, creditAtreidesAid, creditAtreidesAvoidance, creditAtreidesStealth, recordAtreidesVoice, creditAtreidesVoiceDenial, reserveAtreidesHelper} from '../src/logic/battle/atreides.js';
function verifyAtreides(){
  let passed=0;
  const eq=(x,y,n)=>{if(x!==y)throw Error(n+': '+JSON.stringify(x)+' !== '+JSON.stringify(y));passed++;};
  const u=(id,side,idx,f=['atr'],lv=1)=>({uid:side+idx,side,idx,def:{id,f},sk:{leader:lv},hp:100,maxHp:100,fx:{},alive:true});
  const l=u('leto','A',0),d=u('duncan','A',1),p=u('paul','A',2),j=u('jessica','A',3),h=u('thufir','A',4),e=u('baron','B',0,['hark']),m=u('muaddib','B',1,['atr','frem']);
  const B={units:[l,d,p,j,h,e,m],leader:{A:'leto',B:'baron'}};initializeAtreides(B);let s=B.atreides.sides.A;
  eq(s.points,1,'initial');eq(B.atreides.sides.B.cap,0,'no unsupported leadership');
  beginAtreidesRoot(B,h);eq(placeAtreidesBreach(B,h,e,true),true,'place');finishAtreidesRoot(B);
  beginAtreidesRoot(B,p);eq(creditAtreidesBreachHit(B,p,e,false),false,'miss');eq(creditAtreidesBreachHit(B,p,e,true),true,'first cross-hero hit');eq(creditAtreidesBreachHit(B,p,e,true),false,'no duplicate hit');eq(creditAtreidesAid(B,p,d,{healed:20}),false,'one credit per root');finishAtreidesRoot(B);eq(s.points,2,'first hit credit');
  beginAtreidesRoot(B,h);placeAtreidesBreach(B,h,e,true);finishAtreidesRoot(B);
  beginAtreidesRoot(B,p);eq(creditAtreidesBreachHit(B,p,e,true),false,'refresh no rearm');finishAtreidesRoot(B);
  beginAtreidesRoot(B,d);eq(spendAtreides(B,d,2,'cover',false),false,'illegal selection');eq(spendAtreides(B,d,2,'cover',true),true,'spend');eq(spendAtreides(B,d,2,'cover',true),false,'duplicate spend');eq(setAtreidesCover(B,d,p,true),true,'enhanced cover');eq(creditAtreidesAid(B,d,p,{healed:10}),false,'no same root refund');finishAtreidesRoot(B);eq(s.points,0,'cost');
  beginAtreidesRoot(B,e);eq(interceptAtreides(B,e,p,{direct:true,single:false,dt:'blade'}).target,p,'AoE not covered');eq(interceptAtreides(B,e,p,{direct:true,single:true,dt:'voice'}).target,p,'voice not covered');const x=interceptAtreides(B,e,p,{direct:true,single:true,dt:'blade'});eq(x.target,d,'redirect');eq(x.multiplier,.75,'enhanced mitigation');eq(interceptAtreides(B,e,p,{direct:true,single:true,dt:'blade'}).target,p,'one redirect');finishAtreidesRoot(B);eq(s.points,1,'delayed protection generates');
  beginAtreidesRoot(B,j);e.fx.voiced=1;eq(recordAtreidesVoice(B,j,e),true,'voice provenance');finishAtreidesRoot(B);
  beginAtreidesRoot(B,e);eq(creditAtreidesVoiceDenial(B,e),true,'actual denial');eq(creditAtreidesVoiceDenial(B,e),false,'no repeated denial');delete e.fx.voiced;finishAtreidesRoot(B);eq(s.points,2,'voice payoff');
  beginAtreidesRoot(B,l);eq(creditAtreidesAid(B,l,l,{healed:20}),false,'no selfheal');eq(creditAtreidesAid(B,l,d,{healed:4}),false,'small heal');eq(creditAtreidesAid(B,l,d,{cleansed:1}),true,'actual cleanse');finishAtreidesRoot(B);eq(s.points,3,'cleanse payoff');
  beginAtreidesRoot(B,p);eq(spendAtreides(B,p,3,'attack',true),true,'command');eq(reserveAtreidesHelper(B,p,d),true,'first helper');eq(reserveAtreidesHelper(B,p,d),false,'duplicate helper');eq(reserveAtreidesHelper(B,p,j),true,'second helper');eq(reserveAtreidesHelper(B,p,h),false,'third helper');eq(consumeAtreidesBreach(B,p,e,true),false,'expired breach not consumed');finishAtreidesRoot(B);
  beginAtreidesRoot(B,d);setAtreidesCover(B,d,p);finishAtreidesRoot(B);d.fx.isolation=1;clearInvalidAtreides(B);eq(s.cover,null,'isolation breaks link');delete d.fx.isolation;
  beginAtreidesRoot(B,h);placeAtreidesBreach(B,h,e,true);finishAtreidesRoot(B);delete e.fx.atrBreachA;clearInvalidAtreides(B);eq(s.breach,null,'dispel');
  for(let i=0;i<9;i++){beginAtreidesRoot(B,e);creditAtreidesAvoidance(B,e,p,{foresight:true,direct:true});finishAtreidesRoot(B);}eq(s.points,6,'cap');eq(s.stats.wasted,3,'waste tracked');eq(s.stats.initial+s.stats.earned-s.stats.spent,s.points,'accounting');resetAtreidesWave(B);eq(s.points,0,'wave reset');eq(s.stats.reset,6,'wave accounting');
  const mu=u('muaddib','A',0,['atr','frem'],6),fr=u('chani','A',1,['frem']),en=u('baron','B',0,['hark']);const M={units:[mu,fr,en],leader:{A:'muaddib',B:'baron'}};initializeAtreides(M);let t=M.atreides.sides.A;eq(t.points,3,'legend start');eq(t.cap,8,'legend cap');
  beginAtreidesRoot(M,fr);eq(creditAtreidesStealth(M,fr,en,{fromStealth:true,landed:true}),true,'Fremen gain');finishAtreidesRoot(M);beginAtreidesRoot(M,en);eq(creditAtreidesAvoidance(M,en,fr,{dodge:true,direct:true}),true,'legend dodge');finishAtreidesRoot(M);eq(t.points,5,'pure Fremen cadence');
  mu.glOn=true;mu.glUsed=true;beginAtreidesRoot(M,mu);eq(grantProphecy(M,mu),true,'prophecy');eq(grantProphecy(M,mu),false,'prophecy duplicate');finishAtreidesRoot(M);eq(t.points,7,'prophecy +2');beginAtreidesRoot(M,mu);eq(grantProphecy(M,mu),false,'prophecy once fight');finishAtreidesRoot(M);
  return passed;
}
console.log('ABIL-01D/A assertions:', verifyAtreides());
