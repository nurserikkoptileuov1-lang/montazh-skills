# Вырезает флаконы: photos/*.png|jpg|webp -> photos/cut/*.png и лист photos/_check.jpg
# Прозрачный png берётся как есть. Ровный светлый фон убирается сам. Для сложных фото допиши photos/cut.json:
#   {"badboy":{"crop":[0,0,0.46,1]}, "sauvage":{"tol":12}, "aventus":{"poly":[[325,135],[345,108]]}}
#   crop: доли кадра слева, сверху, справа, снизу; tol: сила удаления фона; poly: контур флакона точками в пикселях фото
import cv2,numpy as np,os,json,math
S='photos'; D=os.path.join(S,'cut'); os.makedirs(D,exist_ok=True)
J=os.path.join(S,'cut.json'); O=json.load(open(J,encoding='utf-8')) if os.path.exists(J) else {}; sh=[]
for f in sorted(os.listdir(S)):
    n,x=os.path.splitext(f)
    if x.lower() not in('.png','.jpg','.jpeg','.webp') or n=='_check': continue
    im=cv2.imdecode(np.fromfile(os.path.join(S,f),np.uint8),cv2.IMREAD_UNCHANGED); o=O.get(n,{})
    if im.ndim==2: im=cv2.cvtColor(im,cv2.COLOR_GRAY2BGR)
    if 'crop' in o: h,w=im.shape[:2]; a,b,c,d=o['crop']; im=im[int(b*h):int(d*h),int(a*w):int(c*w)]
    h,w=im.shape[:2]; bgr=im[...,:3].copy(); alpha=im.shape[2]==4 and im[...,3].min()<10
    if 'poly' in o: m=np.zeros((h,w),np.uint8); cv2.fillPoly(m,[np.array(o['poly'],np.int32)],1)
    elif alpha: soft=np.clip((im[...,3].astype(np.float32)/255-.55)/.4,0,1); m=(soft>.5).astype(np.uint8)
    else:
        t=o.get('tol',8); g=cv2.copyMakeBorder(bgr,6,6,6,6,cv2.BORDER_CONSTANT,value=[int(v) for v in np.median(bgr[:8].reshape(-1,3),0)]); fm=np.zeros((h+14,w+14),np.uint8)
        for p in((0,0),(w+11,0),(0,h+11),(w+11,h+11)): cv2.floodFill(g,fm,p,0,(t,)*3,(t,)*3,4|(255<<8)|cv2.FLOODFILL_MASK_ONLY|cv2.FLOODFILL_FIXED_RANGE)
        m=(fm[7:-7,7:-7]==0).astype(np.uint8)
    q=max(3,max(h,w)//250)|1; m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((q,q),np.uint8)); c,l,s,_=cv2.connectedComponentsWithStats(m)
    if c<2: print(n,'<- НЕ ВЫРЕЗАЛОСЬ'); continue
    m=(l==1+np.argmax(s[1:,4])).astype(np.uint8)
    if alpha and 'poly' not in o: M=soft*m
    else:
        cs,_=cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); m=cv2.drawContours(np.zeros_like(m),cs,-1,1,-1); M=cv2.GaussianBlur(cv2.erode(m,np.ones((3,3),np.uint8),iterations=max(1,h//500)).astype(np.float32),(0,0),max(.8,h/900))
    x0,y0,ww,hh=cv2.boundingRect(m); p=np.dstack([bgr*M[...,None],M*255]).astype(np.float32)[max(0,y0-4):y0+hh+4,max(0,x0-4):x0+ww+4]; k=900/p.shape[0]
    p=cv2.resize(p,None,fx=k,fy=k,interpolation=cv2.INTER_AREA if k<1 else cv2.INTER_CUBIC).clip(0,255); a=p[...,3:]/255
    out=np.dstack([(p[...,:3]/np.maximum(a,1e-3)).clip(0,255),p[...,3]]).astype(np.uint8); cv2.imencode('.png',out)[1].tofile(os.path.join(D,n+'.png'))
    z=cv2.resize(p,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA)[:,:360]; bg=np.full((480,380,3),((175,200,195),(150,115,95))[len(sh)%2],np.float32); X=(380-z.shape[1])//2; v=bg[10:10+z.shape[0],X:X+z.shape[1]]; v[:]=v*(1-z[...,3:]/255)+z[...,:3]; sh.append(bg)
    print(n,f'готово, высота на фото {hh} px','<- МАЛО ПИКСЕЛЕЙ, найди фото крупнее' if hh<350 else '','<- СЛИШКОМ ШИРОКО, похоже, остался фон или тень' if ww>hh else '')
c=min(5,len(sh)); R=math.ceil(len(sh)/c); sh+=[np.zeros((480,380,3),np.float32)]*(R*c-len(sh)); cv2.imencode('.jpg',np.vstack([np.hstack(sh[i*c:i*c+c]) for i in range(R)]).astype(np.uint8))[1].tofile(os.path.join(S,'_check.jpg'))
