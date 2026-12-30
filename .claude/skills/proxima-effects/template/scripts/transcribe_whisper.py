# usage: python scripts/transcribe_whisper.py media/cut.mp4 [язык: auto|kk|ru|en] [work/words.json]
# Речь -> слова с номером, началом и концом. Пишет work/words.json (для скриптов) и work/words.txt (удобно читать).
# Модель whisper large-v3-turbo скачивается сама при первом запуске (~1.6 ГБ), дальше работает без интернета. Другая модель: переменная WHISPER.
import sys, os, json, subprocess, numpy as np
from faster_whisper import WhisperModel

src, lang = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else "auto")
out = sys.argv[3] if len(sys.argv) > 3 else "work/words.json"
os.makedirs(os.path.dirname(out) or ".", exist_ok=True)
pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-ac", "1", "-ar", "16000", "-f", "s16le", "-"],
                     capture_output=True, check=True).stdout
x = np.frombuffer(pcm, np.int16).astype(np.float32) / 32768
m = WhisperModel(os.environ.get("WHISPER", "large-v3-turbo"), device="cpu", compute_type="int8")
segs, info = m.transcribe(x, language=None if lang == "auto" else lang, word_timestamps=True, beam_size=5, condition_on_previous_text=False)
words, lines = [], [f"# язык: {info.language}"]
for s in segs:
    lines.append(f"## {s.start:.2f}-{s.end:.2f} {s.text.strip()}")
    for w in s.words or []:
        t = w.word.strip()
        if t:
            lines.append(f"{len(words)}\t{w.start:.2f}\t{w.end:.2f}\t{t}")
            words.append({"i": len(words), "w": t.lower().strip(".,!?«»…"), "s": round(w.start, 2), "e": round(w.end, 2)})
json.dump({"duration": round(len(x) / 16000, 2), "words": words}, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
open(os.path.splitext(out)[0] + ".txt", "w", encoding="utf-8").write("\n".join(lines))
sys.stdout.reconfigure(encoding="utf-8")
print(f"Готово: {out} — {len(words)} слов, язык {info.language}")
