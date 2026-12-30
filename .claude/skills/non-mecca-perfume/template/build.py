# python build.py preview   -> превью.mp4 (720, лёгкое)      python build.py final   -> ФИНАЛ.mp4 (1080) и лёгкая копия для телефона
import subprocess as sp,sys,os
mode=sys.argv[1] if len(sys.argv)>1 else 'preview'; H=os.path.dirname(os.path.abspath(__file__)); py=sys.executable
sp.run([py,os.path.join(H,'music.py')],check=True)
from music import duration
from render import SRC,FPS
n=int(round(duration(SRC)*FPS)); k=max(1,min(4,(os.cpu_count() or 2)//2)); e=[n*i//k for i in range(k+1)]
crf,pre,w,out=('21','veryfast','720','превью.mp4') if mode=='preview' else ('14','medium','1080','ФИНАЛ.mp4')
print(f'{n} кадров, параллельно кусков: {k}'); J=[sp.Popen([py,os.path.join(H,'render.py'),'part',str(e[i]),str(e[i+1]),f'part{i}.mp4',crf,pre,w]) for i in range(k)]
if any([j.wait() for j in J]): sys.exit('рендер упал, смотри ошибку выше')
open('parts.txt','w').write('\n'.join(f"file 'part{i}.mp4'" for i in range(k)))
sp.run(['ffmpeg','-v','error','-y','-f','concat','-safe','0','-i','parts.txt','-i','mix.wav','-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','320k','-movflags','+faststart',out],check=True)
for i in range(k): os.remove(f'part{i}.mp4')
os.remove('parts.txt')
got=int(sp.run(['ffprobe','-v','error','-count_packets','-select_streams','v:0','-show_entries','stream=nb_read_packets','-of','csv=p=0',out],capture_output=True,text=True).stdout.split()[0].strip(','))
bad=sp.run(['ffmpeg','-v','error','-i',out,'-f','null','-'],capture_output=True,text=True).stderr.strip()
print(out,f'кадров {got} из {n}, {os.path.getsize(out)/1e6:.1f} МБ','| ОШИБКИ: '+bad if bad else '| файл целый')
if mode!='preview': sp.run(['ffmpeg','-v','error','-y','-i',out,'-vf','scale=720:-2','-c:v','libx264','-crf','21','-preset','veryfast','-c:a','aac','-b:a','192k','-movflags','+faststart','для телефона.mp4'],check=True)
