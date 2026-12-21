from rigs import *
import trimesh as tm
from PIL import Image
def swatch(color):return np.array(list(bytes.fromhex(color)))
def accessories(key,v,j,parts):
    pieces=[]
    default='Spine2'
    gold='caa16a';charcoal='1f222b';navy='1d2e3f';leather='65412d';bright='e8dcc0'
    def add(mesh,colour,b=None):
        pieces.append((mesh.vertices,mesh.faces,colour,b or default))
    def pill(c,r,col,b=None):
        ob=tm.creation.icosphere(subdivisions=2)
        ob.vertices=ob.vertices*r+c
        add(ob,col,b)
    def box(c,s,col,bevel=.055,b=None):
        r=np.minimum(bevel,np.array(s)*.45)
        ob=tm.creation.box(np.array(s)-r*2)
        delta=tm.creation.icosphere(subdivisions=1).vertices*r
        pts=np.concatenate([delta+p for p in ob.vertices])
        add(tm.convex.convex_hull(pts).apply_translation(c),col,b)
    def cyl(c,r,d,col,b=None):
        add(tm.creation.cylinder(r,d,sections=24).apply_translation(c),col,b)
    def tube(pts,r,col,b=None,flat=1.,loop=False):
        pts=np.asarray(pts,dtype=float)
        tg=np.roll(pts,-1,0)-np.roll(pts,1,0)
        if not loop:tg[0]=pts[1]-pts[0];tg[-1]=pts[-1]-pts[-2]
        tg/=np.linalg.norm(tg,axis=1)[:,None]
        basis=np.array([1,0,0] if flat!=1 else np.eye(3)[np.argmin(abs(tg).max(0))])
        z=np.cross(tg,basis);z/=np.maximum(np.linalg.norm(z,axis=1)[:,None],1e-8)
        x=np.cross(z,tg)
        vv=[];ff=[]
        for i,c in enumerate(pts):
            for k in range(8):
                t=k*np.pi/4
                vv.append(c+r*(x[i]*np.cos(t)+z[i]*np.sin(t)*flat))
                if i+1<len(pts) or loop:
                    a=i*8+k;h=i*8+(k+1)%8;d=((i+1)%len(pts)-i)*8
                    ff.extend([[a,h,h+d],[a,h+d,a+d]])
        pieces.append((np.array(vv),np.asarray(ff),col,b or default))
    if key=='davis':
        for s in [1,-1]:
            line=np.array([[.68,11.7,1.93],[.75,12.5,1.8],[.8,13.52,1.7],[.78,14.35,1.32],[.76,15.06,.73],[.68,15.38,.19],[.49,15.36,-.37],[.28,15.31,-.6],[0,15.31,-.65]])*[s,1,1]
            tube(line,.111,'292831',flat=.29)
            line[:,0]+=s*.073;line[:,2]+=.027
            tube(line,.011,gold)
            box((s*.716,12.07,1.87),(.21,.19,.114),gold)
        box((0,11.55,1.952),(1.53,.9,.55),'20232b')
        box((-.597,11.55,2.18),(.35,.88,.38),'30343a')
        box((.11,12.027,1.93),(.51,.25,.5),'272935')
        box((-.47,12.035,1.94),(.2,.1,.23),gold)
        for r,depth,col,z in [(.37,.11,'454a55',2.22),(.32,.32,'141927',2.38),(.331,.14,'3c404b',2.55),(.311,.16,'141927',2.67),(.313,.028,gold,2.744),(.297,.06,'171822',2.78),(.24,.055,'2b4760',2.802),(.15,.03,'101929',2.823)]:
            cyl((.105,11.55,z),r,depth,col)
        cyl((.02,11.64,2.845),.04,.01,'94babd')
    if key=='noah':
        box((0,12.47,-1.64),(2.92,5.45,1.63),'1d353b',.49)
        box((0,14.32,-1.86),(3.1,1.94,1.94),'305159',.42)
        box((0,11.88,-2.1),(2.68,2.63,1.04),'426664',.37)
        for s in [-1,1]:
            line=np.array([[1.71,11.01,.78],[1.42,11.45,1.49],[1.23,12.6,1.62],[1.11,13.58,1.57],[1.18,14.3,1.23],[1.16,14.87,.68],[1.12,15.06,-.02],[1,14.93,-.67],[.95,14.35,-1.36]])*[s,1,1]
            tube(line,.228,'25282c',flat=.45)
            line[:,2]+=.1
            tube(line,.086,'be6533',flat=.31)
            box((s*1.18,12.9,1.75),(.43,.32,.12),'474748')
            box((s*.83,12.05,-2.58),(.27,3.87,.19),'243238')
            box((s*.83,12.45,-2.68),(.31,.39,.19),'b0592e')
        box((0,13.05,1.79),(2.35,.16,.08),'323138')
        box((0,13.05,1.834),(.3,.26,.12),'b48d5a')
    if key=='mikkel':
        e=v[14598:14670].mean(0)
        for s in [-1,1]:
            t=np.linspace(0,np.pi*2,36,endpoint=False)
            angle=lambda q:np.sign(q)*abs(q)**.97
            x=e[0]+.235*angle(np.cos(t))
            tube(np.array([x*s,e[1]-.02+.207*angle(np.sin(t)),e[2]+.315-.23*x]).T,.012,'6f6759','Head',loop=True)
            tube([[.54*s,e[1]+.04,1.48],[.723*s,e[1]+.04,1.305],[.779*s,e[1]+.029,.47],[.774*s,e[1]-.072,.31]],.014,'574e43','Head')
        tube([[-.095,e[1]+.071,1.604],[0,e[1]+.092,1.63],[.095,e[1]+.071,1.604]],.013,'756757','Head')
    if key=='jaewon':
        pill((0,13.47,-.66),(1.32,.77,.7),navy)
        for s in [-1,1]:
            pts=np.array([[.092,13.4,.96],[.75,13.64,.72],[1.03,13.94,.25],[.95,13.99,-.36],[.64,13.84,-.95],[0,13.7,-1.23]])*[s,1,1]
            tube(pts,.29,'636572')
            pts[:,2]+=.277;tube(pts,.022,'c7ac80')
            tube([[.3*s,13.38,1.18],[.42*s,12.75,1.29],[.41*s,12.16,1.4],[.45*s,11.88,1.41]],.021,bright)
            tube([[.41*s,12.08,1.4],[.45*s,11.87,1.41]],.032,gold)
    if key=='player':
        tube([[1.58,9,-.2],[1.15,9.92,-1.17],[.38,11.4,-1.4],[-.65,12.86,-1.24],[-.98,13.71,-.85],[-1.05,14.15,-.3],[-1.05,14.17,.44],[-1.01,13.89,.93],[-.72,13.4,1.36],[-.36,12.86,1.55],[.14,12.05,1.72],[.65,11.12,1.79],[1.12,10.25,1.71],[1.49,9.57,1.48]],.158,leather,flat=.29)
        box((1.21,9.13,1.68),(1.53,1.65,.58),'6c4533',.15,'Hips')
        box((1.21,9.5,1.994),(1.49,.78,.142),'83573b',.092,'Hips')
        box((1.21,9.24,2.064),(.3,.184,.069),gold,.03,'Hips')
    if key in ('luca','elian'):
        w=j['LeftHand'][:3,3]
        t=np.linspace(0,np.pi*2,24,endpoint=False)
        for num,col in enumerate([leather,gold,'1e4553'] if key=='luca' else [leather]):
            ring=np.array([.347*np.cos(t),.087*np.sin(t)+.184+num*.086,.465*np.sin(t)-.074]).T
            tube(w+ring,.049 if key=='luca' else .112,col,'LeftForeArm',loop=True)
        if key=='elian':
            cyl(w+[0,.28,.462],.21,.12,gold,'LeftForeArm')
            cyl(w+[0,.28,.53],.175,.024,navy,'LeftForeArm')
            tube(w+np.array([[-.08,.334,.55],[0,.28,.55],[.074,.394,.55]]),.013,bright,'LeftForeArm')
    if key in ('elian','mikkel'):
        navy='c7b9a7' if key=='mikkel' else '212c39'
        rows=[(15.43,.53,.65,.17),(15.44,.625,.79,.18),(15.38,.643,.79,.164),(15.25,.64,.835,.175),(15.21,.664,.834,.16),(15.07,.665,.844,.163),(14.99,.702,.85,.18),(14.93,.788,.896,.18),(14.86,.993,.941,.18),(14.69,1.11,1.022,.19),(14.3,1.12,1.015,.19),(13.86,.89,1.237,.18),(13.57,.93,1.285,.156)]
        vs=[];fs=[]
        for i,(y,rx,rz,z) in enumerate(rows):
            for k in range(32):
                t=2*np.pi*k/32
                vs.append([rx*np.cos(t),y-.103*np.sin(t),z+rz*np.sin(t)])
                a=i*32+k;h=i*32+(k+1)%32
                if i:fs.extend([[a,h,h-32],[a,h-32,a-32]])
        pieces.append((np.array(vs),np.array(fs),navy,'Spine2'))
        if key=='elian':
            box((.91,13.61,1.629),(.295,.046,.068),gold,.018)
    if key=='conor':
        for s in [-1,1]:
            tube([[.31*s,14.41,1.022],[.18*s,14.01,1.245],[0,13.7,1.412]],.014,'946332')
        pill((0,13.655,1.48),(.118,.162,.033),gold)
    if key=='luca':
        t=np.linspace(-np.pi/2,np.pi/2,28)
        tube(np.stack([.77*np.sin(t),15.17-.63*np.cos(t),.31+1.183*np.cos(t)],1),.014,gold)
    if pieces:
        pos=[];faces=[];uv=[];weights=[];count=0
        for i,(points,tri,col,joint) in enumerate(pieces):
            pos.append(points);faces.append(tri+count);count+=len(points)
            weights.append(dense(len(points),joint))
            uv.extend([[(i+.5)/len(pieces),.5]]*len(points))
        palette=np.array([swatch(c) for _,_,c,_ in pieces],dtype=np.uint8)
        texture=Image.fromarray(np.tile(np.repeat(palette,32,0)[None],(16,1,1))).resize((1024,16),Image.Resampling.NEAREST)
        f=np.stack([np.concatenate(faces)]*2,axis=2)
        parts.append(('accessories',np.concatenate(pos),np.concatenate(weights),np.asarray(uv),f,texture,dict(rough=.82 if key in ("mikkel","elian","jaewon") else .51,metal=.03 if key in ("mikkel","elian","jaewon") else .15)))
