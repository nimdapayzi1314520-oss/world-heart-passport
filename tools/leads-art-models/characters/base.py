import numpy as np, json, gzip
from pathlib import Path
from collections import defaultdict
from functools import lru_cache
D=Path("mpfb/src/mpfb/data")
def obj(lines):
    verts=[]; uv=[]; faces=defaultdict(list); g="default"
    for ln in lines:
        p=ln.split()
        if not p:continue
        if p[0]=='v':verts.append([float(s) for s in p[1:4]])
        if p[0]=='vt':uv.append([float(p[1]),1-float(p[2])])
        if p[0]=='g':g=p[1]
        if p[0]=='f':faces[g].append([[int(t) - 1 if t else 0 for t in s.split('/')[:2]] for s in p[1:]])
    return np.array(verts),np.array(uv),{g:np.asarray(f) for g,f in faces.items()}
base,baseUV,groups=obj(open(D/"3dobjs/base.obj"))
bones=json.load(open(D/"rigs/standard/rig.mixamo.json"))['bones']
weights=json.load(open(D/"rigs/standard/weights.mixamo.json"))['weights']
@lru_cache(256)
def tgt(key):
    path = next((D/"targets").glob("*/"+key+".target.gz"))
    out=np.zeros_like(base)
    raw=np.loadtxt(path)
    if raw.size:out[raw[:,0].astype(int)]=raw[:,1:]
    return out
def verts(name='caucasian'):
    return base+tgt(name+"-male-young")+tgt("universal-male-young-averagemuscle-averageweight")
def joints(verts):
    out={}
    for key,b in bones.items():
        h=b['head']
        if h['strategy']=='CUBE':i=np.unique(groups[h['cube_name']][:,:,0])
        elif h['strategy']=='MEAN':i=h['vertex_indices']
        elif h['strategy']=='VERTEX':i=[h['vertex_index']]
        else: print(h); continue
        out[key.split(':')[1]]=verts[i].mean(0)
    return out
if __name__=='__main__':
    v=verts(); lo=v[np.unique(groups['body'][:,:,0]),1].min()
    v[:,1]-=lo
    for key,val in joints(v).items():
        if 'Right' not in key:print(key,val.round(3))
    for key,g in groups.items():
        if not key.startswith('joint-') and 'right' not in key:
            i=np.unique(g[:,:,0])
            print(key,len(i),i.min(),i.max(),v[i].min(0).round(3),v[i].max(0).round(3),v[i].mean(0).round(3))
    print('lo',lo)
    for k,w in weights.items():
        if k.startswith('mixamorig:Right'):continue
        print(k,len(w),np.array(w)[:,0].max())
