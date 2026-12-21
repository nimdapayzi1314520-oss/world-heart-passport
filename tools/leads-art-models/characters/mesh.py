from rigs import *
import zipfile
from io import BytesIO
from PIL import Image
Z=zipfile.ZipFile('cc0.zip')
def lines(entry):
    return Z.read(entry).decode('utf8',errors='ignore').splitlines()
@lru_cache(100)
def asset(path):
    entries=lines(path)
    data=[]; remove=[]; scales=np.ones((3,3)); mode=''
    for ln in entries:
        p=ln.split()
        if len(p)==0 or p[0].startswith('#'):continue
        if p[0] in ('x_scale','y_scale','z_scale'):scales['xyz'.index(p[0][0])]=[float(t) for t in p[1:4]]
        elif p[0]=='obj_file':geo=path.rsplit('/',1)[0]+'/'+p[1]
        elif p[0]=='verts':mode='verts'
        elif p[0]=='delete_verts':mode='remove'
        elif mode=='verts' and p[0].isdigit():data.append([float(t) for t in p[:9]] if len(p)>1 else [int(p[0]),0,0,1,0,0,0,0,0])
        elif mode=='remove':
            while p:
                a=int(p.pop(0)); b=a
                if p and p[0]=='-':
                    p.pop(0); b=int(p.pop(0))
                remove.extend(range(a,b+1))
    _,uv,gr=obj(lines(geo))
    return np.array(data),scales,uv,np.concatenate(list(gr.values())),np.array(remove,dtype=int)
def dress(v,path):
    data,scales,uv,f,remove=asset(path)
    d=[abs(v[int(a),i]-v[int(b),i])/k if a!=b else 1 for i,(a,b,k) in enumerate(scales)]
    i=data[:,:3].astype(int)
    w=data[:,3:6]
    p=np.einsum('ijk,ij->ik',v[i],w)+data[:,6:9]*d
    return p,np.einsum('ijk,ij->ik',W[i],w),uv,f,remove
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
def connected(v,f):
    t=f[:,:,0]
    a=t.ravel();b=np.roll(t,-1,axis=1).ravel()
    _,lab=connected_components(coo_matrix((np.ones(len(a)),(a,b)),shape=(len(v),len(v))),directed=False)
    return lab
if __name__=='__main__':
    v=morph((1,0,0),.45,-.10,{'chin-width-incr':.2})
    for path in Z.namelist():
        if not path.endswith('.mhclo') or 'male_' not in path or 'female' in path:continue
        p,w,u,f,r=dress(v,path)
        lab=connected(p,f)
        print(path,lab.max()+1)
        for k in set(lab):
            vs=p[lab==k]
            if len(vs)>70:print(k,len(vs),vs.min(0).round(2),vs.max(0).round(2))
