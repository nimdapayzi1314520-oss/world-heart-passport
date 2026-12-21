from base import *
from scipy.spatial.transform import Rotation as Rot
import math
from scipy.spatial import cKDTree
def clean(s):return s.split(':')[-1]
names=[clean(k) for k in bones]
idx={name:i for i,name in enumerate(names)}
parent={clean(k):clean(b["parent"]) for k,b in bones.items()}
W=np.zeros((len(base),len(names)))
for k,entries in weights.items():
    i,w=np.array(entries).T
    W[i.astype(int),idx[clean(k)]]=w
W/=np.maximum(W.sum(1,keepdims=True),1e-8)
def matrix(e):return Rot.from_euler('xyz',e,degrees=True).as_matrix()
def down(broad):
    out={}
    for lr,s in [('Left',1),('Right',-1)]:
        out[lr+"Arm"]=matrix([4,0,s*(-32+broad)])
        out[lr+"ForeArm"]=matrix([32,-s*6,-s*4])
        out[lr+"Hand"]=matrix([4,s*8,0])
        for n,f in enumerate(["Index","Middle","Ring","Pinky"]):
            for j in range(1,4):
                out[lr+"Hand"+f+str(j)]=matrix([0,0,-s*((9+n*3) if j==1 else (12+n*3))])
        out[lr+"UpLeg"]=matrix([0,0,-s*4])
        out[lr+"Foot"]=matrix([0,0,s*4])
    return out
def trans(bind,rots,extra=None):
    mats={}
    def solve(n):
        p=parent[n]
        if p and p not in mats: solve(p)
        M=np.eye(4); M[:3,:3]=rots.get(n,np.eye(3))
        M[:3,3]=bind[n]-(bind[p] if p else 0)
        if n=='Hips' and extra is not None:M[:3,3]+=extra
        mats[n]=mats[p]@M if p else M
    for n in names: solve(n)
    return mats
def skinmats(bind,mats):
    out=[]
    for n in names:
        M=mats[n].copy()
        M[:3,3]-=M[:3,:3]@bind[n]
        out.append(M[:3,:4])
    return np.array(out)
def skin(v,w,sm):
    return np.einsum('nij,nj->ni',(w@sm.reshape(len(names),12)).reshape(-1,3,4),np.c_[v,np.ones(len(v))])
def dense(n,name):
    w=np.zeros((n,len(names))); w[:,idx[name]]=1; return w
def closeweights(v,points,w):
    d,i=cKDTree(points).query(v,k=4)
    a=1/(d*d+1.e-8)
    return np.einsum('ijk,ij->ik',w[i],a/a.sum(1,keepdims=True))
def morph(race,muscle,waist,mods):
    v=base.copy()
    for a,b in zip(('caucasian','asian','african'),race):
        if b: v+=tgt(a+'-male-young')*b
    for m,a in zip(('average','max'),(1-muscle,muscle)):
        for w,b in zip(('average','min' if waist<0 else 'max'),(1-abs(waist),abs(waist))):
            if m==w=='average' or a*b==0:continue
            v+=tgt('universal-male-young-'+m+'muscle-'+w+'weight')*(a*b)
    for mod,value in mods.items():
        for s in (['l-','r-'] if mod.startswith(('eye-','cheek-')) else ['']):v+=value*tgt(s+mod)
    v[:,1]-=v[:13380,1].min()
    return v
if __name__=='__main__':
    v=morph((1,0,0),.5,-.1,{'head-square':.3}); j=joints(v)
    n=trans(j,down(0)); sk=skinmats(j,n)
    for b,M in n.items():
        if b.startswith('Right'):continue
        print(b, j[b].round(3),M[:3,3].round(3))
    print('low',skin(v,W,sk)[:13380,1].min())
