# Сводит голос из видео, музыку и звуки -> mix.wav. Настройки: project.json -> "music"
import numpy as np,os,subprocess,wave
from scipy.signal import butter,sosfilt,fftconvolve
from render import IT,A,C,SRC
SR=48000
def bp(x,lo,hi,o=2): return sosfilt(butter(o,[lo,hi],'band',fs=SR,output='sos'),x)
def lp(x,c,o=2): return sosfilt(butter(o,c,'low',fs=SR,output='sos'),x)
def hp(x,c,o=2): return sosfilt(butter(o,c,'high',fs=SR,output='sos'),x)
st=lambda g,x:np.stack([g(x[:,k]) for k in(0,1)],1)
def ld(p,ch): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',p,'-ac',str(ch),'-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout,np.float32).reshape(-1,ch).astype(float)
def duration(p): return float(subprocess.run(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=duration','-of','csv=p=0',p],capture_output=True,text=True).stdout.split()[0].strip(','))
def main():
    D=duration(SRC); N=int(D*SR); m=C.get('music',{}); style=m.get('style','lofi'); below=m.get('below_voice_db',17.5)
    rms=lambda x:20*np.log10(np.sqrt((x**2).mean())+1e-9)
    V=ld(SRC,2)[:N]; V=np.pad(V,((0,N-len(V)),(0,0)))
    if style=='none': M=np.zeros((N,2))
    elif style in('lofi','arab'): M=__import__('beat_'+style).make(D)
    else:                                   # свой трек: "style": "track.mp3"
        M=ld(style,2); M=np.tile(M,(int(np.ceil(N/len(M))),1))[:N]; t=np.arange(N)/SR; M=M*(np.minimum(1,t/.8)*np.minimum(1,(D-t)/2))[:,None]
    if style!='none':
        env=np.sqrt(np.convolve((V**2).mean(1)[::480],np.ones(31)/31,'same')); vo=np.interp(np.arange(N),np.arange(len(env))*480,np.clip(env/.06,0,1))[:,None]
        M=M-.35*st(lambda x:bp(x,500,3200,1),M); M*=10**((rms(V)-below-rms(M))/20)
        M=M-vo*.60*st(lambda x:bp(x,350,4200,1),M); M*=1-.22*vo      # когда говорят, музыка уходит из частот голоса
    rng=np.random.default_rng(1); n=int(1.4*SR); ir=np.stack([hp(lp(rng.standard_normal(n),3500),200)*np.exp(-np.arange(n)/SR*4.5) for _ in(0,1)],1); ir/=np.sqrt((ir**2).sum(0))
    S=np.zeros((N+SR*3,2))
    def fx(x,t,g,p0,p1):
        x=hp(lp(x,9000),140); L=len(x); u=np.linspace(0,1,L); x=x*np.clip(u/.04,0,1)*np.clip((1-u)/.25,0,1); i=max(0,int(t*SR)); k=min(L,len(S)-i); p=p0+(p1-p0)*u
        if k>0: S[i:i+k,0]+=(x*np.cos(p*np.pi/2))[:k]*g; S[i:i+k,1]+=(x*np.sin(p*np.pi/2))[:k]*g
    one=lambda n:(lambda a:a/np.abs(a).max())(ld(os.path.join(A,n),1)[:,0])
    W1,W2=one('whoosh_in.wav'),one('whoosh_fly.wav')
    for _,_,a,b,_ in IT: fx(W1,a-.10,.8,.55,.5); fx(W2,b+.05,1,.55,.28)
    S=S+.18*np.stack([fftconvolve(S[:,k],ir[:,k])[:len(S)] for k in(0,1)],1); S=S[:N]; S*=m.get('whoosh_peak',.07)/max(1e-9,np.abs(S).max())
    if C.get('cut'):
        F=one('flash.wav'); i=max(0,int(C['cut']*SR)-int(np.argmax(np.abs(F)>.35))); F=np.repeat(F[:,None],2,1)[:max(0,N-i)]*m.get('flash_peak',.34); S[i:i+len(F)]+=F
    X=V+M+S; pk=np.abs(X).max(); X*=min(1,.89/pk)
    w=wave.open('mix.wav','wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(X,-1,1)*32767).astype(np.int16).tobytes()); w.close()
    print('mix.wav готов: %.1f с, голос %.1f дБ, музыка %.1f дБ'%(D,rms(V),rms(M)))
    if style!='none':
        for l,h in((200,500),(500,1500),(1500,4000)):
            d=rms(bp(V[:,0],l,h))-rms(bp(M[:,0],l,h)); print(f'  {l}-{h} Гц: голос громче музыки на {d:.0f} дБ','<- МАЛО, подними below_voice_db' if d<12 else '')
if __name__=='__main__': main()
