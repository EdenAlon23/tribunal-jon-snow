import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter, zoom
from scipy.fft import dctn, idctn
from PIL import Image
W,H=144,288
def sim(seed,n,sub=2):
    rng=np.random.default_rng(seed); u=np.zeros((H,W)); v=u.copy()+3.6; T=u.copy()*0; Y,X=np.mgrid[0:H,0:W].astype(float)
    k=2*np.cos(np.pi*np.arange(H)/H)[:,None]+2*np.cos(np.pi*np.arange(W)/W)[None,:]-4; k[0,0]=1
    ph=rng.random(6)*6.28; out=[]; dt=1.0/sub
    def adv(q): return map_coordinates(q,[Y-dt*v,X-dt*u],order=1,mode='nearest')
    for f in range(n+50):
        for s in range(sub):
            t=f+s/sub; y0=18
            n1=sum(np.sin(X*w+t*sp+p) for w,sp,p in zip((.19,.33,.47,.71,.27,.6),(.31,-.43,.57,.77,-.2,-.63),ph))/6
            src=np.clip(1.3-((X-W/2-3*np.sin(t*.13+ph[0]))/25)**2-((Y-y0)/11)**2,0,1)*(.8+.9*n1)
            T=np.maximum(T,np.clip(src,0,1))
            T=adv(T); T=np.clip(T-dt*(.0105+.05*(1-T)*T*(Y>50)+.004*(Y>120)),0,1)
            v+=dt*.17*T; v+=(3.6-v)*np.where(Y<26,.25,.035)*dt; u*=1-.03*dt
            w=np.gradient(v,axis=1)-np.gradient(u,axis=0); a=np.abs(w); gy,gx=np.gradient(gaussian_filter(a,1)); m=np.hypot(gx,gy)+1e-4
            u+=dt*.42*(gy/m)*w; v-=dt*.42*(gx/m)*w
            u,v=adv(u)*.995,adv(v)*.995
            div=np.gradient(u,axis=1)+np.gradient(v,axis=0); p=dctn(div,norm='ortho')/k; p[0,0]=0; p=idctn(p,norm='ortho')
            gy,gx=np.gradient(p); u-=gx; v-=gy
        if f>=50: out.append(T.copy())
    return np.array(out)
N,X=48,14
def loop(a):
    r=a[X:X+N].copy()
    for i in range(X): w=(i+1)/(X+1); w=w*w*(3-2*w); r[N-X+i]=np.maximum(a[X+N-X+i]*(1-w),a[i]*w)*.9+(a[N+i]*(1-w)+a[i]*w)*.1
    return r
a=loop(sim(3,N+X)); b=loop(sim(11,N+X)); 
d=np.clip(.85*a+.5*b,0,1.35)
c=np.array([(0,0,0,0),(.10,.30,.02,.0),(.25,.80,.14,.01),(.45,1,.36,.04),(.7,1,.62,.16),(1.0,1,.84,.42),(1.35,1,.95,.70)])
frames=[]
for q in d:
    q=gaussian_filter(q,.7)[::-1]; rgb=np.stack([np.interp(q,c[:,0],c[:,i]) for i in (1,2,3)],-1); al=np.clip(rgb.max(-1)*1.05,0,1)
    im=np.dstack([np.where(al[...,None]>0,rgb/np.maximum(al,.02)[...,None],0).clip(0,1),al]); frames.append(Image.fromarray((im*255).astype('uint8'),'RGBA'))
S=Image.new('RGBA',(W*N,H)); [S.paste(f,(i*W,0)) for i,f in enumerate(frames)]; S.save('flame.png')
