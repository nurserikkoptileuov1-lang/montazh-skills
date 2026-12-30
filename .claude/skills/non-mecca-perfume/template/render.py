# NON MECCA PERFUME: рисует рейтинг, флаконы, названия, перелёты, вспышку и титры финала. Настройки в project.json, код менять не нужно.
# Пробные кадры: python render.py still проба.jpg 3 6.8 14
import cv2,numpy as np,os,sys,subprocess,json,glob
from PIL import Image,ImageDraw,ImageFont
A=os.path.join(os.path.dirname(os.path.abspath(__file__)),'a'); C=json.load(open('project.json',encoding='utf-8')); SRC=C['video']
NAMEF=C.get('font_name') or os.path.join(A,'name.ttf')
def thin():      # тонкий шрифт: Helvetica Neue Thin, если стоит в системе, иначе Inter Thin из папки a
    for d in (os.path.expandvars('%LOCALAPPDATA%/Microsoft/Windows/Fonts'),'C:/Windows/Fonts',os.path.expanduser('~/Library/Fonts'),'/Library/Fonts'):
        g=glob.glob(os.path.join(d,'HelveticaNeue*-Th.otf'))
        if g: return g[0]
    return os.path.join(A,'list.ttf')
LISTF=C.get('font_list') or thin()
COL=tuple(C.get('text_color',[38,30,24]))
W,H,FPS=1080,1920,30
IT=[(i['photo'],i['lines'],i['in'],i['fly'],i['place']) for i in C['items']]
IN,FLY=.60,C.get('fly_seconds',1.20)
_b,_l=C.get('bottle',{}),C.get('list',{})
CX,BT,BH=_b.get('x',540),_b.get('top',1105),_b.get('height',305)          # флакон перед спикером: центр, верх, высота
LX,LY,ROW,IH=_l.get('x',72),_l.get('y',204),_l.get('row',97),_l.get('icon',85)   # рейтинг: левый край, верх, шаг строк, высота флакона
COUNT=C.get('count',10)
def cutout(n): return os.path.join('photos','cut',n+'.png')
def pm(p):
    a=cv2.imdecode(np.fromfile(p,np.uint8),cv2.IMREAD_UNCHANGED).astype(np.float32)/255; a[...,:3]*=a[...,3:]; return a
def text(lines,font,size,track=0,lead=1.0,fill=(255,255,255),pad=60,align='c'):
    f=ImageFont.truetype(font,size); wd=[sum(f.getlength(c)+track for c in l)-track for l in lines]
    asc=f.getbbox('H'); ch=asc[3]-asc[1]; st=int(ch*lead); w=int(max(wd))+pad*2; h=ch+st*(len(lines)-1)+pad*2
    im=Image.new('RGBA',(w,h),fill+(0,)); d=ImageDraw.Draw(im)
    for i,l in enumerate(lines):
        x=(w-wd[i])/2 if align=='c' else pad
        for c in l: d.text((x,pad+i*st-asc[1]),c,font=f,fill=fill+(255,)); x+=f.getlength(c)+track
    a=np.array(im).astype(np.float32)[...,[2,1,0,3]]/255; a[...,:3]*=a[...,3:]; return a,ch
def lockup(lines,cap=126,wmax=400,one=74,gap=11,pad=60):   # две строки почти одной ширины, вплотную
    f=ImageFont.truetype(NAMEF,200); bb=[f.getbbox(l) for l in lines]; w=[b[2]-b[0] for b in bb]; h=[b[3]-b[1] for b in bb]
    if len(lines)==1: k=[min(one/h[0],wmax/w[0])]
    else:
        T=min(wmax,cap/sum(hh/ww for hh,ww in zip(h,w))); k=[T/x for x in w]; m=min(k)*1.42; k=[min(x,m) for x in k]
    im=[]
    for l,kk in zip(lines,k):
        f=ImageFont.truetype(NAMEF,max(8,round(200*kk*4))); b=f.getbbox(l); i=Image.new('L',(b[2]-b[0],b[3]-b[1])); ImageDraw.Draw(i).text((-b[0],-b[1]),l,font=f,fill=255)
        a=np.array(i).astype(np.float32)/255; im.append(cv2.resize(a,(a.shape[1]//4,a.shape[0]//4),interpolation=cv2.INTER_AREA))
    W_=max(a.shape[1] for a in im)+2*pad; H_=sum(a.shape[0] for a in im)+gap*(len(im)-1)+2*pad; o=np.zeros((H_,W_,4),np.float32); y=pad
    for a in im: x=(W_-a.shape[1])//2; o[y:y+a.shape[0],x:x+a.shape[1]]=a[...,None]; y+=a.shape[0]+gap
    if len(lines)>1 and __name__=='__main__' and sys.argv[1]=='still' and min(a.shape[1] for a in im)<.8*max(a.shape[1] for a in im): print('ВНИМАНИЕ: строки разной ширины, поменяй перенос:',' / '.join(lines))
    return o
def mips(a):
    L=[a]
    while L[-1].shape[0]>40: L.append(cv2.resize(L[-1],None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA))
    return L
def sprite(fr,L,S,op=1):     # S: список (x,y,высота), усреднение = настоящее размытие движения
    a=L[0].shape[1]/L[0].shape[0]; x0=int(min(x-h*a/2 for x,y,h in S))-3; x1=int(max(x+h*a/2 for x,y,h in S))+4; y0=int(min(y-h/2 for x,y,h in S))-3; y1=int(max(y+h/2 for x,y,h in S))+4
    acc=np.zeros((y1-y0,x1-x0,4),np.float32)
    for x,y,h in S:
        i=0
        while i+1<len(L) and L[i+1].shape[0]>=h: i+=1
        m=L[i]; k=h/m.shape[0]; acc+=cv2.warpAffine(m,np.float32([[k,0,x-x0-m.shape[1]*k/2+k/2-.5],[0,k,y-y0-m.shape[0]*k/2+k/2-.5]]),(x1-x0,y1-y0),flags=cv2.INTER_LINEAR)
    paste(fr,acc/len(S),x0,y0,op)
def paste(fr,o,x,y,op=1.0):
    h,w=o.shape[:2]; xi,yi=int(np.floor(x)),int(np.floor(y)); fx,fy=x-xi,y-yi
    if fx>.01 or fy>.01:
        o=cv2.warpAffine(o,np.float32([[1,0,fx],[0,1,fy]]),(w+1,h+1)); h+=1; w+=1
    x0,y0,x1,y1=max(xi,0),max(yi,0),min(xi+w,W),min(yi+h,H)
    if x0>=x1 or y0>=y1: return
    o=o[y0-yi:y1-yi,x0-xi:x1-xi]*op; r=fr[y0:y1,x0:x1]; r[:]=r*(1-o[...,3:])+o[...,:3]*255
def mblur(o,dx,dy):
    L=int(max(abs(dx),abs(dy)))
    if L<2: return o
    n=L+1; k=np.zeros((2*L+1,2*L+1),np.float32)
    for i in range(n*2):
        u=i/(n*2-1)-.5; k[int(round(L+dy*u)),int(round(L+dx*u))]+=1
    return cv2.filter2D(o,-1,k/k.sum(),borderType=cv2.BORDER_CONSTANT)
eo=lambda u:1-(1-u)**3
eio=lambda u:u*u*u*(u*(u*6-15)+10)
def rs(o,s): return cv2.resize(o,None,fx=s,fy=s,interpolation=cv2.INTER_AREA if s<1 else cv2.INTER_CUBIC)
P=[]
for n,l,a,b,pl in IT:
    src=pm(cutout(n)); big=rs(src,BH/src.shape[0]); big=cv2.copyMakeBorder(big,60,60,60,60,cv2.BORDER_CONSTANT)
    t=lockup(l)
    src=cv2.copyMakeBorder(src,2,2,2,2,cv2.BORDER_CONSTANT)
    P.append(dict(mp=mips(src),n=n,a=a,b=b,pl=pl,big=big,t=t))
NUM=[text([f'{i}.'],LISTF,64,track=-3,fill=COL,pad=6,align='l') for i in range(1,COUNT+1)]
HEAD=text([C.get('title','топ 10:')],LISTF,74,track=-5,fill=COL,pad=8,align='l')
NX=LX+92
def slot(p): return NX+42, LY+ROW*(p['pl']-1)+ROW/2-2      # центр мини-флакона
CUT=C.get('cut') or 1e9      # секунда смены кадра на призыв: тряска, вспышка, рейтинг уходит
PH=[(q['from'],q['to'],q['rows']) for q in C.get('final',[])]
_f=C.get('final_text',{}); TW,TY=_f.get('width',800),_f.get('top',150)
def phrase(L):
    out=[]; y=TY
    for ws in L:
        S=' '.join(w for w,_ in ws); f=ImageFont.truetype(LISTF,400); sz=400*TW/f.getlength(S)*1.0; f=ImageFont.truetype(LISTF,round(sz*2)); asc=f.getbbox('б')[1]; base=f.getbbox('х')[3]; pad=40; x=0
        for w,t0 in ws:
            bw=int(f.getlength(w))+4*pad; im=Image.new('L',(bw+bw%2,int(sz*3.2)//2*2),0); ImageDraw.Draw(im).text((2*pad,2*pad-asc),w,font=f,fill=255)
            a=cv2.resize(np.array(im).astype(np.float32)/255,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA); o=np.dstack([a*COL[2]/255,a*COL[1]/255,a*COL[0]/255,a]); out.append((o,LX+x/2-pad,y-pad,t0)); x+=f.getlength(w+' ')
        y+=(base-asc)/2+sz*.36
    return out
PX=[(a,b,phrase(L)) for a,b,L in PH]
def shake(fr,t):
    k=t-CUT
    if k<-.07 or k>.75: return
    A=.45 if k<0 else np.exp(-5.2*k)*(1-k/.75)**.5
    dx=A*(30*np.sin(k*61+1.1)+13*np.sin(k*103)); dy=A*(26*np.sin(k*53+2.4)+12*np.sin(k*89+.6)); an=A*1.5*np.sin(k*47+.5); z=1+.055*A
    M=cv2.getRotationMatrix2D((W/2,H/2),an,z); M[:,2]+=(dx,dy); fr[:]=cv2.warpAffine(fr,M,(W,H),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT)
def flash(fr,t):
    k=t-CUT; a=.45 if -.04<k<-.001 else (.96*np.exp(-9.5*k) if -.001<=k<.6 else 0)
    if a>.004: fr[:]=fr*(1-a)+np.array([246,252,255],np.float32)*a
def last(fr,t):
    for a,b,WS in PX:
        if t<a-.05 or t>b+.16: continue
        out=np.clip((t-b)/.16,0,1)
        for o,x,y,t0 in WS:
            u=np.clip((t-t0+.05)/.32,0,1)
            if u<=0: continue
            e=eo(u); v=(1-u)**2; paste(fr,cv2.GaussianBlur(o,(0,0),.3+6*v) if v>.01 else o,x,y+22*(1-e)-14*out,float(e*(1-out)))
def frame(fr,t):
    if t>=CUT-1e-6: last(fr,t)
    else: board(fr,t)
    shake(fr,t); flash(fr,t)
def board(fr,t):
    paste(fr,HEAD[0],LX-8,LY-100-8)
    for i,(o,ch) in enumerate(NUM): paste(fr,o,LX-6,LY+ROW*i+(ROW-ch)/2-6)
    for p in sorted(P,key=lambda p:p['b']<=t<p['b']+FLY+.6):
        if t<p['a']: continue
        bcy=BT+BH/2
        if t<p['b']:
            u=min(1,(t-p['a'])/IN); e=eo(u); s=1.16-.16*e; v=(1-u)**2
            o,tx=p['big'],p['t']
            fl=0 if u<1 else 5*np.sin((t-p['a']-IN)*1.5)
            if u<1: o=mblur(rs(o,s),30*v,46*v); tx=mblur(rs(tx,s),30*v,46*v)
            op=min(1,.25+u*4)
            paste(fr,o,CX-o.shape[1]/2-14*v,bcy-o.shape[0]/2+34*v+fl,op) if u<1 else sprite(fr,p['mp'],[(CX,bcy+fl,BH)])
            h=p['t'].shape[0]; cy=BT+BH+22-60+h/2
            paste(fr,tx,CX-tx.shape[1]/2-14*v,cy-tx.shape[0]/2+44*v,op)
        else:
            fl=5*np.sin((p['b']-p['a']-IN)*1.5); X,Y=slot(p)
            def pos(tt):
                e=float(eio(np.clip((tt-p['b'])/FLY,0,1))); mx,my=CX-190,(bcy+Y)/2-40
                x=(1-e)**2*CX+2*e*(1-e)*mx+e*e*X; y=(1-e)**2*(bcy+fl)+2*e*(1-e)*my+e*e*Y
                h=BH*(IH/BH)**e; k=tt-p['b']-FLY+.12
                if 0<k<.62: h*=1+.24*np.sin(np.pi*k/.62)**2     # на своём месте мягко подрастает
                return x,y,h
            k=t-p['b']; q=k/.32
            if q<1:
                tx=mblur(p['t'],0,20*q); paste(fr,tx,CX-tx.shape[1]/2,BT+BH+22-60+22*q*q,(1-q)**1.5)
            sprite(fr,p['mp'],[pos(t+(j/7-.5)*.6/FPS) for j in range(8)] if k<FLY+.6 else [(X,Y,IH)])
def reader(ss,dur=None):
    c=['ffmpeg','-v','error','-ss',str(ss),'-i',SRC]+(['-t',str(dur)] if dur else [])+['-an','-f','rawvideo','-pix_fmt','bgr24','-vf',f'fps={FPS},scale={W}:{H}:force_original_aspect_ratio=increase:in_color_matrix=bt709:in_range=tv:out_range=pc:flags=accurate_rnd+full_chroma_int+full_chroma_inp+bitexact,crop={W}:{H}','-']
    return subprocess.Popen(c,stdout=subprocess.PIPE,bufsize=W*H*3)
def grab(p):
    b=p.stdout.read(W*H*3); return np.frombuffer(b,np.uint8).reshape(H,W,3).astype(np.float32).copy() if len(b)==W*H*3 else None
if __name__=='__main__':
    if sys.argv[1]=='still':
        L=[]
        for t in map(float,sys.argv[3:]):
            r=reader(t,.2); f=grab(r); r.kill(); frame(f,t); L.append(cv2.resize(f,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA))
        cv2.imencode('.jpg',np.hstack(L).astype(np.uint8),[1,93])[1].tofile(sys.argv[2])
    else:   # part i0 i1 out crf preset w
        i0,i1,out,crf,pre,w=int(sys.argv[2]),int(sys.argv[3]),sys.argv[4],sys.argv[5],sys.argv[6],sys.argv[7]
        r=reader(i0/FPS); enc=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r','30','-i','-','-vf',f'scale={w}:-2:out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int+full_chroma_inp+bitexact,format=yuv420p','-c:v','libx264','-crf',crf,'-preset',pre,'-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv',out],stdin=subprocess.PIPE)
        for i in range(i0,i1):
            f=grab(r)
            if f is None: break
            frame(f,i/FPS); enc.stdin.write(np.clip(f+.5,0,255).astype(np.uint8).tobytes())
        enc.stdin.close(); enc.wait(); r.kill()