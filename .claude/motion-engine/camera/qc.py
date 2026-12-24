#!/usr/bin/env python3
"""Auditoria de câmera: mede a trajetória planejada e, se houver, o vídeo renderizado. Não dá nota.
uso: qc.py track.json [--video v.mp4] [--clearance c.json] [--out dir]   ->  <nome>.camera.json e <nome>.curvas.png"""
import argparse, json, os, subprocess, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from rig import *; from PIL import Image, ImageDraw, ImageFont


def audit_track(k):
    m = measure(k); t = m['total']; got = classify(m); dec = k.meta['declarado']; P = []; dt = 1 / k.fps
    # declarado x medido: o ponto em que zoom, dolly e órbita deixam de ser só nomes
    miss = [d for d in dec if d not in got and d != 'fixa']; extra = [g for g in got if g not in dec and g != 'fixa']
    if miss: P.append(f'declarado mas não medido: {miss}')
    if extra: P.append(f'medido mas não declarado: {extra}')
    # velocidade no espaço da imagem: deslocamento / distância, giro e zoom somados como vetores
    dm = (m['dist'][1:] + m['dist'][:-1]) / 2; V = np.c_[np.diff(k.pos, axis=0) / dm[:, None], np.diff(k.f, axis=0), np.diff(np.log(k.focal))] / dt; v = np.linalg.norm(V, axis=1); pk = v.max() + 1e-9
    jump = np.linalg.norm(np.diff(V, axis=0), axis=1) / pk; T = np.arange(1, k.n) * dt; ev = k.meta['eventos']; free = lambda x: any(a - 2 * dt <= x <= b + 2 * dt for a, b, *_ in ev)
    bad = [round(float(T[i]), 2) for i in np.where(jump > .25)[0] if not free(T[i])]
    if bad: P.append(f'tranco: velocidade muda mais de 25% do pico em um quadro, fora de evento declarado: {bad[:6]}')
    edge = lambda x: float(x / pk)
    if edge(v[0]) > .08 and not (k.meta['loop'] or k.meta['corte_na_entrada']): P.append('partida mecânica: a tomada já começa em movimento sem declarar corte na entrada')
    if edge(v[-1]) > .08 and not (k.meta['loop'] or k.meta['corte_na_saida']): P.append('parada mecânica: a tomada termina em movimento sem declarar corte na saída')
    c_ = lambda x: float(x.std() / (x.mean() + 1e-9)) if x.max() > 1e-4 else 9.; cv = min(c_(v), c_(m['vel']))
    if cv < .05 and pk > .02 and not k.meta['loop']: P.append(f'velocidade uniforme do começo ao fim (variação {cv:.2f}): movimento mecânico')
    if k.meta['loop']:
        gap = float(np.linalg.norm(k.pos[0] - (2 * k.pos[-1] - k.pos[-2])) / m['dist'][0]); 
        if gap > .3 * v.max() * dt: P.append(f'loop não fecha: falha de {gap:.4f} da distância')
    # travessia do quadro: abaixo de ~7 s por largura a 24 qps a panorâmica trepida, salvo chicote com desfoque
    fov = 2 * np.arctan(k.meta['sensor'] / 2 / k.focal[1:]); cross = np.degrees(fov) / np.maximum(m['pan'], 1e-6); q = [round(float(x), 2) for x, c in zip(T, cross) if c < 1.2 and not free(x)]
    if q: P.append(f'panorâmica rápida demais fora de evento: {q[:4]}')
    r = dict(nome=k.name, duracao_s=round(k.n * dt, 3), quadros=k.n, intencao=k.meta['intencao'], declarado=dec, medido=got, totais={a: round(b, 3) for a, b in t.items()},
             zoom=dict(focal_mm=[round(float(k.focal.min()), 2), round(float(k.focal.max()), 2)], muda_perspectiva=False), dolly=dict(distancia_m=[round(float(m['dist'].min()), 5), round(float(m['dist'].max()), 3)], paralaxe=round(t['paralaxe_acumulada'], 3), muda_perspectiva=t['paralaxe_acumulada'] > .02),
             suavidade=dict(maior_salto_de_velocidade=round(float(jump.max()), 3), quadro_s=round(float(T[jump.argmax()]), 2), variacao_de_velocidade=round(cv, 2), entrada=round(edge(v[0]), 3), saida=round(edge(v[-1]), 3)),
             velocidade_max_m_s=round(float(m['vel'].max()), 2), roll_max_graus=round(t['roll_max_graus'], 1))
    rate = np.gradient(k.time, dt); r['tempo'] = dict(ritmo_min=round(float(rate.min()), 3), ritmo_max=round(float(rate.max()), 3), camera_lenta=k.meta['camera_lenta'])
    if rate.min() < .7 and not k.meta['camera_lenta']: P.append('câmera lenta sem origem declarada (renderizada, captada em alta taxa ou sintetizada)')
    if k.fstop is not None:
        n, f = dof(k.focal, k.fstop, k.focus); d = ((k.subject - k.pos) * k.f).sum(1); ok = (d >= n) & (d <= f); r['foco'] = dict(possivel_com_lente_real=bool(real_lens(k.focal, k.focus).all()), assunto_no_foco_pct=round(float(ok.mean() * 100), 1), profundidade_final_mm=round(float(min(f[-1] - n[-1], 1e4) * 1000), 3), fstop=[round(float(k.fstop.min()), 2), round(float(k.fstop.max()), 2)])
        if not ok[-1] and not k.meta['loop']: P.append('o assunto termina fora de foco')
    return r, P, m, rate


def audit_video(path, k, P):
    import cv2; c = cv2.VideoCapture(path); F = []; sharp = []
    while True:
        ok, im = c.read()
        if not ok: break
        g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY); h, w = g.shape; s = 640 / max(h, w); g2 = cv2.resize(g, None, fx=s, fy=s, interpolation=cv2.INTER_AREA); sharp.append(float(cv2.Laplacian(g2, cv2.CV_32F).var())); F.append(cv2.resize(g2, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA))
    D = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_FAST); mag = np.array([np.percentile(np.linalg.norm(D.calc(a, b, None), axis=2), 75) for a, b in zip(F[:-1], F[1:])]) / max(F[0].shape) * 100
    med = np.array([np.median(mag[max(0, i - 3):i + 4]) for i in range(len(mag))]); fps = c.get(cv2.CAP_PROP_FPS) or k.fps; ev = k.meta['eventos']
    j = [round(float(i + 1) / fps, 2) for i in np.where((mag > 3 * med + .6))[0] if not any(a - .1 <= (i + 1) / fps <= b + .1 for a, b, *_ in ev)]
    if abs(len(F) - k.n) > 1: P.append(f'o vídeo tem {len(F)} quadros e o plano {k.n}')
    if j: P.append(f'salto no fluxo óptico fora de evento: {j[:5]}')
    s = np.array(sharp); return dict(quadros=len(F), fluxo_pct_da_largura=dict(media=round(float(mag.mean()), 2), pico=round(float(mag.max()), 2), pico_s=round((int(mag.argmax()) + 1) / fps, 2)), saltos_s=j, nitidez=dict(inicio=round(float(s[:5].mean()), 1), fim=round(float(s[-5:].mean()), 1), minima=round(float(s.min()), 1), minima_s=round(int(s.argmin()) / fps, 2))), mag, s


def plot(k, m, rate, out, mag=None, sharp=None):
    try: ft = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 15)
    except OSError: ft = ImageFont.load_default()
    C = [('dolly (1/s)', m['dolly'], 'afastando < 0 < aproximando'), ('zoom (1/s)', m['zoom'], 'só focal'), ('órbita (graus/s)', m['orbita'], 'em volta do assunto'), ('velocidade (m/s)', m['vel'], ''), ('horizonte (graus)', m['tilt'], ''), ('ritmo da cena (x)', rate, '1 = tempo real')]
    if mag is not None: C += [('fluxo no vídeo (% largura/quadro)', mag, 'medido no render'), ('nitidez no vídeo', sharp, 'variância do Laplaciano')]
    W, H, L = 1000, 104, 20; im = Image.new('RGB', (W, H * len(C) + 34), 'white'); d = ImageDraw.Draw(im); d.text((L, 8), f'{k.name}  |  {k.n / k.fps:.2f} s  |  medido: {", ".join(classify(m))}', fill=(20, 20, 20), font=ft)
    for a, b, *_ in k.meta['eventos']: d.rectangle((L + a * k.fps / k.n * (W - 2 * L), 32, L + b * k.fps / k.n * (W - 2 * L), im.height), fill=(255, 238, 214))
    for i, (n, y, s) in enumerate(C):
        y = np.asarray(y, float); y = y * (np.abs(y).max() > {'d': 1e-3, 'z': 1e-3, 'ó': .1, 'v': 0, 'h': .1}.get(n[0], 0)); lo, hi = min(0, y.min()), max(0, y.max()); hi = hi if hi - lo > 1e-6 else lo + 1; Y0 = 34 + i * H; h = H - 34; yy = lambda v: Y0 + 24 + h * (1 - (v - lo) / (hi - lo))
        d.text((L, Y0 + 2), f'{n}   {s}', fill=(60, 60, 60), font=ft); d.text((W - L - 190, Y0 + 2), f'{y.min():.3g} a {y.max():.3g}', fill=(60, 60, 60), font=ft); d.line((L, yy(0), W - L, yy(0)), fill=(205, 205, 205))
        d.line([(L + j / max(1, len(y) - 1) * (W - 2 * L), yy(v)) for j, v in enumerate(y)], fill=(190, 24, 18), width=2)
    im.save(out)


if __name__ == '__main__':
    p = argparse.ArgumentParser(); p.add_argument('track'); p.add_argument('--video'); p.add_argument('--clearance'); p.add_argument('--out', default='.'); a = p.parse_args(); os.makedirs(a.out, exist_ok=True)
    k = load(a.track); r, P, m, rate = audit_track(k); mag = sh = None
    if a.video: r['video'], mag, sh = audit_video(a.video, k, P)
    if a.clearance:
        c = json.load(open(a.clearance)); r['folga'] = c; X = [h for h in c['travessias'] if h[1] not in c.get('permitidas', [])]
        if X: P.append(f'a câmera atravessa geometria sem declarar: {X[:4]}')
    r['pontos_a_conferir'] = P; json.dump(r, open(f'{a.out}/{k.name}.camera.json', 'w'), ensure_ascii=False, indent=1); plot(k, m, rate, f'{a.out}/{k.name}.curvas.png', mag, sh); print(json.dumps(r, ensure_ascii=False))
