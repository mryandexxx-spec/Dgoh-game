#!/usr/bin/env python3
"""Assemble owner-approved Jessica GLBs with the qualified LETO-3D pipeline.
Offline only: no generation, network, remesh or physics solver.
python dev/tools/jessica_meshy.py /path/to/originals
Uses existing DGM1 v5, numpy/Pillow/scipy and unchanged leto_finish_glb.mjs.
"""
import sys,json,struct,io,hashlib,copy
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation, Slerp
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
from PIL import Image
R=Path(sys.argv[1]);ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'assets-src/jessica';OUT.mkdir(parents=True,exist_ok=True)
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
base=GLB(R/'Jessica-rigged.glb');g=base.g;nodes=g['nodes'];jn=g['skins'][0]['joints'];parents={c:i for i,n in enumerate(nodes) for c in n.get('children',[])};world={}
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
ibm=base.acc(g['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
assert max(np.max(np.abs(wm(i)@ibm[k]-np.eye(4))) for k,i in enumerate(jn))<1e-5,'source inverse bind mismatch'
# Nine lightweight cloth joints: independent back/left/right three-point panels.
# Parent-space tracks are baked offline. No runtime physical solver.
cloth=[]
for panel,x,z in [('back',0,-.16),('left',.17,0),('right',-.17,0)]:
 for k in range(3):
  nm=panel+str(k);worldp=np.array([x,1.04-k*.32,z,1]);hips=wm(lookup['mixamorig:Hips'])
  lp=(np.linalg.inv(hips)@worldp)[:3] if k==0 else [0,-.32,0]
  q=Rotation.from_matrix(hips[:3,:3]).inv().as_quat().tolist() if k==0 else [0,0,0,1]
  joints.append([nm,list(lp),'hips' if k==0 else panel+str(k-1),q,[1,1,1]]);cloth.append(nm)
# DGM packed blobs and GLB builder share exactly the same geometry/tracks.
blob=bytearray()
def pack(a):
 b=np.ascontiguousarray(a).tobytes();blob.extend(b'\0'*(-len(blob)%4));o=len(blob);blob.extend(b);return {'@b':[o,len(b)]}
gout={'asset':{'version':'2.0','generator':'Dune JESSICA-3D approved source assembly'},'scene':0,'scenes':[{'nodes':[0]}],'nodes':[{'name':'Jessica'}],'meshes':[],'materials':[],'textures':[],'images':[],'bufferViews':[],'accessors':[],'buffers':[{}],'animations':[]};gb=bytearray()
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
parts={};report={'raw_triangles':{},'parts':{},'clips':{},'source_sha256':{},'rig_height_m':1.75,'cloth_bones':9,'palm_contact_u':.52,'palm_yaw_offset_radians':-1.02}
for path in sorted(R.glob('*.glb')):report['source_sha256'][path.name]=hashlib.sha256(path.read_bytes()).hexdigest()
def geometry(src):
 p=src.g['meshes'][0]['primitives'][0];a=p['attributes'];return p,{k:src.acc(v) for k,v in a.items()},src.acc(p['indices']).reshape(-1,3)
def compact(P,N,uv,J,W,F):
 used,ix=np.unique(F.reshape(-1),return_inverse=True)
 return P[used],N[used],uv[used],J[used],W[used],ix.reshape(-1,3)
def lower_fabric(P,N,uv,F,height):
 # Clip large source triangles at the actual waist seam, interpolating their
 # original normals and UVs. Centroid deletion leaves pointed bodice scraps.
 V=np.c_[P,N,uv];out=[];tri=[]
 for face in F:
  poly=[]
  for k in range(3):
   a,b=V[face[k-1]],V[face[k]];ina,inb=a[1]<=height,b[1]<=height
   if ina!=inb:poly.append(a+(b-a)*((height-a[1])/(b[1]-a[1])))
   if inb:poly.append(b)
  if len(poly)<3:continue
  start=len(out);out.extend(poly)
  for k in range(1,len(poly)-1):tri.append([start,start+k,start+k+1])
 V=np.array(out);_,used,ix=np.unique(np.rint(V*1e7),axis=0,return_index=True,return_inverse=True)
 V=V[used];return V[:,:3],V[:,3:6],V[:,6:8],ix[np.array(tri)]
for name,src in [('body',base),('hood',GLB(R/'hood.glb')),('mantle',GLB(R/'mantle.glb'))]:
 prim,a,faces=geometry(src);P=a['POSITION'].astype(float);N=a['NORMAL'].astype(float);uv=a['TEXCOORD_0'];report['raw_triangles'][name]=len(faces)
 if name=='body':
  J=np.vectorize(lambda k:index[jn[k]])(a['JOINTS_0']).astype('u1');W=a['WEIGHTS_0'].astype(float)
  # Delete the duplicate tabard panels (not the boots/legs) under the outer robe.
  C=P[faces].mean(1)
  # Auto-rigging gave the short tabard leg weights as well as pelvis/spine
  # weights. Retain the original leg surfaces close to the source leg axes;
  # remove the redundant outer flaps covered by the long robe.
  distance=np.full(len(C),np.inf)
  for side in ['Left','Right']:
   line=np.array([wm(lookup['mixamorig:'+side+bone])[:3,3] for bone in ['Foot','Leg','UpLeg']])
   cx=np.interp(C[:,1],line[:,1],line[:,0]);cz=np.interp(C[:,1],line[:,1],line[:,2])
   distance=np.minimum(distance,np.hypot(C[:,0]-cx,C[:,2]-cz))
  radius=np.interp(C[:,1],[.32,.5,.75,1.02],[.044,.050,.060,.068])
  drop=(C[:,1]>.32)&(C[:,1]<1.02)&(distance>radius)
  faces=faces[~drop]
 elif name=='hood':
  # Retain the actual hood shell, excluding the separate rolled collar/bib.
  # Lower the shell's side/back drape to the clavicles instead of keeping a
  # second bulky collar around the body's existing high-neck costume.
  C=P[faces].mean(1)
  inner=(C[:,1]<.04)&(abs(C[:,0])<.17)&(C[:,2]>.055)
  faces=faces[(~inner)&((C[:,1]>-.12)|((C[:,1]>-.32)&(C[:,2]<-.11)))]
  source=P.copy();T=np.diag([.43,.64,.55]);P=P@T.T+[0,1.46,-.015]
  # Recenter each source slice before fitting: the approved source crown
  # leans forward. A single global scale cannot both enclose the hair and
  # avoid an oversized floating dome. Preserve its opening, UVs and topology.
  edges=source[faces[:,[0,1,1,2,2,0]].reshape(-1,2)]
  levels=np.linspace(-.12,.4995,240);centres=[];radiiX=[];radiiZ=[]
  for y in levels:
   a,b=edges[:,0],edges[:,1];dy=b[:,1]-a[:,1];m=(abs(dy)>1e-8)&((a[:,1]-y)*(b[:,1]-y)<=0)
   q=a[m]+(b[m]-a[m])*((y-a[m,1])/dy[m])[:,None]
   if len(q):
    lo,hi=q.min(0),q.max(0);centres.append((lo[2]+hi[2])*.5);radiiX.append(max(abs(lo[0]),abs(hi[0]),.005));radiiZ.append(max((hi[2]-lo[2])*.5,.005))
   else:centres.append(centres[-1]);radiiX.append(radiiX[-1]);radiiZ.append(radiiZ[-1])
  sx=source[:,0]/np.interp(source[:,1],levels,radiiX);sz=(source[:,2]-np.interp(source[:,1],levels,centres))/np.interp(source[:,1],levels,radiiZ)
  angle=np.arctan2(sx,sz);detail=np.clip(np.hypot(sx,sz),.94,1.06)
  dome=np.sqrt(np.maximum(.025,1-((P[:,1]-1.63)/.15)**2))
  fitted=np.column_stack([.112*dome*np.sin(angle)*detail,P[:,1],-.025+.143*dome*np.cos(angle)*detail])
  blend=np.clip((P[:,1]-1.48)/.07,0,1);blend=blend*blend*(3-2*blend)
  P=P*(1-blend[:,None])+fitted*blend[:,None]
  # Recompute smooth normals after the non-affine fit, retaining UV seams.
  fn=np.cross(P[faces[:,1]]-P[faces[:,0]],P[faces[:,2]]-P[faces[:,0]])
  _,weld=np.unique(np.rint(P*1e6),axis=0,return_inverse=True);smooth=np.zeros((weld.max()+1,3))
  for corner in range(3):np.add.at(smooth,weld[faces[:,corner]],fn)
  N=smooth[weld]
  J=np.zeros((len(P),4),'u1');W=np.zeros((len(P),4))
  for vi,y in enumerate(P[:,1]):
   f=np.clip((y-1.39)/.13,0,1);f=f*f*(3-2*f);J[vi,:2]=[index[lookup['mixamorig:Head']],index[lookup['mixamorig:Spine2']]];W[vi,:2]=[f,1-f]
 else:
  # Remove the second bodice/shoulders. Keep the actual long source fabric,
  # including its own green inner layer; the upper back seam hides under hood.
  _,ids=np.unique(np.rint(P*1e5),axis=0,return_inverse=True);f=ids[faces]
  graph=coo_matrix((np.ones(len(f)*3),(f.ravel(),np.roll(f,1,1).ravel())),shape=(ids.max()+1,)*2)
  _,labels=connected_components(graph,directed=False);piece=labels[f[:,0]]
  main=np.bincount(piece).argsort()[-2:];outer=np.bincount(piece).argmax();C=P[faces].mean(1)
  # Keep the outer robe and its original green lining, excluding the small
  # second collar attachments. Remove only the redundant central outer flap;
  # the continuous inner lining stays behind the long trimmed side panels.
  flap=(piece==outer)&(C[:,1]>-.22)&(abs(C[:,0])<.095)&(C[:,2]>.10)
  faces=faces[np.isin(piece,main)&~flap]
  P,N,uv,faces=lower_fabric(P,N,uv,faces,.18)
  width=1.05+.45*np.clip((P[:,1]+.5)/.65,0,1);P[:,0]*=width
  P[:,1]=.80+P[:,1]*1.50;P[:,2]=P[:,2]*.95-.075
  # Fit the cut waist to the existing torso instead of leaving the source
  # garment's wider, rear-shifted cross section as a freestanding hoop.
  waist=np.clip((P[:,1]-.82)/.22,0,1);waist=waist*waist*(3-2*waist)
  P[:,0]*=1-.20*waist
  P[:,2]+=waist*(.019+(P[:,2]+.0215)*1.45-P[:,2])
  P[:,1]+=.014*waist
  N=N@np.diag([1/1.35,1/1.5,1/.95]);J=np.zeros((len(P),4),'u1');W=np.zeros((len(P),4))
  for vi,(x,y,z) in enumerate(P):
   if y>=1.08:
    J[vi,0]=index[lookup['mixamorig:Spine']];W[vi,0]=1
   else:
    panel='back' if z<-.09 else 'left' if x>=0 else 'right';k=min(1,max(0,int((1.04-y)/.32)));f=np.clip((1.04-y)/.32-k,0,1)
    J[vi,:2]=[28+cloth.index(panel+str(k)),28+cloth.index(panel+str(k+1))];W[vi,:2]=[1-f,f]
  # The upper seam follows the same skin weights as its adjacent torso.
  # Ease into the existing cloth below it; no extra bone or runtime solver.
  bp,bj,bw=body_bind;near=cKDTree(bp).query(P)[1]
  for vi,y in enumerate(P[:,1]):
   f=np.clip((y-.94)/.10,0,1);f=f*f*(3-2*f)
   if f<=0:continue
   merged={}
   for ids,weights,amount in [(J[vi],W[vi],1-f),(bj[near[vi]],bw[near[vi]],f)]:
    for ji,weight in zip(ids,weights):merged[int(ji)]=merged.get(int(ji),0)+weight*amount
   pairs=sorted(merged.items(),key=lambda x:-x[1])[:4];J[vi]=0;W[vi]=0
   for k,(ji,weight)in enumerate(pairs):J[vi,k]=ji;W[vi,k]=weight
  fn=np.cross(P[faces[:,1]]-P[faces[:,0]],P[faces[:,2]]-P[faces[:,0]])
  smooth=np.zeros_like(P)
  for corner in range(3):np.add.at(smooth,faces[:,corner],fn)
  good=np.linalg.norm(smooth,axis=1)>1e-10;N[good]=smooth[good]
 P,N,uv,J,W,faces=compact(P,N,uv,J,W,faces)
 if name=='body':body_bind=(P.copy(),J.copy(),W.copy())
 N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-10);W/=W.sum(1,keepdims=True)
 # Merge a final cloth joint's duplicate influence (no fourth cloth bone).
 for row in range(len(J)):
  for x in range(4):
   for y in range(x+1,4):
    if J[row,x]==J[row,y] and W[row,y]>0:W[row,x]+=W[row,y];W[row,y]=0
 J[W<1e-8]=0
 assert np.isfinite(P).all() and np.isfinite(N).all() and uv.min()>-1e-4 and uv.max()<1.0001
 # Copy resized maps once per part; explicit glTF ORM channels retained.
 mat0=src.g['materials'][prim.get('material',0)];mr=mat0.get('pbrMetallicRoughness',{});textures={};gmat={'name':name,'doubleSided':name=='mantle','pbrMetallicRoughness':{'metallicFactor':1,'roughnessFactor':1}}
 for role,info in [('alb',mr.get('baseColorTexture')),('nrm',mat0.get('normalTexture')),('orm',mr.get('metallicRoughnessTexture'))]:
  if info is None:continue
  im=src.image(src.g['textures'][info['index']]['source']);limit=(1024 if name=='body' else 512) if role=='alb' else (512 if name=='body' else 256);im.thumbnail((limit,limit),Image.Resampling.LANCZOS)
  # The existing direct-lit StandardMaterial path does not consume ORM.
  # Keep those source maps beside the editable master; never preload unused GPU data.
  p=(OUT/'maps' if role=='orm' else ROOT/'assets/tex')/f'jessica-{name}-{role}.jpg';p.parent.mkdir(parents=True,exist_ok=True);im.save(p,'JPEG',quality=92 if role=='alb' else 96,subsampling=0,optimize=True)
  if role!='orm':textures[role]={'@t':f'tex/{p.name}'}
  bio=io.BytesIO();im.save(bio,'PNG');ti=len(gout['textures']);gout['textures'].append({'source':len(gout['images'])});gout['images'].append({'bufferView':view(bio.getvalue()),'mimeType':'image/png'})
  if role=='alb':gmat['pbrMetallicRoughness']['baseColorTexture']={'index':ti}
  elif role=='orm':gmat['pbrMetallicRoughness']['metallicRoughnessTexture']={'index':ti}
  else:gmat['normalTexture']={'index':ti}
  report.setdefault('textures',{})[p.name]={'dimensions':im.size,'bytes':p.stat().st_size}
 weights=np.rint(W*255).astype('u1');arg=np.argmax(weights,1);weights[np.arange(len(weights)),arg]=(weights[np.arange(len(weights)),arg].astype(int)+255-weights.sum(1).astype(int)).astype('u1');assert np.all(weights.sum(1)==255)
 # DGM uses Babylon clockwise triangles and flipped V, existing Muad converter.
 assert max(abs(P).reshape(-1))<3.2767 and len(P)<65535
 parts[name]={'n':len(P),'p':pack(np.rint(P*10000).astype('<i2')),'nr':pack(np.rint(N*127).clip(-127,127).astype('i1')),'uv':pack(np.rint(np.clip(uv*np.array([1,-1])+[0,1],0,1)*65535).astype('<u2')),'c':pack(np.full((len(P),3),255,'u1')),'j':pack(J),'w':pack(weights),'i':pack(faces[:,[0,2,1]].astype('<u2')),'i32':False,'material':{'roughness':.94 if name in ['mantle','hood'] else .78,'metalness':.05,'side':'double' if name=='mantle' else 'front','noSheen':1},**textures}
 gm={'name':name,'primitives':[{'attributes':{'POSITION':ga(P.astype('<f4'),'VEC3'),'NORMAL':ga(N.astype('<f4'),'VEC3'),'TEXCOORD_0':ga(uv.astype('<f4'),'VEC2'),'JOINTS_0':ga(J,'VEC4',5121),'WEIGHTS_0':ga(W.astype('<f4'),'VEC4')},'indices':ga(faces.reshape(-1,1).astype('<u2'),'SCALAR',5123),'material':len(gout['materials'])}]};gout['materials'].append(gmat);gout['meshes'].append(gm);ni=len(gout['nodes']);gout['nodes'].append({'name':name,'mesh':len(gout['meshes'])-1,'skin':0});gout['scenes'][0]['nodes'].append(ni)
 report['parts'][name]={'vertices':len(P),'triangles':len(faces),'min':P.min(0).tolist(),'max':P.max(0).tolist()}
clips={}
for cname in ['Idle','Approach','Return','Attack','Special','Ultimate','Hit','Dodge','Death','Victory']:
 src=GLB(R/(cname+'.glb'));an=src.g['animations'][0];sourceRot={};sourcePos={};trs=[];gan={'name':cname,'channels':[],'samplers':[]};duration=0
 def track(nm,path,ts,vs):
  trs.append({'joint':nm,'path':path,'times':pack(ts.astype('<f4')),'values':pack(vs.astype('<f4')),'componentCount':vs.shape[1]});gan['channels'].append({'sampler':len(gan['samplers']),'target':{'node':nodeids[nm],'path':path}});gan['samplers'].append({'input':ga(ts.reshape(-1,1).astype('<f4'),'SCALAR'),'output':ga(vs.astype('<f4'),'VEC4' if path=='rotation' else 'VEC3'),'interpolation':'LINEAR'})
 for ch in an['channels']:
  tgt=ch['target'];s=an['samplers'][ch['sampler']];assert s.get('interpolation','LINEAR')=='LINEAR';sn=src.g['nodes'][tgt['node']]['name'];nm=names[lookup[sn]];ts=src.acc(s['input']).reshape(-1);vs=src.acc(s['output']);
  if cname=='Victory':
   sample=np.linspace(0,2.4,73);sourceTime=ts[-1]*(.70+.30*sample/2.4);vs=Slerp(ts,Rotation.from_quat(vs))(sourceTime).as_quat() if tgt['path']=='rotation' else np.column_stack([np.interp(sourceTime,ts,vs[:,axis]) for axis in range(3)]);ts=sample
  if cname=='Return':ts=ts[-1]-ts[::-1];vs=vs[::-1].copy()
  if cname=='Idle':
   sample=np.linspace(0,2,61);sourceTime=.10*(1-np.cos(sample*np.pi));vs=Slerp(ts,Rotation.from_quat(vs))(sourceTime).as_quat() if tgt['path']=='rotation' else np.column_stack([np.interp(sourceTime,ts,vs[:,axis]) for axis in range(3)]);ts=sample
  duration=max(duration,float(ts[-1]))
  if tgt['path']=='rotation':
   if nm=='hips':
    forward=Rotation.from_quat(vs[0]).apply([0,0,1]);yaw=np.arctan2(forward[0],forward[2])
    # The supplied palm strike extends to source +X/+Z. Align the actual
    # right palm at clip52% with actor +Z, rather than its initial hips yaw.
    if cname=='Attack':yaw+=1.02
    vs=(Rotation.from_rotvec([0,-yaw,0])*Rotation.from_quat(vs)).as_quat()
   sourceRot[lookup[sn]]=Slerp(ts,Rotation.from_quat(vs))
  if tgt['path']=='translation':sourcePos[lookup[sn]]=(ts,vs)
  track(nm,tgt['path'],ts,vs)
 # Sample the original skeleton to author low-cost panel/leg clearance tracks.
 ts=np.linspace(0,duration,max(2,int(duration*30)+1));worlds={}
 for ni in order:
  nq=sourceRot[ni](ts) if ni in sourceRot else Rotation.from_quat(np.tile(nodes[ni].get('rotation',[0,0,0,1]),(len(ts),1)))
  if ni in sourcePos:
   its,ivs=sourcePos[ni];lp=np.column_stack([np.interp(ts,its,ivs[:,axis]) for axis in range(3)])
   if names[ni]=='hips':lp[:,[0,2]]=np.array(nodes[ni]['translation'])[[0,2]]
  else:lp=np.tile(nodes[ni].get('translation',[0,0,0]),(len(ts),1))
  if parents.get(ni) in worlds:
   pq,pp=worlds[parents[ni]];worlds[ni]=(pq*nq,pp+pq.apply(lp))
  else:worlds[ni]=(nq,lp)
 hi=lookup['mixamorig:Hips'];hq,hp=worlds[hi];forward=hq.apply([0,0,1]);yaw=np.arctan2(forward[:,0],forward[:,2]);turn=Rotation.from_rotvec(np.column_stack([np.zeros_like(yaw),yaw,np.zeros_like(yaw)]))
 for panel,x,z in [('back',0,-.16),('left',.17,0),('right',-.17,0)]:
  prevQ=None;prevP=None
  for k in range(3):
   nm=panel+str(k);ji=28+cloth.index(nm);_,rp,par,rq,rs=joints[ji]
   if cname=='Death':
    q=np.tile(rq,(len(ts),1));p=np.tile(rp,(len(ts),1))
    if k==0:
     restH=Rotation.from_matrix(wm(hi)[:3,:3]);offsets=P-wm(hi)[:3,3];minimum=np.array([((hq[i]*restH.inv()).apply(offsets)+hp[i])[:,1].min() for i in range(len(ts))]);lift=np.maximum(0,.025-minimum);p+=hq.inv().apply(np.column_stack([np.zeros(len(ts)),lift,np.zeros(len(ts))]))
   else:
    target=hp+turn.apply(np.tile([x,1.04-k*.32,z],(len(ts),1))-np.array(nodes[hi]['translation']))
    if panel!='back' and k>0:
     leg=lookup['mixamorig:'+('Left' if panel=='left' else 'Right')+('Leg' if k==1 else 'Foot')];_,legp=worlds[leg];restp=wm(leg)[:3,3]
     delta=legp-hp-turn.apply(np.tile(restp-np.array(nodes[hi]['translation']),(len(ts),1)))
     target+=delta*.75
    # Mild, closed-loop secondary motion, in world space, below the waist.
    wind=(.005 if cname=='Idle' else .018)*np.sin(2*np.pi*ts/duration)*k
    target+=turn.apply(np.column_stack([np.zeros(len(ts)),np.zeros(len(ts)),wind]))
    target[:,1]=np.maximum(target[:,1],.39 if k==2 else .25)
    pq,pp=(hq,hp) if k==0 else (prevQ,prevP)
    q=(pq.inv()*turn).as_quat();p=pq.inv().apply(target-pp)
    prevQ,prevP=turn,target
   track(nm,'rotation',ts,q);track(nm,'translation',ts,p)
 clips[cname]={'duration':duration,'tracks':trs};gout['animations'].append(gan);report['clips'][cname]={'duration':duration,'tracks':len(trs)}
header={'v':5,'jointFormat':'local-trs','joints':joints,'parts':parts,'clips':clips,'materialMode':'standard'}
h=json.dumps(header,separators=(',',':')).encode();h+=b' '*(-len(h)%4);output=ROOT/'assets/models/jessica-meshy.dgm';output.write_bytes(b'DGM1'+struct.pack('<I',len(h))+h+blob)
for mesh in gout['meshes']:
 for prim in mesh['primitives']:
  for ai in prim['attributes'].values():gout['bufferViews'][gout['accessors'][ai]['bufferView']]['target']=34962
  gout['bufferViews'][gout['accessors'][prim['indices']]['bufferView']]['target']=34963
gout['buffers'][0]['byteLength']=len(gb);h=json.dumps(gout,separators=(',',':')).encode();h+=b' '*(-len(h)%4);gb.extend(b'\0'*(-len(gb)%4));master=OUT/'jessica-mobile.glb';master.write_bytes(b'glTF'+struct.pack('<II',2,28+len(h)+len(gb))+struct.pack('<I4s',len(h),b'JSON')+h+struct.pack('<I4s',len(gb),b'BIN\0')+gb)
report.update(joints=len(joints),dgm_bytes=output.stat().st_size,glb_bytes=master.stat().st_size,dgm_sha256=hashlib.sha256(output.read_bytes()).hexdigest());(OUT/'validation.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report,indent=2))
