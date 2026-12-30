# Ищет рывки: python jump.py out.mp4   Рывок только на взрыве, молнии или переходе - нормально.
import subprocess,sys,numpy as np
f=sys.argv[1]; fps=eval(subprocess.run(['ffprobe','-v','error','-select_streams','v','-show_entries','stream=r_frame_rate','-of','csv=p=0',f],capture_output=True,text=True).stdout.strip().strip(','))
r=subprocess.run(['ffmpeg','-v','error','-i',f,'-vf','scale=90:160','-f','rawvideo','-pix_fmt','gray','-'],capture_output=True).stdout
A=np.frombuffer(r,np.uint8).reshape(-1,160,90).astype(float); d=np.abs(np.diff(A,axis=0))[:,60:].mean((1,2)); o=[]
for i,x in enumerate(d):
    m=np.median(d[max(0,i-12):i+13])
    if x>2*m+.6: o.append(round((i+1)/fps,1))
print(len(A),'кадров; рывки на секундах:',sorted(set(o)) or 'нет')