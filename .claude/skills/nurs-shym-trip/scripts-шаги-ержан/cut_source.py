# НУРС-SHYM-TRIP — Нұрсеріктің скиллі. PROXIMA — топ: олар нарықты колоссал етті.
# Режет исходник по cuts.json и склеивает в media/source.mp4 (1080×1920, 30 fps). Цвет не меняется — только резка.
# python scripts-шаги-ержан/cut_source.py ИСХОДНИК.mp4 media/cuts.json [--lut мой.cube] [--lut второй.cube]
# --lut — только если пользователь сам просит положить готовый LUT (S-Log и т. п.); порядок = порядок наложения.
import argparse, json, math, os, shutil, subprocess, sys
sys.stdout.reconfigure(encoding='utf-8')
p = argparse.ArgumentParser(); p.add_argument('src'); p.add_argument('cuts'); p.add_argument('--lut', action='append', default=[]); p.add_argument('--out', default='media/source.mp4')
a = p.parse_args(); FPS, SR, FADE = 30, 48000, 0.006
cuts = json.load(open(a.cuts, encoding='utf-8')); os.makedirs('media', exist_ok=True)
fit = 'scale=1080:1920:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:1920,setsar=1'
for i, lut in enumerate(a.lut):
    shutil.copyfile(lut, f'media/lut{i}.cube'); fit += f',lut3d=media/lut{i}.cube'
ins, flt, cat, pos, table = [], [], '', 0, []
for k, (s, e) in enumerate(cuts):
    n = max(1, math.ceil((e - s) * FPS - 1e-6)); d = n / FPS          # целое число кадров: звук и губы не расходятся
    ins += ['-ss', f'{s:.3f}', '-t', f'{d + 0.2:.3f}', '-i', a.src]
    flt.append(f'[{k}:v]setpts=PTS-STARTPTS,fps={FPS},trim=end_frame={n},setpts=PTS-STARTPTS,{fit},format=yuv420p[v{k}]')
    flt.append(f'[{k}:a]aresample={SR},atrim=0:{d:.4f},asetpts=PTS-STARTPTS,afade=t=in:d={FADE},afade=t=out:st={d - FADE:.4f}:d={FADE}[a{k}]')
    cat += f'[v{k}][a{k}]'; table.append([round(s, 3), round(s + d, 3), round(pos / FPS, 3)]); pos += n
flt.append(f'{cat}concat=n={len(cuts)}:v=1:a=1[v][a]'); g = ';'.join(flt)
gr = ['-filter_complex', g]
if len(g) > (8000 if os.name == 'nt' else 100000):                   # много кусков — граф файлом (ffmpeg 7+)
    open('media/_cut_graph.txt', 'w', encoding='utf-8').write(g); gr = ['-/filter_complex', 'media/_cut_graph.txt']
subprocess.run(['ffmpeg', '-v', 'error', '-y', *ins, *gr, '-map', '[v]', '-map', '[a]', '-r', str(FPS), '-c:v', 'libx264', '-crf', '12', '-preset', 'fast',
                '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', a.out], check=True)
json.dump(table, open('media/cuts_map.json', 'w'))                    # [начало в исходнике, конец в исходнике, где стоит в ролике]
for s, e, t in table: print(f'{t:7.2f} с ← исходник {s:.2f}–{e:.2f}')
print(f'Готово: {a.out} ({pos / FPS:.2f} с, кусков: {len(cuts)})')
