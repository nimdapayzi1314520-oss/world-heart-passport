"""Serialize glTF in metres. Source faces +Z. Y half-turn, then X-reflect to
counter the X conversion at Babylon default LH load. Net transform is Z mirror."""
import struct
from rigs import *
from io import BytesIO
from PIL import Image
mirror=np.array([1.,1.,-1.])
def frames(clip,u,style):
    a=math.sin(u*math.tau); b=math.cos(u*math.tau)
    c=math.sin(u*math.tau*2); d=math.cos(u*math.tau*2)
    wave=.85+.03*style
    out={'Spine2':[-.65*wave*a,.75*a,0], 'Neck':[.32*a,.34*b,0],
         'Head':[.48*a,1.15*wave*a,.52*b], 'Hips':[0,.65*b,0]}
    shift=np.array([.004*a,.0016*b,0])
    for side,s in [('Left',1),('Right',-1)]:
        out[side+'Arm']=[.45*b,0,s*.4*a];out[side+'ForeArm']=[.6*a,0,0]
        out[side+'Shoulder']=[0,0,s*.48*a]
        out[side+'UpLeg']=[0,0,-.24*a]
    if clip in ('Walk','Run'):
        r=clip=='Run'
        # Opposed limbs. Leading heel to planted foot to toe-off, then swing.
        shift=np.array([(.018 if r else .022)*a,(.034 if r else .018)*(1-d)-.046,0])
        out['Hips']=[5 if r else 0,-4*b,1.65*a]
        out['Spine2']=[2+1.1*d,(11 if r else 8)*b,-2.7*a]
        out['Neck']=[-2-.7*d,0,0]
        out['Head']=[-3 if r else 0,-2.8*b,.8*a]
        for side,s in [('Left',1),('Right',-1)]:
            phase=(u+(0 if s==1 else .5))%1
            def curve(x):return float(np.interp(phase,np.linspace(0,1,len(x)),x))
            out[side+'UpLeg']=[curve([-39,-15,4,19,16,-18,-51,-54,-39] if r else [-20,-14,-3,5,14,7,-16,-24,-20]),0,-1.6*a]
            out[side+'Leg']=[curve([12,22,16,19,35,76,66,35,12] if r else [0,8,4,5,9,37,42,17,0]),0,0]
            sole=curve([-9,0,0,8,24,35,12,0,-9] if r else [-8,0,0,0,12,31,17,3,-8])
            out[side+'Foot']=[sole-out[side+'UpLeg'][0]-out[side+'Leg'][0]-out['Hips'][0],0,0]
            out[side+'Arm']=[s*b*(24 if r else 14)+17*(1 if r else .17),0,s*(4 if r else 1.5)]
            out[side+'ForeArm']=[(-63 if r else -8)+(10 if r else 6)*s*b,0,0]
            out[side+'Shoulder']=[0,0,0]
    if clip in ('Interact','Dialogue'):
        q=(1-b)*.5
        out['Head']=[(8 if clip=='Interact' else 3)*q+1.8*c,3*a,-q*2]
        out['RightArm']=[-28*q if clip=='Interact' else -7*q,4*q,-5*q]
        out['RightForeArm']=[-28*q if clip=='Interact' else -22*q,-14*q,0]
        out['Spine2']=[5*q if clip=='Interact' else q,-3*q,0]
    return out,shift
class GLB:
    def __init__(self,key,bind,style,sole):
        self.data=bytearray()
        self.spec={k:[] for k in 'nodes skins meshes materials images textures animations bufferViews accessors'.split()}
        self.root='M3_5_'+key.upper()+'_ROOT'
        self.spec.update(asset=dict(version='2.0',generator='World Heart Passport / cast candidate',extras=dict(id=key,status='CANDIDATE',preMirrorAxis='X',forwardAfterBabylonLH='-Z')),scene=0,scenes=[{'nodes':[0]}])
        self.add('nodes',dict(name=self.root,children=[idx['Hips']+1]))
        ibm=[]
        for n in names:
            t=bind[n]*mirror
            vec=t-bind[parent[n]]*mirror if parent[n] else t
            obj=dict(name=n,translation=vec.tolist())
            child=[1+idx[b] for b in names if parent[b]==n]
            if child:obj['children']=child
            self.add('nodes',obj)
            mat=np.eye(4);mat[3,:3]=-t;ibm.append(mat.ravel())
        self.add('skins',dict(name=key+'_skeleton',skeleton=1+idx['Hips'],joints=list(range(1,1+len(names))),inverseBindMatrices=self.access(ibm,5126)))
        for clip,duration,steps in [('Idle',3.75+.06*style,12),('Walk',1.02+.008*style,24),('Dialogue',2.6,16),('Interact',1.8,16),('Run',.75,24)]:
            if clip in ('Interact','Run') and key!='player':continue
            anim=dict(name=clip,samplers=[],channels=[])
            ts=np.linspace(0,1,steps+1)
            times=self.access(ts*duration,5126,bounds=True)
            samples=[frames(clip,u,style) for u in ts]
            # For each contact key compute the lowest deformed point of the
            # actual shoes, rather than assuming identical sole heights.
            points,weights=sole
            for angles,offset in samples:
                rots={n:matrix(rxyz) for n,rxyz in angles.items()}
                sk=skinmats(bind,trans(bind,rots))
                offsets=skin(points,weights,sk)[:,1]
                offset[1]=-min(offsets)
            for bone in samples[0][0]:
                q=Rot.from_euler('xyz',[r[bone] for r,_ in samples],degrees=True).as_quat()*[-1,-1,1,1]
                self.track(anim,bone,'rotation',times,q)
            self.track(anim,'Hips','translation',times,[(bind['Hips']+offset)*mirror for _,offset in samples])
            self.add('animations',anim)
        self.materials={}
    def add(self,k,item):
        a=self.spec[k]; a.append(item);return len(a)-1
    def track(self,a,name,path,t,x):
        a['channels'].append(dict(sampler=len(a['samplers']),target=dict(node=1+idx[name],path=path)))
        a['samplers'].append(dict(input=t,output=self.access(x,5126)))
    def view(self,data,target=None):
        v=dict(buffer=0,byteLength=len(data),byteOffset=len(self.data))
        if target:v['target']=target
        self.data+=data
        self.data+=b'\0'*(-len(data)%4)
        return self.add('bufferViews',v)
    def access(self,x,dtype,target=None,norm=False,bounds=False):
        a=np.asarray(x,dtype={5121:'u1',5123:'<u2',5126:'<f4'}[dtype])
        assert np.isfinite(a).all()
        a=a.reshape(len(a),-1)
        t={1:'SCALAR',2:'VEC2',3:'VEC3',4:'VEC4',16:'MAT4'}[a.shape[1]]
        desc=dict(bufferView=self.view(a.tobytes(),target),componentType=dtype,count=len(a),type=t)
        if norm:desc['normalized']=True
        if bounds:desc.update(min=a.min(0).tolist(),max=a.max(0).tolist())
        return self.add('accessors',desc)
    def material(self,tag,tex,metal=.0,rough=.8,cut=None):
        if tag in self.materials:return self.materials[tag]
        b=BytesIO()
        if cut is None: tex.convert('RGB').save(b,'JPEG',quality=84,optimize=True); mime='image/jpeg'
        else:
            tex.convert('RGBA').quantize(colors=128,method=2,dither=0).save(b,'PNG',optimize=True);mime='image/png'
        image=self.add('images',dict(name=tag,mimeType=mime,bufferView=self.view(b.getvalue())))
        tid=self.add('textures',dict(source=image))
        mat=dict(name=tag,pbrMetallicRoughness=dict(baseColorTexture={'index':tid},roughnessFactor=rough,metallicFactor=metal),doubleSided=True)
        if cut is not None:mat.update(alphaMode='MASK',alphaCutoff=cut)
        mid=self.add('materials',mat);self.materials[tag]=mid
        return mid
    def mesh(self,name,p,w,uv,f,mat):
        # Smooth before splitting islands so UV seams keep continuous normals.
        if f.shape[1]==4:f=f[:,[0,1,2,0,2,3]].reshape(-1,3,2)
        k=f[:,:,0]
        a,b,c=p[k].transpose(1,0,2)
        n=np.cross(b-a,c-a);norm=np.linalg.norm(n,axis=1)
        m=norm>1.e-12
        n=n[m];f=f[m];k=k[m]
        normal=np.zeros_like(p)
        for i in range(3):np.add.at(normal,k[:,i],n)
        length=np.linalg.norm(normal,axis=1)
        normal[length<1.e-14]=[0,1,0]
        normal/=np.maximum(np.linalg.norm(normal,axis=1)[:,None],1.e-15)
        uniq,ind=np.unique(f.reshape(-1,2),axis=0,return_inverse=True)
        ix,j=uniq.T
        w=np.maximum(w[ix],0)
        ji=np.argsort(-w,axis=1)[:,:4]
        wt=np.take_along_axis(w,ji,axis=1)
        assert wt.sum(1).min()>0
        wt=np.rint(255*wt/wt.sum(1)[:,None]).astype(int)
        wt[:,0]+=255-wt.sum(1)
        ji[wt==0]=0
        u=uv[j]
        attrs=dict(POSITION=self.access(p[ix]*mirror,5126,34962,bounds=True),NORMAL=self.access(normal[ix]*mirror,5126,34962),JOINTS_0=self.access(ji,5121,34962),WEIGHTS_0=self.access(wt,5121,34962,norm=True),TEXCOORD_0=self.access(np.rint(u*65535),5123,34962,norm=True) if u.min()>=0 and u.max()<=1 else self.access(u,5126,34962))
        indices=self.access(ind.reshape(-1,3)[:,[0,2,1]].ravel(),5123,34963)
        mesh=self.add('meshes',dict(name=name,primitives=[dict(attributes=attrs,indices=indices,material=mat)]))
        # Keep skinned nodes at scene level per glTF 2.0. The semantic root parents the armature.
        node=self.add('nodes',dict(name=name,skin=0,mesh=mesh))
        self.spec['scenes'][0]['nodes'].append(node)
    def save(self,path):
        self.spec['buffers']=[{'byteLength':len(self.data)}]
        js=json.dumps(self.spec,separators=(',',':')).encode()
        js+=b' '*(-len(js)%4)
        path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(js)+len(self.data),len(js),b'JSON')+js+struct.pack('<I4s',len(self.data),b'BIN\x00')+self.data)
