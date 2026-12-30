# Проверка установки: рисует учебное видео 12 с и три флакона, пишет project.json. Потом: python cut.py и python build.py preview
import numpy as np,cv2,subprocess,json,os
os.makedirs('photos',exist_ok=True)
for n,c in(('red',(40,30,200)),('blue',(170,90,30)),('green',(70,120,40))):
    im=np.full((1000,700,3),255,np.uint8); cv2.rectangle(im,(290,80),(410,260),(60,60,60),-1); cv2.rectangle(im,(180,260),(520,920),c,-1); cv2.rectangle(im,(240,480),(460,700),(235,235,235),-1); cv2.imwrite(f'photos/{n}.png',im)
subprocess.run(['ffmpeg','-v','error','-y','-f','lavfi','-i','color=c=0xC4C8AC:s=1080x1920:r=30:d=12','-f','lavfi','-i','sine=f=180:r=48000:d=12','-vf',"drawbox=x=560:y=900:w=420:h=760:c=0x6F8093:t=fill,drawbox=x=640:y=700:w=220:h=240:c=0xC0896A:t=fill",'-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-shortest','source.mp4'],check=True)
json.dump({"video":"source.mp4","title":"топ 3:","count":3,"items":[{"photo":"red","lines":["PARFUMS DE","MARLY LAYTON"],"in":.6,"fly":2.6,"place":3},{"photo":"blue","lines":["DIOR SAUVAGE"],"in":3.6,"fly":5.4,"place":1},{"photo":"green","lines":["LOUIS VUITTON","OMBRE NOMADE"],"in":6.2,"fly":7.6,"place":2}],"cut":9.3,"final":[{"from":9.3,"to":99,"rows":[[["біздің",9.3],["директке",9.7]],[["хабарласыңыздар",10.2]]]}],"music":{"style":"lofi","below_voice_db":17.5}},open('project.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
print('готово: python cut.py, потом python build.py preview. Голоса тут нет, только гудок, поэтому пометка МАЛО про музыку здесь нормальна')
