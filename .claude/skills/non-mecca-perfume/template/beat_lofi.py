# монотонный lo-fi: электропиано, четыре аккорда по кругу, ленивый бит, пластинка; 76 BPM
import numpy as np
from scipy.signal import butter,sosfilt,lfilter,fftconvolve
SR=48000
def make(D):
    N=int(D*SR); rng=np.random.default_rng(7)
    f=lambda m:440*2**((m-69)/12)
    def bp(x,lo,hi,o=2): return sosfilt(butter(o,[lo,hi],'band',fs=SR,output='sos'),x)
    def lp(x,c,o=2): return sosfilt(butter(o,c,'low',fs=SR,output='sos'),x)
    def hp(x,c,o=2): return sosfilt(butter(o,c,'high',fs=SR,output='sos'),x)
    BUS={k:np.zeros((N+SR*6,2)) for k in('mel','drm','sub')}
    def add(b,x,t,g,pan=.5):
        i=int(t*SR); M=BUS[b]
        if i<0 or i>=N: return
        n=min(len(x),len(M)-i); M[i:i+n,0]+=x[:n]*g*np.cos(pan*np.pi/2)*1.41; M[i:i+n,1]+=x[:n]*g*np.sin(pan*np.pi/2)*1.41
    Q=60/76; BAR=4*Q; SW=.58            # 76 BPM, ленивый свинг
    def rh(m,d,v=1):                    # тёплое электропиано
        t=np.arange(int(d*SR))/SR; w=2*np.pi*f(m)*t; e=np.exp(-t*.75)*np.minimum(1,t/.008)*np.minimum(1,(d-t)/.18)
        return (np.sin(w+.55*np.exp(-t*2.6)*np.sin(w))+.10*np.exp(-t*12)*np.sin(9*w))*e*v
    def lkick():
        t=np.arange(int(.3*SR))/SR; return np.sin(2*np.pi*(50*t+2.0*(1-np.exp(-t*32))))*np.exp(-t*13)
    def lsnare():
        t=np.arange(int(.26*SR))/SR; return .5*np.sin(2*np.pi*185*t)*np.exp(-t*26)+.6*bp(rng.standard_normal(len(t)),900,5200)*np.exp(-t*21)
    def lhat():
        t=np.arange(int(.05*SR))/SR; return bp(rng.standard_normal(len(t)),6500,11000)*np.exp(-t*80)
    CH=[(41,[57,60,64,67]),(40,[55,59,62,67]),(38,[57,60,64,65]),(43,[57,59,62,65])]   # Fmaj9 Em7 Dm9 G9, по кругу
    LK,LS,LH=lkick(),lsnare(),lhat(); b=0
    while b*BAR<D:
        T=b*BAR; r,c=CH[b%4]
        for j,m in enumerate(c):
            add('mel',rh(m,Q*2.3,1),T+j*.016,.22,.34+.1*j); add('mel',rh(m,Q*1.5,.65),T+Q*(2+SW)+j*.014,.20,.34+.1*j)
        t=np.arange(int(Q*2.2*SR))/SR
        for tt0,g in((0,1),(Q*2.5,.7)): add('sub',np.sin(2*np.pi*f(r)*t+.35*np.sin(2*np.pi*f(r)*t))*np.exp(-t*.9)*np.minimum(1,t/.015)*np.minimum(1,(t[-1]-t)/.08),T+tt0,.30*g)
        if b>=1:
            for q,g in((0,.5),(2+SW,.42)): add('drm',LK,T+Q*q,g)
            for q in(1,3): add('drm',LS,T+Q*q+.012,.17)
            for q in range(4): add('drm',LH,T+Q*q,.05,.6); add('drm',LH,T+Q*(q+SW),.032,.6)
        b+=1
    n=int(1.4*SR); ir=np.stack([hp(lp(rng.standard_normal(n),3500),200)*np.exp(-np.arange(n)/SR*4.5) for _ in(0,1)],1); ir/=np.sqrt((ir**2).sum(0))
    rv=lambda x:np.stack([fftconvolve(x[:,k],ir[:,k])[:len(x)] for k in(0,1)],1)
    st=lambda g,x:np.stack([g(x[:,k]) for k in(0,1)],1)
    mel=BUS['mel']; tt=np.arange(len(mel))/SR
    wow=.0011*np.sin(2*np.pi*.55*tt)+.00016*np.sin(2*np.pi*6.1*tt)+.002      # плёнка чуть плывёт
    mel=st(lambda x:np.interp(tt-wow,tt,x),mel); mel=np.tanh((mel+.3*rv(mel))*1.2)
    dr=BUS['drm']; M=st(lambda x:lp(x,4200,1),mel+.5*st(lambda x:bp(x,700,3000,1),mel))+2.3*st(lambda x:lp(x,8500),dr)+.25*rv(dr)+BUS['sub']*.7
    cr=np.zeros(len(M)); pos=rng.integers(0,len(M),int(D*7)); cr[pos]=rng.uniform(-1,1,len(pos))*rng.random(len(pos))**2; cr=bp(cr,1800,8000)*.5+bp(rng.standard_normal(len(M)),2500,9000)*.0035
    M=(M+cr[:,None]*1.5)[:N]; M=st(lambda x:hp(x,38),M); tt=np.arange(N)/SR
    M*=(np.minimum(1,tt/.8)*np.minimum(1,(D-tt)/2.2))[:,None]
    return M
