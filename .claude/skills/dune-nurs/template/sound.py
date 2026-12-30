# Звук Дюны целиком синтезом (numpy), без чужих файлов. Сначала: node render.mjs info
import numpy as np, wave
SR=48000; D=59.72;
import json,re as _re
_tab=np.array(json.loads(_re.search(r'\{.*\}',open('info.json',encoding='utf-8-sig').read()).group(0))['tab']); _F=np.arange(len(_tab))/100
TT=lambda F: np.interp(F,_F,_tab); FF=lambda T: np.interp(T,_tab,_F)
rt=np.arange(int(SR*59.72))/SR
n=int(SR*D); t=TT(np.arange(n)/SR); o=np.zeros((2,n))
def band(L,lo,hi,s):
    m=int(L*SR); r=np.random.default_rng(s); X=np.fft.rfft(r.standard_normal(m)); f=np.fft.rfftfreq(m,1/SR)
    X*=np.exp(-np.maximum(0,(lo-f)/(lo*.3+1))**2-np.maximum(0,(f-hi)/(hi*.3+1))**2)/np.sqrt(np.maximum(f,20)); y=np.fft.irfft(X,m); return y/np.abs(y).max()
def env(*p): return np.interp(t,*zip(*p))
def hit(at,y,g,pan=0.):
    i=max(0,int(FF(at)*SR)); m=min(len(y),n-i)
    if m>0: o[0,i:i+m]+=y[:m]*g*(1-max(0,pan)); o[1,i:i+m]+=y[:m]*g*(1+min(0,pan))
X=lambda l: np.arange(int(l*SR))/SR
def boom(f=48,l=2.2,k=2.4): x=X(l); return np.sin(2*np.pi*(f*x*.62+f*.10*(1-np.exp(-x*9))))*np.exp(-x*k)+band(l,60,500,int(f*7))*np.exp(-x*9)*.6
def whoosh(l,lo,hi,s,pk=.6): x=X(l)/l; return band(l,lo,hi,s)*np.where(x<pk,(x/pk)**2.2,((1-x)/(1-pk))**1.6)
def tick(f,s,l=.05): x=X(l); r=np.random.default_rng(s); return (np.sin(2*np.pi*f*x)*.6+r.standard_normal(len(x))*.4)*np.exp(-x*130)
def creak(l,s):
    r=np.random.default_rng(s); x=X(l); y=np.zeros_like(x); p=0
    while p<l-.02: k=int(p*SR); m=min(900,len(x)-k); y[k:k+m]+=np.sin(2*np.pi*(330+170*p/l)*x[:m])*np.exp(-x[:m]*240)*r.uniform(.4,1); p+=r.uniform(.010,.030)
    return y*np.sin(np.pi*x/l)
def roar(l,f0=58,s=1):
    x=X(l); f=f0-18*x/l+4*np.sin(2*np.pi*4.3*x)+2*np.sin(2*np.pi*11*x); ph=2*np.pi*np.cumsum(f)/SR; y=sum(np.sin(ph*k+k*k*.3)*(np.exp(-((k*f0-300)/260)**2)+.5*np.exp(-((k*f0-820)/240)**2)) for k in range(1,22)); y=y/np.abs(y).max()*(.6+.4*np.sin(2*np.pi*21*x)); y=y*.75+band(l,150,1400,s)*.5*np.abs(np.sin(2*np.pi*10.5*x)); return y*np.minimum(1,x/.25)*np.minimum(1,(l-x)/.9)
def pluck(f,l=.7): x=X(l); return sum(np.sin(2*np.pi*f*k*x*(1+.0004*k*k))*np.exp(-x*(5+k*2.2))/k for k in range(1,9))
def bow(f,l,s=0): x=X(l); f=f*(1 if f<150 else .5); return (np.sin(2*np.pi*f*x)+.35*np.sin(2*np.pi*f*2.003*x)+.10*np.sin(2*np.pi*f*3*x))*np.sin(np.pi*x/l)**1.3*.55
def mar(f,l=.5): x=X(l); return np.sin(2*np.pi*f*x)*np.exp(-x*9)+.35*np.sin(2*np.pi*f*3.93*x)*np.exp(-x*22)
def pop(f): x=X(.16); return np.sin(2*np.pi*(f*x+f*1.1*x*x*3))*np.exp(-x*24)
P=lambda i: 7+(i-1)*3
EXP=[(float(TT(f)),p) for f,p in [(.75,1.0),(1.5,.95),(2.35,1.25),(3.15,1.0),(3.95,1.1),(31.41,1.3),(32.51,0.9),(33.61,1.0),(34.81,1.1),(36.11,1.1)]]
BT=[float(TT(f)) for f in (2.75,36.10,36.63,38.30)]; PW=[0, 13.31, 15.08, 16.31, 18.33, 20.19, 22.07, 23.88, 28.45, 30.33, 35.06]
def lp(y,fc):
    Y=np.fft.rfft(y); f=np.fft.rfftfreq(len(y),1/SR); return np.fft.irfft(Y/(1+(f/fc)**4)**.5,len(y))
rng=np.random.default_rng(77)
def expl(p,s):
    L=5.5; x=X(L); r=np.random.default_rng(s); w=r.standard_normal(len(x)); nb=lambda lo,hi,q: band(L,lo,hi,s+q)
    snap=w*np.exp(-x*85)*1.6                                             # резкий щелчок фронта
    crunch=np.tanh(4.0*nb(260,2600,1)*np.exp(-x*6.5)*(1+2*np.exp(-x*30)))   # "треск": слышен на телефоне
    roar_=np.tanh(3.4*nb(150,1100,2)*np.exp(-x*1.9)*(.55+.45*np.interp(x,np.linspace(0,L,120),r.uniform(0,1,120))))
    f=34+90*np.exp(-x*9); sub=np.tanh(3.0*np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-x*2.6))
    dry=.75*snap+1.05*crunch+.95*roar_+.70*sub; y=dry.copy()
    for d,g,fc in [(.13,.38,2600),(.31,.30,1700),(.62,.24,1100),(1.05,.17,800),(1.6,.11,600)]:
        k=int(d*SR); y[k:]+=lp(dry,fc)[:-k]*g
    deb=np.zeros_like(x)
    for _ in range(int(130*p)):
        a=int((.35+2.6*r.uniform()**1.3)*SR); m=int(r.uniform(.008,.05)*SR)
        if a+m<len(x): deb[a:a+m]+=r.standard_normal(m)*np.hanning(m)*r.uniform(.1,1)
    y+=lp(deb,4200)*.42; return y/np.abs(y).max()*np.minimum(1,(L-x)/.8)
def thunder(s): l=4.0; x=X(l); r=np.random.default_rng(s); j=np.interp(x,np.linspace(0,l,26),r.uniform(.15,1,26)); return band(l,32,700,s)*np.exp(-x*1.1)*j+band(l,900,7000,s+1)*np.exp(-x*16)*.5
def shout(f0,l,s):
    x=X(l); r=np.random.default_rng(s); f=f0*(1.12-.30*x/l+.02*np.sin(2*np.pi*6*x)); ph=2*np.pi*np.cumsum(f)/SR; y=np.zeros_like(x)
    for k in range(1,18): fk=k*f0; y+=np.sin(ph*k)*(np.exp(-((fk-760)/190)**2)+.7*np.exp(-((fk-1250)/220)**2)+.25*np.exp(-((fk-2700)/400)**2))
    y=y/(np.abs(y).max()+1e-9)+band(l,900,4000,s)*.12; return y*np.minimum(1,x/.05)*np.minimum(1,(l-x)/.22)
W=np.stack([band(D,220,1300,13),band(D,220,1300,14)]); H=np.stack([band(D,1500,8000,15),band(D,1500,8000,16)]); gust=.5+.5*np.sin(2*np.pi*.14*rt+1)**2; sw=.55+.45*np.sin(2*np.pi*.6*rt)
near=env((0,.8),(2.98,.8),(3,0),(P(5),0),(P(5)+1,.45),(P(6)+1,.6),(P(9),.75),(39.5,.95),(41.2,.40),(42.4,.12),(44.6,.14),(46.4,.80),(49,.7),(55,.5),(60,.28),(67,0))
o+=(np.sin(2*np.pi*(37*rt+1.2*np.sin(2*np.pi*.6*rt)))*sw*.24+band(D,60,420,12)*sw*.55)*near+H*near*.10
o+=W*gust*env((0,.28),(2.98,.28),(3,0),(P(2),0),(P(2)+1,.08),(P(7),.16),(P(10),.26),(P(10)+1.5,.62),(40,.52),(43,.26),(47,.26),(55,.34),(60,.22),(67,0))
# песок течёт
o+=H*env((0,0),(40.1,0),(40.6,.22),(42,.13),(44.8,.10),(46,.30),(47.6,.24),(50,.05),(51,0),(67,0))
# корабль: огромный низкий гул, скрип тросов
dr=(np.sin(2*np.pi*31*rt)+.8*np.sin(2*np.pi*46.6*rt+np.sin(2*np.pi*.23*rt))+.5*np.sin(2*np.pi*62.3*rt))*(.7+.3*np.sin(2*np.pi*.37*rt))+band(D,70,260,71)*.8
o+=dr*env((0,.13),(2.9,.13),(3,0),(24,0),(25.6,.22),(30,.20),(36,.10),(44,.04),(50,0),(67,0))
def groan(l,f0,s): x=X(l); f=f0*(1+.10*np.sin(2*np.pi*.7*x+s)); ph=2*np.pi*np.cumsum(f)/SR; return sum(np.sin(ph*k*(1+.013*k))*np.exp(-k*.45) for k in range(1,9))*np.sin(np.pi*x/l)**1.4*(.7+.3*band(l,2,14,s))
for a,f,s in [(25.3,92,1),(27.0,71,2),(29.0,104,3)]: hit(a,groan(2.0,f,s),.10,.2)
hit(26.0,roar(2.8,40,19),.26,.2)

for k,a in enumerate(BT): hit(float(TT(FF(a)+.18)),thunder(300+k*3),.40 if a<39 else .20,(-.4,.4)[k%2])
hit(-.9,boom(40,3,1.6),.6)
hit(2.9,tick(300,1,.3),.4); hit(2.96,pop(500),.35)
q=60/120
for b in range(int((FF(22.)-FF(3.1))/q)):
    a=float(TT(FF(3.1)+b*q)); g=.20*np.clip(1-(a-8)/13,0,1)
    if g>.01: f=[261.6,329.6,392,329.6,293.7,349.2,440,349.2][b%8]; hit(a,mar(f),g,-.2); hit(a+q/2,mar(f*1.5),g*.5,.3)


for i in range(1,11):
    f_=PW[i]; hit(float(TT(f_-.42)),whoosh(.8,250+40*i,2500,60+i,.55),(0 if i==1 else .24),(-.35,.35)[i%2]); hit(float(TT(f_+.03)),boom(70-2.6*i,1.0+.1*i,4.6-.2*i),.25+.03*i)
    if i<7: hit(float(TT(f_+.03)),pop(330+22*i),.12)
hit(7.1,band(1.7,50,300,81)*np.sin(np.pi*X(1.7)/1.7),.55); hit(10.1,whoosh(1.6,900,7000,82,.4),.28)
for i,a in enumerate([16.3,17.6,18.8,21.4]): hit(a,creak(.9,40+i),.16,(-.5,.5)[i%2]); hit(a-.05,whoosh(.7,200,2200,50+i),.2)
hit(19.7,roar(2.6,48,18),.52)
r=np.random.default_rng(5)
for i in range(120): hit(22.2+1.5*r.uniform(),tick(r.uniform(600,2200),100+i,.06),.05*r.uniform(.4,1),r.uniform(-.8,.8))
for b in range(0):
    a=28.3+b*.5; g=np.clip((a-28)/1.5,.2,1); hit(a,band(.22,90,900,500+b)*np.exp(-X(.22)*22),.30*g,.2); hit(a,boom(62,.4,9),.20*g)
# паника: далёкие крики и топот
for i in range(26): a=28.5+.9*rng.uniform(); hit(a,lp(shout(rng.uniform(120,210),rng.uniform(.6,1.1),500+i),3200),.055*rng.uniform(.5,1.2),rng.uniform(-.7,.7))
for i in range(34): a=31.3+7.4*rng.uniform(); hit(a,lp(shout(rng.uniform(150,320),rng.uniform(.4,1.0),700+i),3000),.050*rng.uniform(.5,1.2),rng.uniform(-.8,.8))
for i in range(150): a=28.4+9.5*rng.uniform(); hit(a,lp(rng.standard_normal(int(.07*SR))*np.hanning(int(.07*SR)),1500),.075*rng.uniform(.3,1),rng.uniform(-.7,.7))
for i in range(22): a=32.4+6.3*rng.uniform(); hit(a,boom(95,.22,16)+0,.17*rng.uniform(.5,1),rng.uniform(-.6,.6)); hit(a+.03,lp(rng.standard_normal(int(.2*SR))*np.exp(-X(.2)*18),1800),.12,rng.uniform(-.6,.6))
q=60/132
for b in range(int((FF(40.0)-FF(P(4)))/q)):
    a=float(TT(FF(P(4))+b*q)); g=np.clip((a-P(4))/10,.15,1); hit(a,boom(55,.5,8),(.28 if b%4==0 else .13)*g); hit(a+q*.5,boom(78,.2,18),.07*g); hit(a+q*.75,boom(78,.2,18),.10*g)
    if a>P(6):
        f=[73.4,73.4,87.3,73.4,98,87.3,73.4,65.4][b%8]*2
        for k,u in((0,.085),(.5,.042),(.75,.06)): hit(a+q*k,pluck(f),u*g,-.2); hit(a+q*k,pluck(f*1.5),u*.6*g,.2)
# нырок: один глухой удар, дальше только песок
x=X(2.6); hit(40.18,np.tanh(2.2*np.sin(2*np.pi*(30*x+16*(1-np.exp(-x*8))/8))*np.exp(-x*2.6))+lp(np.random.default_rng(3).standard_normal(len(x))*np.exp(-x*16),420)*2.0,.85)
hit(40.0,whoosh(3.0,40,700,19,.35),.5)
# плавный выход
x=X(5); hit(44.8,band(5,38,420,91)*np.sin(np.pi*x/5)**1.6,.85); hit(46.0,roar(3.2,40,21)*np.minimum(1,X(3.2)/1.4),.12)
# парашют-крыло: трепет ткани, пролёт слева, посадка, шорох купола
x=X(7.9); fl=band(7.9,70,900,44)*(.45+.55*np.abs(np.sin(2*np.pi*(9*x+.6*np.sin(5*x)))))**2; g=np.interp(x,[0,1.0,1.9,3.4,7.0,7.9],[0,1,.75,.55,.45,0]); pn=np.interp(x,[0,2.2,4],[-.8,-.1,0]); i0=int(FF(46.6)*SR); m=len(x); o[0,i0:i0+m]+=fl*g*.34*(1-np.maximum(0,pn)); o[1,i0:i0+m]+=fl*g*.34*(1+np.minimum(0,pn))
hit(47.0,whoosh(2.2,300,3800,33,.5),.42,-.45)
hit(55.82,boom(60,.9,6),.62); hit(55.84,band(.35,200,2600,35)*np.exp(-X(.35)*12),.30)
x=X(3.6); rr=np.random.default_rng(8); cr=np.interp(x,np.linspace(0,3.6,70),rr.uniform(0,1,70)**2); hit(56.0,band(3.6,400,6500,34)*cr*np.interp(x,[0,.3,1.6,2.6,3.6],[.3,1,.8,.5,0]),.36,-.15); hit(56.2,band(1.6,60,500,36)*np.sin(np.pi*X(1.6)/1.6),.22); hit(58.0,band(1.8,1500,7000,37)*np.exp(-X(1.8)*1.6),.16,.3)
for a,f,l in [(25.0,110,3.4),(28.2,130.8,3.0),(31.2,146.8,2.4),(48.0,174.6,2.6),(50.4,196,2.6),(52.8,220,3.0),(55.8,146.8,2.6),(58.2,174.6,2.4),(60.4,196,2.4),(62.6,220,4.3)]:
    l=float(np.clip((FF(a+l)-FF(a)),l,9)); hit(a,bow(f,l,int(a)),.14,-.15); hit(a,bow(f*1.5,l,int(a)+1),.065,.25); hit(a,bow(f/2,l,int(a)+2),.12)
for a in [55.85,58.6,60.6,62.7]: hit(a,boom(42,2.4,1.8),.42)
o/=np.abs(o).max(); duck=np.ones(n)
for a,p in EXP:
    u=rt-FF(a); duck=np.minimum(duck,np.where(u<-.03,1,np.where(u<.02,.30,1-.70*np.exp(-np.maximum(0,u-.35)*1.9))))
o*=duck*.62*env((-1.2,.6),(2.8,.6),(3,1),(30.6,1),(31.1,.55),(39.3,.55),(40.1,1),(67,1)); bg=o.copy()
for q_,(a,p) in enumerate(EXP): hit(a+.02,expl(p,900+q_*9),(1.35 if a>5 else 1.10)*p**.5,(-.18,.2)[q_%2])
def cannon(s):
    l=.34; x=X(l); r=np.random.default_rng(s); w=r.standard_normal(len(x)); return np.tanh(2.6*(lp(w*np.exp(-x*70),3600)*1.3+band(l,240,1500,s+1)*np.exp(-x*26)*1.1+np.sin(2*np.pi*(120*x-90*x*x))*np.exp(-x*20)*.8))+lp(w*np.exp(-x*9),900)*.16
BUR=[(0,.15,.6),(1,.85,1.3),(0,1.65,2.1),(1,2.5,2.95),(0,3.3,3.8),(2,30.56,31.06),(3,31.76,32.26),(2,32.81,33.31),(3,33.91,34.41),(2,35.21,35.71)]
q_=0
for c,a,b in BUR:
    for ff in np.arange(a,b,1/15): hit(float(TT(ff)),cannon(3000+q_%7),(.30 if a<9 else .17)*rng.uniform(.8,1.1),(.35,-.35)[c%2]); q_+=1
for k_,(a,p) in enumerate(EXP):
    tf=.42 if a<5 else .62; x=X(tf); r=np.random.default_rng(4000+k_); y=band(tf,350,3600,4000+k_)*(x/tf)**1.6+lp(r.standard_normal(len(x))*np.exp(-x*22),2600)*1.1; hit(float(TT(FF(a)-tf)),y,.34 if a<5 else .24,(.3,-.3)[k_%2])
def rotor(l,s,f=13.5):
    x=X(l); bl=np.abs(np.sin(np.pi*f*x))**7; return band(l,55,420,s)*(.25+1.5*bl)+band(l,420,2400,s+1)*(.10+.75*bl)+.25*band(l,1800,5200,s+2)*(.5+.5*bl)
x=X(5.5); y=rotor(5.5,51); g=.35+1.0*np.exp(-((x-.35)/.9)**2)+.25*np.exp(-((x-3.2)/2.2)**2); hit(-.9,y*g*np.minimum(1,(5.5-x)/.9),.55,.1)
x=X(12); hit(float(TT(27.43)),rotor(12,61,12.6)*np.interp(x,[0,2.4,8.6,12],[0,.75,.65,0]),.20,.2)
def shimmer(l,s,up=True):
    x=X(l); r=np.random.default_rng(s); y=np.zeros_like(x)
    for k in range(26): f=r.uniform(900,5200); c=l*(k/26 if up else 1-k/26); y+=np.sin(2*np.pi*f*x+r.uniform(0,6))*np.exp(-((x-c)/.09)**2)*r.uniform(.3,1)
    return (y/np.abs(y).max()*.55+band(l,1400,7000,s+1)*np.sin(np.pi*x/l)**2*.6)*np.minimum(1,(l-x)/.1)
hit(2.25,shimmer(1.1,71),.30); hit(2.25,band(.95,120,900,72)*(X(.95)/.95)**2,.42); hit(3.0,boom(60,.9,5),.34)
for i in range(1,11): hit(float(TT(PW[i])),shimmer(.62,80+i,i%2==0),.17,(-.3,.3)[i%2])
o[:, :]=np.tanh(o*1.15); o/=np.abs(o).max()/.95; o*=np.clip((59.67-rt)/.8,0,1)
w=wave.open('sound.wav','wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((o.T*32767).astype('<i2').tobytes()); w.close(); print('ok')