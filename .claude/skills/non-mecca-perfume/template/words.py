# Слова с секундами: python words.py видео.mp4 kk "Названия ароматов через запятую"   -> words.txt
import sys
from faster_whisper import WhisperModel
from faster_whisper.audio import decode_audio
a=decode_audio(sys.argv[1]); lang=sys.argv[2] if len(sys.argv)>2 else 'kk'; hint=sys.argv[3] if len(sys.argv)>3 else None
m=WhisperModel('large-v3-turbo',device='cpu',compute_type='int8'); n=len(a)/16000; t=0
with open('words.txt','w',encoding='utf-8') as h:
    while t<n:       # кусками по 30 с внахлёст 2 с: так не теряются названия после пауз
        s,_=m.transcribe(a[int(t*16000):int((t+30)*16000)],language=lang,word_timestamps=True,initial_prompt=hint,condition_on_previous_text=False)
        h.write(f'== {t:.0f} с\n')
        for g in s: h.write(' '.join(f'{w.word.strip()}@{w.start+t:.2f}' for w in g.words)+'\n')
        t+=28
print('words.txt готов')
