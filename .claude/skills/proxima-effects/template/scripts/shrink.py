# usage: python scripts/shrink.py out/готово.mp4 [90]  -> out/готово_для_телефона.mp4 не больше 90 МБ (чтобы файл дошёл в чат)
import json, os, subprocess, sys
sys.stdout.reconfigure(encoding="utf-8")

src, mb = sys.argv[1], float(sys.argv[2]) if len(sys.argv) > 2 else 90
if os.path.getsize(src) <= mb * 1e6: print(f"Уже {os.path.getsize(src) / 1e6:.1f} МБ — сжимать не нужно, отправляй как есть."); sys.exit()
dur = float(json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", src], capture_output=True).stdout)["format"]["duration"])
kbps = int(mb * 8000 * 0.95 / dur) - 128                      # сколько остаётся на картинку после звука 128 кбит/с
if kbps < 250: raise SystemExit("Ролик слишком длинный для такого размера — отправь его двумя частями.")
vf = ["-vf", "scale=1280:-2"] if kbps < 1200 else []          # мало битрейта — честнее 720p, чем «квадратики» в 1080p
out, log = os.path.splitext(src)[0] + "_для_телефона.mp4", "work/_pass"
os.makedirs("work", exist_ok=True)
base = ["ffmpeg", "-v", "error", "-y", "-i", src, *vf, "-c:v", "libx264", "-preset", "medium", "-b:v", f"{kbps}k", "-pix_fmt", "yuv420p", "-passlogfile", log]
subprocess.run([*base, "-pass", "1", "-an", "-f", "null", os.devnull], check=True)
subprocess.run([*base, "-pass", "2", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", out], check=True)
print(f"Готово: {out} ({os.path.getsize(out) / 1e6:.0f} МБ)")
