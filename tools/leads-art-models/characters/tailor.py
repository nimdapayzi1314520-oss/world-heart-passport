from mesh import *
from PIL import ImageDraw
def tailor(key,slot,cloth,p,u,f,colors):
    v=p.copy()
    x,y,z=v.T
    # Adjust garment proportions before skinning. Project patterns in bind space.
    if slot=='lower':
        if key in ('luca','minato','mikkel'):
            v[:,0]+=np.sign(x)*.06*np.clip((8-y)/3,0,1)
            v[:,2]+=(z-.17)*.11*np.clip((8-y)/3,0,1)
        return v,u,f,cloth
    if key=='mikkel' and slot=='top':
        lower=np.clip((10.6-y)/1.55,0,1)*np.clip((2.15-np.abs(x))*2.6,0,1)
        v[:,1]-=lower*1.27;v[:,0]+=lower*x*.08;v[:,2]+=(z-.22)*lower*.08
    if slot=='liner' and key!='conor':
        if key in ('elian','mikkel'):
            inside=np.unique(f[:,:,0]);v[inside,1]-=np.clip((y[inside]-14.17)*.63,0,1)
            v[inside,0]*=.97
        cloth=Image.new('RGB',(8,8),'#'+colors[1])
    if slot=='top' and key in ('luca','conor','jaewon'):
        uv=np.stack([.5+x/11,(15.7-y)/9.4],1)
        f=f.copy(); f[:,:,1]=f[:,:,0]
        i,j=np.meshgrid(np.arange(1024),np.arange(1024))
        X=(i/1024-.5)*11;Y=15.7-j/1024*9.4
        c=np.array(list(bytes.fromhex(colors[0])))
        image=np.zeros((1024,1024,3))+c
        if key=='luca':
            for k in range(5):
                for l in range(4):
                    a=(-1)**(k+l)*(.3+(k*l%3)*.28)
                    dx=X-(-3.33+k*1.7+l%2*.54)
                    dy=Y-(9.43+l*1.69)
                    r=dx*np.cos(a)+dy*np.sin(a);s=dy*np.cos(a)-dx*np.sin(a)
                    m=(abs(r)<.016)&(abs(s)<.74)
                    for n in range(-2,3):
                        d=s-n*.24-.04*np.sin(r*4)-.69*abs(r)
                        m|=((abs(r)-.31)**2/.078+d*d/.009<1)
                    image[m]=[178,132,68]
        if key=='conor':
            image*= (1+.12*np.sin(i*.55+np.sin(j*.35))+.084*np.cos(j*1.67+i*.16)+.16*np.sin(i*.27+1.75*np.sin(j*.29)))[:,:,None]
            image*= (1-.22*(np.cos(i*.55)>.7))[:,:,None]
        if key=='jaewon':
            ax=abs(X)
            image[ax<.42]=[145,141,148];image[abs(ax-.405)<.035]=[184,150,95]
            image[(abs(Y+ax*.49-13.91)<.04)&(ax>.56)]=[214,187,115]
        cloth=Image.fromarray(np.clip(image,0,255).astype('uint8'))
        u=uv
    return v,u,f,cloth
def coiffure(key,p,v):
    x,y,z=p.T
    ex,ey,ez=v[14598:14670].mean(0)
    if key=='jaewon':
        y+=np.clip(ey+.27-y,0,.72)*np.clip((z-.44)*1.73,0,1)*.96
        if key=='jaewon':y+=.047*np.cos(x*19)*np.clip(z-.45,0,1)
    if key=='minato':y-=np.clip(ey-y,0,.75)*.57*np.clip(.88-z,0,1)
    if key in ('conor','luca','davis','elian'):
        density={'conor':1.24,'luca':1.23,'davis':1.09,'elian':1.08}[key]
        x*=density
        y+=np.clip(y-ey,0,1)*(density-1)*1.05
        z+=(z-.4)*(density-1)*.61
        spread={'conor':.077,'luca':.06,'davis':.041,'elian':.033}[key]
        y+=spread*(np.sin(14*x+3*z)+np.cos(11*z-4*y))
        x+=spread*.46*np.cos(24*y+4*x)
        z+=spread*.49*np.sin(17*x+y*9)
    if key=='mikkel':
        y-=np.clip(y-ey,0,1)*.005
    return p
def facial_detail(key,v,tex,u,f):
    # Stamp a deterministic stubble and freckles mask through the skinned head's UVs.
    if key not in ('davis','conor','noah','alonso'):return tex
    eye=v[14598:14670].mean(0)[1]
    d=ImageDraw.Draw(tex,'RGBA')
    tri=f[:,[0,1,2,0,2,3]].reshape(-1,3,2)
    a,b,c=v[tri[:,:,0]].transpose(1,0,2)
    areas=np.cross(b-a,c-a)[:,2]
    x,y,z=(a+b+c).T/3
    m=(z>.78)&(y>eye-1.14)&(y<eye-.055)&(areas>0)
    rng=np.random.default_rng(943)
    picks=rng.choice(np.where(m)[0],18000,p=areas[m]/areas[m].sum())
    q=tri[picks]
    coef=rng.dirichlet([1,1,1],len(picks))
    x,y,z=np.einsum('ijk,ij->ik',v[q[:,:,0]],coef).T
    h,k=np.einsum('ijk,ij->ik',u[q[:,:,1]],coef).T*tex.width
    dy=eye-y
    m=(abs(x)<.71)&(z>.84)&((dy>.77)|((dy>.69-.75*abs(x))&(abs(x)>.268))|((dy>.367)&(dy<.486)&(abs(x)<.26)))
    n=1500 if key=='conor' else 550
    for a,b in list(zip(h[m],k[m]))[:n]:
        d.point((a,b),fill=(59,27,15,110 if key=='conor' else 51))
    if key=='conor':
        m=(.096<dy)&(dy<.322)&(z>1.08)
        for a,b in list(zip(h[m],k[m]))[:90]:
            d.ellipse([a-.56,b-.56,a+.56,b+.56],fill=(96,37,14,81))
    return tex
