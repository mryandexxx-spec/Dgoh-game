"""CPU skinning of packed runtime; weapon/body segment intersections and floor.
Does not stand in for native WebGL artistic review.
"""
import json,struct
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation,Slerp
r=Path(__file__).resolve().parents[1];b=(r/'assets/models/paul-meshy.dgm').read_bytes();off=8+struct.unpack_from('<I',b,4)[0];d=json.loads(b[8:off])
def a(ref,dt):
 p,n=ref['@b'];return np.frombuffer(b,dtype=dt,count=n//np.dtype(dt).itemsize,offset=off+p)
def matrix(p,q,s):
 m=np.eye(4);m[:3,:3]=Rotation.from_quat(q).as_matrix()@np.diag(s);m[:3,3]=p;return m
rest={};local={};order=[]
for name,p,parent,q,s in d['joints']:
 local[name]=(p,parent,q,s);rest[name]=(rest[parent] if parent else np.eye(4))@matrix(p,q,s);order.append(name)
parts={}
for name,p in d['parts'].items():
 pos=a(p['p'],'<i2').reshape(-1,3)/10000;parts[name]=(np.c_[pos,np.ones(len(pos))],a(p['j'],'u1').reshape(-1,4),a(p['w'],'u1').reshape(-1,4)/255)
faces=a(d['parts']['body']['i'],'<u2').reshape(-1,3)
# The blade must pass through the closed grip, but never through the torso.
_,bj,bw=parts['body'];hand=order.index('handR');handW=np.sum(bw*(bj==hand),axis=1);faces=faces[np.max(handW[faces],axis=1)<.25]
report={}
for name,clip in d['clips'].items():
 tracks={}
 for tr in clip['tracks']:tracks[tr['joint'],tr['path']]=(a(tr['times'],'<f4'),a(tr['values'],'<f4').reshape(-1,tr['componentCount']))
 minima={'body':100.,'blade':100.};intersections=[]
 for time in np.linspace(0,clip['duration'],61):
  world={}
  for nm in order:
   p,parent,q,s=local[nm];vals={'translation':np.array(p),'rotation':np.array(q),'scale':np.array(s)}
   for path in vals:
    if(nm,path)in tracks:
     ts,vs=tracks[nm,path];t=np.clip(time,ts[0],ts[-1]);vals[path]=Slerp(ts,Rotation.from_quat(vs))([t]).as_quat()[0]if path=='rotation'else np.array([np.interp(t,ts,vs[:,i])for i in range(3)])
   world[nm]=(world[parent]if parent else np.eye(4))@matrix(vals['translation'],vals['rotation'],vals['scale'])
  mats=np.array([world[nm]@np.linalg.inv(rest[nm])for nm in order]);skinned={}
  for part,(pos,J,W)in parts.items():
   v=sum(np.einsum('nij,nj->ni',mats[J[:,k]],pos)*W[:,k,None]for k in range(4));assert np.isfinite(v).all();skinned[part]=v[:,:3];minima[part]=min(minima[part],float(v[:,1].min()))
  # Centre of sharpened blade from 10cm beyond grip to its tip in hand space.
  p0=world['handR']@np.array([0,.115,.08,1]);p1=world['handR']@np.array([0,.115,.627,1]);direction=p1[:3]-p0[:3]
  tri=skinned['body'][faces];e1=tri[:,1]-tri[:,0];e2=tri[:,2]-tri[:,0];h=np.cross(np.broadcast_to(direction,e2.shape),e2);det=np.einsum('ij,ij->i',e1,h);valid=np.abs(det)>1e-8;inv=np.zeros_like(det);inv[valid]=1/det[valid];s=p0[:3]-tri[:,0];u=inv*np.einsum('ij,ij->i',s,h);q=np.cross(s,e1);v=inv*np.einsum('j,ij->i',direction,q);t=inv*np.einsum('ij,ij->i',e2,q);hit=valid&(u>=0)&(v>=0)&(u+v<=1)&(t>0)&(t<1)
  if np.any(hit):intersections.append(round(float(time/clip['duration']),3))
 report[name]={'samples':61,'min_y':{k:round(v,4)for k,v in minima.items()},'blade_body_intersection_fractions':intersections}
print(json.dumps(report,indent=2));(r/'assets-src/paul/motion-validation.json').write_text(json.dumps(report,indent=2)+'\n')
assert all(not v['blade_body_intersection_fractions'] for v in report.values()),'sharpened blade crosses body'
assert all(min(v['min_y'].values())>=0 for v in report.values()),'source body or blade below floor'
