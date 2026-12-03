"""CPU skinning audit of the actual packed DGM, including cloak ground contact."""
import json,struct,sys
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation,Slerp
r=Path(__file__).resolve().parents[1];b=(r/'assets/models/jessica-meshy.dgm').read_bytes();off=8+struct.unpack_from('<I',b,4)[0];d=json.loads(b[8:off])
def a(ref,dtype):
 p,n=ref['@b'];return np.frombuffer(b,dtype,count=n//np.dtype(dtype).itemsize,offset=off+p)
def matrix(p,q,s):
 m=np.eye(4);m[:3,:3]=Rotation.from_quat(q).as_matrix()@np.diag(s);m[:3,3]=p;return m
rest={};local={};order=[]
for name,p,parent,q,s in d['joints']:
 local[name]=(p,parent,q,s);rest[name]=(rest[parent]if parent else np.eye(4))@matrix(p,q,s);order.append(name)
P=d['parts']['mantle'];pos=a(P['p'],'<i2').reshape(-1,3)/10000;pos=np.c_[pos,np.ones(len(pos))];J=a(P['j'],'u1').reshape(-1,4);W=a(P['w'],'u1').reshape(-1,4)/255;report={}
for name,clip in d['clips'].items():
 tracks={}
 for t in clip['tracks']:
  ts=a(t['times'],'<f4');vs=a(t['values'],'<f4').reshape(-1,t['componentCount']);tracks[(t['joint'],t['path'])]=(ts,vs)
 minimum=100;maximum=-100
 contact=None
 for time in np.linspace(0,clip['duration'],31):
  world={}
  for nm in order:
   p,parent,q,s=local[nm];vals={'translation':np.array(p),'rotation':np.array(q),'scale':np.array(s)}
   for path in vals:
    if (nm,path)in tracks:
     ts,vs=tracks[nm,path];t=np.clip(time,ts[0],ts[-1]);vals[path]=Slerp(ts,Rotation.from_quat(vs))([t]).as_quat()[0]if path=='rotation'else np.array([np.interp(t,ts,vs[:,i])for i in range(3)])
   if nm=='hips':vals['translation'][[0,2]]=np.array(p)[[0,2]]
   world[nm]=(world[parent]if parent else np.eye(4))@matrix(vals['translation'],vals['rotation'],vals['scale'])
  if name=='Attack' and abs(time/clip['duration']-16/30)<1e-5:contact=world['handR'][:3,3].tolist()
  mats=np.array([world[nm]@np.linalg.inv(rest[nm])for nm in order]);v=np.zeros((len(pos),4))
  for k in range(4):v+=np.einsum('nij,nj->ni',mats[J[:,k]],pos)*W[:,k,None]
  minimum=min(minimum,float(v[:,1].min()));maximum=max(maximum,float(v[:,1].max()))
 report[name]={'mantle_min_y':round(minimum,4),'mantle_max_y':round(maximum,4)}
 if contact is not None:
  report[name]['palm_contact_m']=contact;assert abs(contact[0])<.08 and contact[2]>.55,'Palm must extend along actor forward at impact'
print(json.dumps(report,indent=2));(r/'assets-src/jessica/motion-validation.json').write_text(json.dumps(report,indent=2)+'\n')


assert all(x['mantle_min_y']>=.015 for x in report.values()),'Baked robe must remain above floor in all delivered clips'
