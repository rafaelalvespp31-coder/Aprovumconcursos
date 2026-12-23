"""Notas provisórias (autoavaliação) dos testes de câmera e registro na memória criativa. uso: score.py c1-caneta ... | --ledger
Som nunca recebe nota aqui: foi medido, não ouvido."""
import json, os, subprocess, sys
H = os.path.dirname(os.path.abspath(__file__)); E = os.path.join(H, '../..'); D = 'originalidade direcao_de_arte cinematografia transicoes tipografia animacao iluminacao sound_design composicao clareza_narrativa qualidade_tecnica consistencia_visual'.split(); N = None
# ordem de D; (nota, observação) ou nota
S = json.load(open(H + '/scores.json', encoding='utf8'))
for c in [a for a in sys.argv[1:] if a[0] != '-']:
    dim = {}
    for d in D:
        n, o = (S[c]['notas'].get(d) or [N, 'medido, não ouvido' if d == 'sound_design' else 'não se aplica']); ev = [f'arquivo:{c}.sheet.jpg'] + ([f'arquivo:{c}.camera.json', f'arquivo:{c}.curvas.png'] if d in ('cinematografia', 'animacao') else [f'arquivo:{c}.audit.json'] if d == 'qualidade_tecnica' else [])
        dim[d] = dict(nota=n, evidencia=ev if n else [], obs=o)
    p = f'{H}/{c}/{c}.score.json'; json.dump(dict(projeto=f'camera-{c}', avaliador='auto', dimensoes=dim), open(p, 'w', encoding='utf8'), ensure_ascii=False, indent=1); r = subprocess.run([sys.executable, E + '/creative/studio.py', 'gate', p], capture_output=True, text=True); print(c, r.returncode, (r.stdout + r.stderr).strip().replace('\n', ' | ')[:300])
    if '--ledger' in sys.argv: q = f'/tmp/{c}.json'; json.dump(dict(projeto=f'camera-{c}', data='2026-12-23', segmento='laboratório de câmera', resultado=f'lab/camera/{c}/{c}.mp4', **S[c]['registro']), open(q, 'w', encoding='utf8'), ensure_ascii=False); print(subprocess.run([sys.executable, E + '/creative/studio.py', 'add', q], capture_output=True, text=True).stdout.strip()); os.remove(q)
