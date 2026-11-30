// ABIL-01C: reproducible scenario model, not telemetry or production economy.
// Run: node dev/tools/model-ability-materials.mjs
// 2,000 independent traces per cohort; starting stock 0; eligible attempts,
// no refills, shop purchases, one-time clears, or calendar login assumed.
// Weekly raids scheduled early, CQ at week end. P90 = 90% reach target by day.
let a=813661;const rnd=()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>14,61|t)^t;return ((t^t>>>14)>>>0)/4294967296};
const bin=(n,p)=>{let x=0;for(let i=0;i<n;i++)if(rnd()<p)x++;return x};
const profiles=[{name:"moderate",w:30,c:18,d:5,t:2,r:0,rs:0,rw:0,cs:0,cw:0},{name:"active",w:60,c:36,d:7,t:5,r:1,rs:3,rw:1,cs:4,cw:1},{name:"endgame",w:60,c:36,d:7,t:5,r:3,rs:5,rw:2,cs:6,cw:2}];
const policies=[{name:"current",seal:1,wol:1,cap:99,pw:.04,pc:.08},{name:"price-only",seal:40,wol:10,cap:99,pw:.04,pc:.08},{name:"lower-drops",seal:20,wol:8,cap:1,pw:.01,pc:.02},{name:"recommended",seal:40,wol:10,cap:1,pw:.04,pc:.08},{name:"harder",seal:48,wol:12,cap:1,pw:.04,pc:.08}];
const out=[];
for(const f of profiles)for(const p of policies){let S=[],W=[],F=[],Q=[],weekS=0,weekW=0;for(let i=0;i<2000;i++){let s=0,w=0,ds=0,dw=0,df=0,dq=0;for(let d=1;d<=1095;d++){const dow=(d-1)%7,ra=dow<Math.min(f.r,p.cap);s+=bin(f.w,p.pw)+bin(f.c,p.pc)+bin(3,.06+.04*f.t)+(dow<f.d?1:0)+(ra?f.rs:0)+(dow===6?f.cs:0);w+=(f.t>=5?bin(3,.06):0)+(ra?f.rw:0)+(dow===6?f.cw:0);if(d===7){weekS+=s;weekW+=w;}if(!ds&&s>=p.seal)ds=d;if(!dw&&w>=p.wol)dw=d;if(!df&&s>=21*p.seal&&w>=9*p.wol)df=d;if(!dq&&s>=21*p.seal)dq=d;if(d>=7&&(df||f.t<5&&dq))break;}S.push(ds||1096);W.push(dw||1096);F.push(df||1096);Q.push(dq||1096);}const q=x=>[.5,.9].map(v=>x.sort((a,b)=>a-b)[Math.ceil(v*x.length)-1]);out.push({profile:f.name,policy:p.name,weekly:[+(weekS/2000).toFixed(2),+(weekW/2000).toFixed(2)],seal:q(S),wol:f.t<5?null:q(W),fiveLv6:q(Q),fiveSquad:f.t<5?null:q(F)});}
console.log(JSON.stringify(out,null,2));
