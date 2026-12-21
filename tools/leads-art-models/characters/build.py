from actors import cast
from props import accessories
from tailor import tailor,coiffure,facial_detail
from export import *
from mesh import *
import sys
def rgb(s):return np.array(list(bytes.fromhex(s)))
@lru_cache(64)
def texdata(prefix,size):
    path=next(p for p in Z.namelist() if p.startswith(prefix) and p.endswith('.png') and 'normal' not in p and '_ao' not in p)
    return np.asarray(Image.open(BytesIO(Z.read(path))).convert('RGBA').resize((size,size),Image.Resampling.LANCZOS))
def raster(arr):return Image.fromarray(np.clip(arr,0,255).astype('uint8'))
def fabric(path,col,size,sub=''):
    img=texdata(path,size); l=img[:,:,:3].mean(2)
    domain=(l>15)&(img[:,:,3]>32)
    luminance=l/np.median(l[domain]) if domain.any() else np.ones_like(l)
    if sub in ('top','liner') and 'casualsuit05' in path:luminance=l/75
    if sub=='top' and 'casualsuit06' in path:luminance=l/175
    if sub=='top' and 'casualsuit02' in path:luminance=np.clip(l/72,.45,1.28)
    if sub=='lower' and 'casualsuit' in path:luminance=l/102
    rgbdata=np.clip(luminance,.27,1.7)[:,:,None]**.85*rgb(col)
    return raster(np.dstack([rgbdata,img[:,:,3]]))
def geom(tag):
    path=next(p for p in Z.namelist() if p.endswith('/'+tag+'.mhclo'))
    return path,path.rsplit('/',1)[0]+'/'
def build(key):
    height,race,muscle,mass,elbow,mods,skinid,tint,eye,brow,hair,haircol,outfit,shoes,palette=cast[key]
    colors=palette.split()
    v=morph(race,muscle,mass,mods)
    j=joints(v);posed=trans(j,down(elbow));sm=skinmats(j,posed)
    parts=[];hidden=[]
    def put(name,p,w,u,f,tex,**params):
        parts.append((name,skin(p,w,sm),w,u,f,tex,params))
    for tag in ['high-poly','eyebrow%03d'%brow,'eyelashes01',hair,'shoes%02d'%shoes,'male_'+('elegantsuit01' if outfit=='e' else 'casualsuit'+outfit)]:
        path,prefix=geom(tag)
        p,w,u,f,rm=dress(v,path)
        if path.startswith(('eyes','eyebrows','eyelashes','hair')):w=dense(len(p),'Head')
        if tag=='high-poly':put('eyes',p,w,u,f,raster(texdata('eyes/materials/'+eye+'_eye',256)),rough=.38,cut=.5)
        elif tag.startswith('eyebrow'):put('brows',p,w,u,f,fabric(prefix,haircol,128),cut=.23)
        elif tag.startswith('eyelashes'):put('lashes',p,w,u,f,fabric(prefix,'402722',128),cut=.38)
        elif tag==hair:put('hair',coiffure(key,p,v),w,u,f,fabric(prefix,haircol,256),cut=.27)
        elif tag.startswith('shoes'):
            hidden.extend(rm); put('shoes',p,w,u,f,raster(texdata(prefix,256)[:,:,:3]))
        else:
            hidden.extend(rm)
            lab=connected(p,f)
            groupsByOutfit={'05':{'top':[1,0],'liner':[2],'lower':[3]},'02':{'top':[1],'lower':[0]},'e':{'top':[1],'lower':[0]}}
            partspec=groupsByOutfit.get(outfit,{'top':[0],'lower':[1]})
            for slot,components in partspec.items():
                g=f[np.isin(lab[f[:,0,0]],components)]
                i=['top','liner','lower'].index(slot)
                dye=colors[i]
                tex=fabric(prefix,dye,512 if slot=='top' else 256,slot)
                pp,uu,gg,tex=tailor(key,slot,tex,p,u,g,colors)
                put(slot,pp,w,uu,gg,tex)
    f=groups['body']; f=f[~np.isin(f[:,:,0],hidden).all(1)]
    if key in ('mikkel','elian'):
        # Hide shoulder faces beneath the high knitted collar without cutting throat or beard.
        a=v[f[:,:,0]].mean(1)
        f=f[~((a[:,1]<15.1)&(a[:,1]>14.24)&(abs(a[:,0])<1.02))]
    tex=raster(texdata('skins/'+skinid+'/',1024)[:,:,:3]*tint)
    put('skin',v,W,baseUV,f,facial_detail(key,v,tex,baseUV,f),rough=.74)
    accessories(key,v,posed,parts)
    lo=min(p[f[:,:,0],1].min() for _,p,w,u,f,*_ in parts)
    hi=max(p[f[:,:,0],1].max() for _,p,w,u,f,*_ in parts)
    factor=height/(hi-lo)
    def scale(p):return (p-[0,lo,0])*factor
    shoeP,shoeW=next((scale(p),w) for name,p,w,*_ in parts if name=='shoes')
    glb=GLB(key,{n:scale(m[:3,3]) for n,m in posed.items()},list(cast).index(key),(shoeP,shoeW))
    for name,p,w,u,f,tex,params in parts:
        glb.mesh(name,scale(p),w,u,f,glb.material(name,tex,**params))
    path=Path('preview')/(key+'_rig_lh.glb')
    glb.save(path)
    print(key,path.stat().st_size,len(parts),flush=True)
if __name__=='__main__':
    Path('preview').mkdir(exist_ok=True)
    for key in sys.argv[1:] or cast:build(key)
