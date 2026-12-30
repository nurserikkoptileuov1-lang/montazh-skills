# арабский type beat: уд, най, дарбука, 808, хэты; лад хиджаз, 140 BPM в полутемпе. Без вокала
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
    def oud(m,d,v=1):   # струна по Карплусу-Стронгу, двойной хор струн + корпус
        out=0
        for det,w in((1,1),(1.0025,.7)):
            p=SR/(f(m)*det); n=int(p-.5); fr=p-.5-n; L=int((d+.4)*SR); x=np.zeros(L); b=lp(rng.uniform(-1,1,n),2600+2600*v,1); b=b-np.roll(b,int(n*.14))*.8; x[:n]=b
            g=.9965 if m<62 else .994; a=np.zeros(n+3); a[0]=1; a[n]=-g*.5*(1-fr); a[n+1]=-g*.5; a[n+2]=-g*.5*fr
            out=out+w*lfilter([1],a,x)
        t=np.arange(len(out))/SR; out=out+.7*bp(out,140,330)+.35*bp(out,700,1300); out=out/np.abs(out).max(); return out*np.exp(-np.maximum(0,t-d)*14)*v
    def nay(ms,ds):   # най: плавные переходы между нотами, вибрато, дыхание
        L=int(sum(ds)*SR); c=np.concatenate([np.full(int(d*SR),float(m)) for m,d in zip(ms,ds)]); c=np.pad(c,(0,L-len(c)),'edge') if len(c)<L else c[:L]
        c=lfilter([1-np.exp(-1/(SR*.035))],[1,-np.exp(-1/(SR*.035))],c-c[0])+c[0]; t=np.arange(L)/SR
        ph=2*np.pi*np.cumsum(f(c+.16*np.sin(2*np.pi*5.1*t)*np.clip(t/.8,0,1)))/SR
        x=np.sin(ph)+.32*np.sin(2*ph)+.14*np.sin(3*ph)+.05*np.sin(4*ph); br=bp(rng.standard_normal(L),1500,5200)*.16
        return (x*.6+br)*np.clip(t/.13,0,1)*np.clip((L/SR-t)/.3,0,1)
    def b808(m,d,m2=None):
        t=np.arange(int(d*SR))/SR; c=f(m)*(1+2.2*np.exp(-t*42))
        if m2: c=c*2**(((m2-m)/12)*np.clip((t-d*.6)/.12,0,1))
        return np.tanh(2.1*np.sin(2*np.pi*np.cumsum(c)/SR)*np.exp(-t*1.7))*np.minimum(1,(d-t)/.05)
    def kick():
        t=np.arange(int(.22*SR))/SR; return np.sin(2*np.pi*(52*t+3.6*(1-np.exp(-t*38))))*np.exp(-t*20)+.12*hp(rng.standard_normal(len(t)),2500)*np.exp(-t*260)
    def clap():
        t=np.arange(int(.32*SR))/SR; x=bp(rng.standard_normal(len(t)),900,6500); e=sum(np.where(t>=o,np.exp(-(t-o)*210),0) for o in(0,.011,.022))+.55*np.where(t>.028,np.exp(-(t-.028)*21),0); return x*e
    def hat(o=False):
        t=np.arange(int((.24 if o else .06)*SR))/SR; return hp(rng.standard_normal(len(t)),7800,4)*np.exp(-t*(17 if o else 85))
    def dum():
        t=np.arange(int(.34*SR))/SR; return np.sin(2*np.pi*(94*t+.9*(1-np.exp(-t*45))))*np.exp(-t*13)+.18*bp(rng.standard_normal(len(t)),300,1500)*np.exp(-t*90)
    def tek():
        t=np.arange(int(.12*SR))/SR; return (.55*np.sin(2*np.pi*415*t)+.4*np.sin(2*np.pi*780*t))*np.exp(-t*60)+.8*bp(rng.standard_normal(len(t)),1800,6000)*np.exp(-t*75)
    Q=60/140; S16=Q/4; BAR=4*Q         # 140 BPM, полутемп
    # D хиджаз: D Eb F# G A Bb C. (шаг 16-х, нота, длина в 16-х)
    A=[[(0,62,3),(3,63,1),(4,66,3),(7,67,1),(8,66,2),(10,63,2),(12,62,4)],
       [(0,69,3),(3,70,1),(4,69,2),(6,67,2),(8,66,3),(11,67,1),(12,66,4)],
       [(0,67,3),(3,69,1),(4,70,3),(7,69,1),(8,67,2),(10,66,2),(12,63,4)],
       [(0,66,2),(2,63,2),(4,62,4),(10,57,2),(12,60,2),(14,63,2)]]
    ROOT=[38,38,43,39]; b=0
    K,C,DU,TE=kick(),clap(),dum(),tek()
    while b*BAR<D:
        T=b*BAR; r=ROOT[b%4]; full=b>=2 and not(b%16 in(15,))
        for s,m,l in A[b%4]:
            add('mel',oud(m,l*S16*1.6,.75+.25*(s%8==0)),T+s*S16+rng.uniform(-.004,.004),.30,.42)
            if s%8==0: add('mel',oud(r+12,Q*2,.6),T+s*S16,.20,.55)
        if b%8 in(4,) : add('mel',nay([74,75,74,72,70,69],[Q*3,Q,Q*2,Q,Q,Q*4]),T,.085,.66)
        if b%16 in(12,): add('mel',nay([69,70,69,67,66],[Q*2,Q,Q,Q*2,Q*5]),T,.085,.62)
        if full:
            add('drm',K,T,.55); add('drm',K,T+10*S16 if b%2 else T+7*S16,.42); add('sub',b808(r-2+2,Q*2.4),T,.46)
            add('sub',b808(r,Q*1.4,r+(5 if b%4==3 else 0)),T+10*S16,.36); add('drm',C,T+8*S16,.30,.5)
            for s in range(0,16,2): add('drm',hat(),T+s*S16,.085 if s%4==0 else .055,.58)
            if b%2: [add('drm',hat(),T+12*S16+j*S16*2/3,.045+.012*j,.6) for j in range(6)]
            if b%4==1: add('drm',hat(True),T+14*S16,.05,.6)
        if b>=1:
            for s,g in((0,.24),(6,.13),(8,.20)): add('drm',DU,T+s*S16,g,.4)
            for s,g in((3,.10),(4,.07),(7,.09),(10,.11),(12,.10),(14,.06),(15,.05)): add('drm',TE,T+s*S16,g,.36)
        b+=1
    n=int(1.9*SR); ir=np.stack([hp(lp(rng.standard_normal(n),6500),220)*np.exp(-np.arange(n)/SR*3.3) for _ in(0,1)],1); ir/=np.sqrt((ir**2).sum(0))
    rv=lambda x:np.stack([fftconvolve(x[:,k],ir[:,k])[:len(x)] for k in(0,1)],1)
    mel=BUS['mel']; dl=int(3*S16*SR); ec=np.zeros_like(mel); ec[dl:,0]=mel[:-dl,1]*.28; ec[2*dl:,1]=mel[:-2*dl,0]*.16; mel=mel+ec
    mel=np.stack([hp(mel[:,k],110) for k in(0,1)],1); mel=mel+.6*np.stack([bp(mel[:,k],900,4500) for k in(0,1)],1)
    M=2.1*(mel+.42*rv(mel))+1.05*(BUS['drm']+.10*rv(BUS['drm']))+.42*BUS['sub']; M=M[:N]
    M=np.stack([hp(M[:,k],32) for k in(0,1)],1); M=np.tanh(M/np.abs(M).max()*1.5)
    tt=np.arange(N)/SR; M*=(np.minimum(1,tt/.4)*np.minimum(1,(D-tt)/2.0))[:,None]
    return M
