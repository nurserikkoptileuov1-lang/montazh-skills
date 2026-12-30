# Сводит фон и голос: python mix.py [voice.wav]   sound.wav + голос (48 кГц) -> mix.wav. Голоса нет - только фон.
import wave,sys,os,subprocess,numpy as np
S=48000
def rd(f):
    r=subprocess.run(['ffmpeg','-v','error','-i',f,'-f','s16le','-ac','2','-ar',str(S),'-'],capture_output=True); return np.frombuffer(r.stdout,'<i2').astype(float).reshape(-1,2)/32768
b=rd('sound.wav'); n=len(b); f=sys.argv[1] if len(sys.argv)>1 else 'voice.wav'
if os.path.exists(f):
    v=rd(f).mean(1); v=np.pad(v,(0,max(0,n-len(v))))[:n]; hop=480
    e=np.array([np.sqrt(np.mean(v[i:i+hop]**2)) for i in range(0,n,hop)]); on=np.clip((20*np.log10(e+1e-6)+42)/12,0,1); g=np.zeros_like(on); q=0
    for i in range(len(on)): t=on[i:i+8].max(); q+=(t-q)*(.35 if t>q else .035); g[i]=q      # фон уступает быстро, возвращается плавно
    bed=b*(10**(-(15.5*np.interp(np.arange(n)/hop,np.arange(len(g)),g))/20))[:,None]*.6; m=bed+v[:,None]
    def band(x): X=np.fft.rfft(x); h=np.fft.rfftfreq(len(x),1/S); X[(h<300)|(h>4000)]=0; return np.fft.irfft(X,len(x))
    k=np.repeat(on>.5,hop)[:n]; r=lambda x: 20*np.log10(np.sqrt(np.mean(x[k[:len(x)]]**2))+1e-9)
    if k.any(): print('голос громче фона на',round(r(band(v))-r(band(bed.mean(1))),1),'дБ (нужно 15 и больше)')
else: m=b*.6; print('голоса нет, свожу только фон')
w=wave.open('_m.wav','wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(S); w.writeframes((np.clip(m*.62,-1,1)*32767).astype('<i2').tobytes()); w.close()
subprocess.run(['ffmpeg','-v','error','-y','-i','_m.wav','-af','volume=4.1dB,alimiter=limit=0.80:attack=3:release=80:level=false','-ar','48000','mix.wav']); os.remove('_m.wav'); print('mix.wav готов')