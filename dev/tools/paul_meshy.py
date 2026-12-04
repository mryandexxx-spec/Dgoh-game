#!/usr/bin/env python3
"""Assemble approved Meshy Paul sources; no generation, network or paid API.
Run from repo root: python dev/tools/paul_meshy.py ../paul-source
Uses the existing DGM1 v5 contract (numpy/Pillow/scipy); Blender decimates body and blade to the approved budgets.
Source clips retain their original rig space. Export one skin/two mesh parts.
"""
import sys,json,struct,io,hashlib,copy
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation, Slerp
from PIL import Image
R=Path(sys.argv[1]);ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'assets-src/paul';OUT.mkdir(parents=True,exist_ok=True)
# Offline right-wrist pose corrections, measured against the actual blade and torso.
HAND_CORRECTIONS={'Idle': [0, 0, -25], 'IdleVariant': [0, 25, 0], 'Approach': [-25, 25, -25], 'Return': [0, 50, -25], 'Special': [0, 50, 0], 'Dodge': [-50, 0, 0], 'Death': [0, 50, 0], 'Victory': [-25, 0, 0]}
CT={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'};NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
class GLB:
 def __init__(self,path):
  b=path.read_bytes();assert b[:4]==b'glTF' and struct.unpack_from('<I',b,8)[0]==len(b)
  n=struct.unpack_from('<I',b,12)[0];self.g=json.loads(b[20:20+n]);self.raw=b[28+n:]
 def acc(self,i):
  a=self.g['accessors'][i];assert 'sparse' not in a;v=self.g['bufferViews'][a['bufferView']];dt=np.dtype(CT[a['componentType']]);k=NC[a['type']]
  return np.ndarray((a['count'],k),dt,buffer=self.raw,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',k*dt.itemsize),dt.itemsize)).copy()
 def image(self,i):
  v=self.g['bufferViews'][self.g['images'][i]['bufferView']];off=v.get('byteOffset',0);return Image.open(io.BytesIO(self.raw[off:off+v['byteLength']])).convert('RGB')
def mat(n):
 m=np.eye(4);m[:3,:3]=Rotation.from_quat(n.get('rotation',[0,0,0,1])).as_matrix()@np.diag(n.get('scale',[1,1,1]));m[:3,3]=n.get('translation',[0,0,0]);return m
base=GLB(R/'rig-mobile.glb');g=base.g;nodes=g['nodes'];SCALE=1.75/.9506839513778687
for node in nodes:
 if 'translation' in node:node['translation']=(np.array(node['translation'])*SCALE).tolist()
jn=g['skins'][0]['joints'];parents={c:i for i,n in enumerate(nodes) for c in n.get('children',[])};world={}
def wm(i):
 if i not in world:world[i]=(wm(parents[i]) if i in parents else np.eye(4))@mat(nodes[i])
 return world[i]
# Hierarchy must be parent-first in DGM; source Meshy skin order is child-first.
alias={'Hips':'hips','Spine2':'spine','Head':'head','RightArm':'shR','RightForeArm':'elR','RightHand':'handR','LeftArm':'shL','LeftForeArm':'elL','LeftHand':'handL','RightUpLeg':'hipR','RightLeg':'kneeR','RightFoot':'ankR','LeftUpLeg':'hipL','LeftLeg':'kneeL','LeftFoot':'ankL'}
names={i:alias.get(nodes[i].get('name','').split(':')[-1],nodes[i].get('name','node_'+str(i)).replace('mixamorig:','mx_')) for i in jn}
def depth(i):return 1+depth(parents[i]) if parents.get(i) in names else 0
order=sorted(jn,key=depth);index={i:k for k,i in enumerate(order)};lookup={nodes[i]['name']:i for i in jn};joints=[]
for i in order:
 n=nodes[i];joints.append([names[i],n.get('translation',[0,0,0]),names.get(parents.get(i)),n.get('rotation',[0,0,0,1]),n.get('scale',[1,1,1])])
assert len(set(names.values()))==28
ibm=base.acc(g['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1);ibm[:,:3,3]*=SCALE
assert max(np.max(np.abs(wm(i)@ibm[k]-np.eye(4))) for k,i in enumerate(jn))<1e-5,'source inverse bind mismatch'
# DGM packed blobs and GLB builder share exactly the same geometry/tracks.
blob=bytearray()
def pack(a):
 b=np.ascontiguousarray(a).tobytes();blob.extend(b'\0'*(-len(blob)%4));o=len(blob);blob.extend(b);return {'@b':[o,len(b)]}
gout={'asset':{'version':'2.0','generator':'Dune PAUL-3D approved source assembly'},'scene':0,'scenes':[{'nodes':[0]}],'nodes':[{'name':'Paul'}],'meshes':[],'materials':[],'textures':[],'images':[],'bufferViews':[],'accessors':[],'buffers':[{}],'animations':[]};gb=bytearray()
def view(b):
 gb.extend(b'\0'*(-len(gb)%4));i=len(gout['bufferViews']);gout['bufferViews'].append({'buffer':0,'byteOffset':len(gb),'byteLength':len(b)});gb.extend(b);return i
def ga(a,typ,component=5126):
 a=np.ascontiguousarray(a);x={'bufferView':view(a.tobytes()),'componentType':component,'count':len(a),'type':typ}
 if component==5126 and typ in ['SCALAR','VEC3']:x.update(min=a.reshape(len(a),-1).min(0).tolist(),max=a.reshape(len(a),-1).max(0).tolist())
 i=len(gout['accessors']);gout['accessors'].append(x);return i
nodeids={}
for nm,p,par,q,s in joints:
 nodeids[nm]=len(gout['nodes']);gout['nodes'].append({'name':nm,'translation':p,'rotation':q,'scale':s});gout['nodes'][nodeids[par] if par else 0].setdefault('children',[]).append(nodeids[nm])
JW={}
for nm,p,par,q,s in joints:JW[nm]=(JW[par] if par else np.eye(4))@mat({'translation':p,'rotation':q,'scale':s})
gout['skins']=[{'joints':list(nodeids.values()),'inverseBindMatrices':ga(np.array([np.linalg.inv(JW[n]).T.reshape(16) for n in nodeids],dtype='<f4'),'MAT4')}]
parts={};report={'raw_triangles':{},'parts':{},'clips':{},'source_sha256':{},'blade_length_m':.8,'height_m':1.75,'wrist_corrections_degrees':HAND_CORRECTIONS,'ground_clearance_m':.035}
for stem in ['rig','source','blade','Idle','IdleVariant','CombatIdle','Approach','Return','Attack','Special','Ultimate','Dodge','Parry','Hit','Death','Victory']:
 path=R/(stem+'.glb');report['source_sha256'][path.name]=hashlib.sha256(path.read_bytes()).hexdigest()

def geometry(src):
 p=src.g['meshes'][0]['primitives'][0];a=p['attributes'];return p,{k:src.acc(v) for k,v in a.items()},src.acc(p['indices']).reshape(-1,3)
for name,src in [('body',base),('blade',GLB(R/'blade-mobile.glb'))]:
 prim,a,faces=geometry(src);P=a['POSITION'].astype(float);N=a['NORMAL'].astype(float);uv=a['TEXCOORD_0'];report['raw_triangles'][name]=len(geometry(GLB(R/('rig.glb' if name=='body' else 'blade.glb')))[2])
 if name=='body':
  P*=SCALE
  J=np.vectorize(lambda k:index[jn[k]])(a['JOINTS_0']).astype('u1');W=a['WEIGHTS_0'].astype(float)
  # The 28-bone source has no articulated fingers. Close only the right
  # hand geometry around the grip, in its own bind space; preserve its UVs
  # and source weights. Wrist/palm and the left hand remain untouched.
  hi=next(i for i in jn if names[i]=='handR');hand=wm(hi);lp=np.c_[P,np.ones(len(P))]@np.linalg.inv(hand).T
  hp=lp[:,:3].copy();mask=(lp[:,1]>.10)&(lp[:,1]<.24)&(np.sum(W*(J==index[hi]),axis=1)>.55)
  dist=np.maximum(0,lp[mask,1]-.10);angle=np.minimum(2.6,dist/.043)
  hp[mask,1]=.10+.043*np.sin(angle);hp[mask,2]=lp[mask,2]-.043*(1-np.cos(angle))
  P[mask]=hp[mask]@hand[:3,:3].T+hand[:3,3]
  # Recompute transformed hand normals using the existing triangle topology.
  edge1=P[faces[:,1]]-P[faces[:,0]];edge2=P[faces[:,2]]-P[faces[:,0]];fn=np.cross(edge1,edge2);vn=np.zeros_like(P)
  for corner in range(3):np.add.at(vn,faces[:,corner],fn)
  N[mask]=vn[mask]

 elif name=='blade':
  # Source points down (-Y). Align blade with hand +Z, handle across the palm.
  T=np.array([[.8,0,0],[0,0,.8],[0,-.8,0]]);palm=np.array([0,.115,-.045]);localp=P@T.T+palm+np.array([0,0,.34*.8]);hand=wm(next(i for i in jn if names[i]=='handR'));P=localp@hand[:3,:3].T+hand[:3,3];N=N@np.linalg.inv(T)@hand[:3,:3].T
  J=np.zeros((len(P),4),'u1');J[:,0]=next(k for k,j in enumerate(joints) if j[0]=='handR');W=np.zeros((len(P),4));W[:,0]=1
 N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-10);W/=W.sum(1,keepdims=True)
 # Merge a final cloth joint's duplicate influence (no fourth cloth bone).
 for row in range(len(J)):
  for x in range(4):
   for y in range(x+1,4):
    if J[row,x]==J[row,y] and W[row,y]>0:W[row,x]+=W[row,y];W[row,y]=0
 J[W<1e-8]=0
 assert np.isfinite(P).all() and np.isfinite(N).all() and uv.min()>-1e-4 and uv.max()<1.0001
 # Copy resized maps once per part; explicit glTF ORM channels retained.
 mat0=src.g['materials'][prim.get('material',0)];mr=mat0.get('pbrMetallicRoughness',{});textures={};gmat={'name':name,'doubleSided':name=='cape','pbrMetallicRoughness':{'metallicFactor':1,'roughnessFactor':1}}
 for role,info in [('alb',mr.get('baseColorTexture')),('nrm',mat0.get('normalTexture')),('orm',mr.get('metallicRoughnessTexture'))]:
  if info is None:continue
  im=src.image(src.g['textures'][info['index']]['source']);limit=(1024 if name=='body' else 512 if name=='cape' else 256) if role=='alb' else (512 if name=='body' else 256);im.thumbnail((limit,limit),Image.Resampling.LANCZOS)
  # The existing direct-lit StandardMaterial path does not consume ORM.
  # Keep those source maps beside the editable master; never preload unused GPU data.
  p=(OUT/'maps' if role=='orm' else ROOT/'assets/tex')/f'paul-{name}-{role}.jpg';p.parent.mkdir(parents=True,exist_ok=True);im.save(p,'JPEG',quality=92 if role=='alb' else 96,subsampling=0,optimize=True)
  if role!='orm':textures[role]={'@t':f'tex/{p.name}'}
  bio=io.BytesIO();im.save(bio,'PNG');ti=len(gout['textures']);gout['textures'].append({'source':len(gout['images'])});gout['images'].append({'bufferView':view(bio.getvalue()),'mimeType':'image/png'})
  if role=='alb':gmat['pbrMetallicRoughness']['baseColorTexture']={'index':ti}
  elif role=='orm':gmat['pbrMetallicRoughness']['metallicRoughnessTexture']={'index':ti}
  else:gmat['normalTexture']={'index':ti}
  report.setdefault('textures',{})[p.name]={'dimensions':im.size,'bytes':p.stat().st_size}
 weights=np.rint(W*255).astype('u1');arg=np.argmax(weights,1);weights[np.arange(len(weights)),arg]=(weights[np.arange(len(weights)),arg].astype(int)+255-weights.sum(1).astype(int)).astype('u1');assert np.all(weights.sum(1)==255)
 # DGM uses Babylon clockwise triangles and flipped V, existing Muad converter.
 assert max(abs(P).reshape(-1))<3.2767 and len(P)<65535
 parts[name]={'n':len(P),'p':pack(np.rint(P*10000).astype('<i2')),'nr':pack(np.rint(N*127).clip(-127,127).astype('i1')),'uv':pack(np.rint(np.clip(uv*np.array([1,-1])+[0,1],0,1)*65535).astype('<u2')),'c':pack(np.full((len(P),3),255,'u1')),'j':pack(J),'w':pack(weights),'i':pack(faces[:,[0,2,1]].astype('<u2')),'i32':False,'material':{'roughness':.85 if name=='cape' else .5,'metalness':.7 if name=='blade' else .15,'side':'double' if name=='cape' else 'front','noSheen':1},**textures}
 gm={'name':name,'primitives':[{'attributes':{'POSITION':ga(P.astype('<f4'),'VEC3'),'NORMAL':ga(N.astype('<f4'),'VEC3'),'TEXCOORD_0':ga(uv.astype('<f4'),'VEC2'),'JOINTS_0':ga(J,'VEC4',5121),'WEIGHTS_0':ga(W.astype('<f4'),'VEC4')},'indices':ga(faces.reshape(-1,1).astype('<u2'),'SCALAR',5123),'material':len(gout['materials'])}]};gout['materials'].append(gmat);gout['meshes'].append(gm);ni=len(gout['nodes']);gout['nodes'].append({'name':name,'mesh':len(gout['meshes'])-1,'skin':0});gout['scenes'][0]['nodes'].append(ni)
 report['parts'][name]={'vertices':len(P),'triangles':len(faces),'min':P.min(0).tolist(),'max':P.max(0).tolist()}
clips={}
for cname in ['Idle','IdleVariant','CombatIdle','Approach','Return','Attack','Special','Ultimate','Dodge','Parry','Hit','Death','Victory']:
 src=GLB(R/(cname+'.glb'));an=src.g['animations'][0];sourceRot={};sourcePos={};trs=[];gan={'name':cname,'channels':[],'samplers':[]};duration=0
 def track(nm,path,ts,vs):
  trs.append({'joint':nm,'path':path,'times':pack(ts.astype('<f4')),'values':pack(vs.astype('<f4')),'componentCount':vs.shape[1]});gan['channels'].append({'sampler':len(gan['samplers']),'target':{'node':nodeids[nm],'path':path}});gan['samplers'].append({'input':ga(ts.reshape(-1,1).astype('<f4'),'SCALAR'),'output':ga(vs.astype('<f4'),'VEC4' if path=='rotation' else 'VEC3'),'interpolation':'LINEAR'})
 for ch in an['channels']:
  tgt=ch['target'];s=an['samplers'][ch['sampler']];assert s.get('interpolation','LINEAR')=='LINEAR';sn=src.g['nodes'][tgt['node']]['name'];nm=names[lookup[sn]];ts=src.acc(s['input']).reshape(-1);vs=src.acc(s['output']);duration=max(duration,float(ts[-1]))
  if tgt['path']=='rotation':
   if nm=='hips':
    # Meshy clips begin with unrelated root yaws (-59..-2 degrees).
    # Put every clip in the actor's forward space; retain its acting/turns.
    forward=Rotation.from_quat(vs[0]).apply([0,0,1]);yaw=np.arctan2(forward[0],forward[2]);vs=(Rotation.from_rotvec([0,-yaw,0])*Rotation.from_quat(vs)).as_quat()
   if nm=='handR' and cname in HAND_CORRECTIONS:vs=(Rotation.from_quat(vs)*Rotation.from_euler('XYZ',HAND_CORRECTIONS[cname],degrees=True)).as_quat()
   sourceRot[lookup[sn]]=Slerp(ts,Rotation.from_quat(vs))
  if tgt['path']=='translation':
   vs=vs*SCALE
   # Source local translations stay in metres, with horizontal root motion
   # removed offline as well as clamped by the production sampler.
   if nm=='hips':
    vs[:,[0,2]]=np.array(joints[index[lookup[sn]]][1])[[0,2]]
    if cname not in ['Approach','Return','Death']:vs[:,1]+=.035
   sourcePos[lookup[sn]]=(ts,vs)
  if cname=='Return':
   # Existing actor faces its opponent while returning: backward walk.
   vs=vs[::-1].copy()
   ts=(ts[-1]-ts[::-1]).copy()
  track(nm,tgt['path'],ts,vs)
 clips[cname]={'duration':duration,'tracks':trs};gout['animations'].append(gan);report['clips'][cname]={'duration':duration,'tracks':len(trs)}
header={'v':5,'jointFormat':'local-trs','joints':joints,'parts':parts,'clips':clips,'grip':{'p':[0,.115,-.045]},'materialMode':'standard','height':1.75}
h=json.dumps(header,separators=(',',':')).encode();h+=b' '*(-len(h)%4);output=ROOT/'assets/models/paul-meshy.dgm';output.write_bytes(b'DGM1'+struct.pack('<I',len(h))+h+blob)
for mesh in gout['meshes']:
 for prim in mesh['primitives']:
  for ai in prim['attributes'].values():gout['bufferViews'][gout['accessors'][ai]['bufferView']]['target']=34962
  gout['bufferViews'][gout['accessors'][prim['indices']]['bufferView']]['target']=34963
gout['buffers'][0]['byteLength']=len(gb);h=json.dumps(gout,separators=(',',':')).encode();h+=b' '*(-len(h)%4);gb.extend(b'\0'*(-len(gb)%4));master=OUT/'paul-mobile.glb';master.write_bytes(b'glTF'+struct.pack('<II',2,28+len(h)+len(gb))+struct.pack('<I4s',len(h),b'JSON')+h+struct.pack('<I4s',len(gb),b'BIN\0')+gb)
report.update(joints=len(joints),dgm_bytes=output.stat().st_size,glb_bytes=master.stat().st_size,dgm_sha256=hashlib.sha256(output.read_bytes()).hexdigest());(OUT/'validation.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report,indent=2))
