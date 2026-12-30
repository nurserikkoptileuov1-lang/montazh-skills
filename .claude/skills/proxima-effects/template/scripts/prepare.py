# usage: python scripts/prepare.py media/видео.mp4 [--lut мой.cube] [--lut второй.cube]
# Видео уже нарезано: приводит его к 1920×1080, 30 к/с -> media/cut.mp4. Цвет не меняется; с --lut ложится готовый LUT (.cube).
import argparse, os, shutil, subprocess, sys
sys.stdout.reconfigure(encoding="utf-8")

p = argparse.ArgumentParser()
p.add_argument("src")
p.add_argument("--lut", action="append", default=[], help="файл .cube; можно несколько, кладутся по порядку")
a = p.parse_args()
os.makedirs("work", exist_ok=True); os.makedirs("media", exist_ok=True)
if os.path.abspath(a.src) == os.path.abspath("media/cut.mp4"): raise SystemExit("Исходник не должен называться media/cut.mp4 — переименуй его.")

vf = ["scale=1920:1080:force_original_aspect_ratio=increase:flags=lanczos", "crop=1920:1080", "setsar=1", "fps=30"]
for i, lut in enumerate(a.lut):          # копия с простым именем: в путях ffmpeg мешают двоеточия, пробелы и кириллица
    shutil.copyfile(lut, f"work/lut{i}.cube"); vf.append(f"lut3d=work/lut{i}.cube")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", a.src, "-map", "0:v:0", "-map", "0:a:0?", "-vf", ",".join(vf),
                "-c:v", "libx264", "-crf", "16", "-preset", "fast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
                "media/cut.mp4"], check=True)
d = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", "media/cut.mp4"], capture_output=True, text=True).stdout.strip()
print(f"Готово: media/cut.mp4 ({float(d):.1f} с)")
