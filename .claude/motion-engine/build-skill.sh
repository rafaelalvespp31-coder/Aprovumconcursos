#!/usr/bin/env bash
# Gera cinematic-camera-master.skill: a skill com o motor de câmera embutido, para usar fora deste repositório.
# uso: build-skill.sh PASTA_NOVA
set -euo pipefail; R=$(cd "$(dirname "$0")/../.." && pwd); O=${1:?informe a pasta de saída}; [ ! -e "$O" ] || { echo "$O já existe" >&2; exit 1; }
N=cinematic-camera-master; S="$O/$N"; mkdir -p "$S/scripts" "$S/assets"; cp -r "$R/.claude/skills/$N/." "$S/"; cd "$R/.claude/motion-engine/camera"
cp rig.py qc.py retime.py hyperzoom.py blender_rig.py track.js lens.js example.py "$S/scripts/"; cp "$R/.claude/agents/cinematic-camera-director.md" "$S/assets/"; printf 'numpy\nscipy\npillow\nopencv-python-headless\n' > "$S/scripts/requirements.txt"
python3 - "$S" <<'P'
import sys, re; S = sys.argv[1]
def ed(f, prs):
    s = open(f, encoding='utf8').read()
    for a, b in prs: assert a in s, (f, a); s = s.replace(a, b)
    open(f, 'w', encoding='utf8').write(s)
ed(S + '/SKILL.md', [
 ('## Ferramentas (`.claude/motion-engine/camera/`)\n', '''## Ferramentas (pasta `scripts/` desta skill)
Preparar uma vez: `pip install -r scripts/requirements.txt` (`retime.py` e `hyperzoom.py` também usam `ffmpeg`). Conferir: `python scripts/example.py /tmp/cam/track.json && python scripts/qc.py /tmp/cam/track.json --out /tmp/cam`.
Os scripts planejam e auditam a **câmera**; a imagem vem do renderizador disponível: Blender (`pip install bpy` ou o aplicativo) ou Three.js com um navegador. Sem nenhum deles, ou sem executar código, entregue o plano, o `track.json` e a lista de quadros, e **não** diga que renderizou.

'''),
 ('`camera/rig.py`', '`scripts/rig.py`'), ('`camera/qc.py`', '`scripts/qc.py`'),
 ('Não repita coreografia: consulte `creative/studio.py memory`.', 'Não repita coreografia: olhe o que já foi feito para este cliente.'),
 (' Nove tomadas completas em `lab/camera/`: provas de princípio, não modelos para copiar.', ' Agente para o Claude Code: copie [assets/cinematic-camera-director.md](assets/cinematic-camera-director.md) para `.claude/agents/`.'),
 ('Para um enquadramento simples, basta camera-cinematography.', 'Para um enquadramento simples, câmera parada basta.')])
s = open(S + '/references/moves.md', encoding='utf8').read(); s = re.sub(r' \(lab c\d\)', '', s); s = re.sub(r'\(lab c2: (.*?)\)', r'(\1)', s); open(S + '/references/moves.md', 'w', encoding='utf8').write(s)
s = open(S + '/references/hyperzoom.md', encoding='utf8').read(); s = s.replace('camera/hyperzoom.py', 'scripts/hyperzoom.py').replace(' Exemplo completo: `lab/camera/c9-hiperzoom`.', '').replace('(`tests/hyperzoom_test.py`, 200×)', '(200×)'); open(S + '/references/hyperzoom.md', 'w', encoding='utf8').write(s)
s = open(S + '/references/time-optics.md', encoding='utf8').read(); s = s.replace(' (labs c5 e c8)', '').replace('(`tests/retime_test.py`, 4× mais lento', '(4× mais lento').replace('## Limites deste ambiente\nSem GPU:', '## Limites conhecidos\nMedido em 4 CPUs sem GPU:'); open(S + '/references/time-optics.md', 'w', encoding='utf8').write(s)
ed(S + '/assets/cinematic-camera-director.md', [('`camera/rig.py`', '`rig.py` (pasta `scripts/` da skill)'), ('`camera/qc.py`', '`qc.py`'), ('Leia a skill, `creative/studio.py memory` e o storyboard.', 'Leia a skill, o storyboard e o que já foi feito.'), ('- Você não chama outros agentes', '- Sem o film-director instalado, quem dirige é a sessão principal, com o usuário.\n- Você não chama outros agentes')])
for f in ('SKILL.md', 'references/moves.md', 'references/time-optics.md', 'references/hyperzoom.md', 'assets/cinematic-camera-director.md'):
    for i, l in enumerate(open(f'{S}/{f}', encoding='utf8'), 1):
        if re.search(r'motion-engine\b|studio\.py|\blab[ s/]|tests/|`camera/', l): print('SOBROU', f, i, l.strip()[:140]); sys.exit(1)
P
cd "$O" && python3 -c "
import os, zipfile
z = zipfile.ZipFile('$N.skill', 'w', zipfile.ZIP_DEFLATED); [z.write(os.path.join(d, f)) for d, _, fs in os.walk('$N') for f in sorted(fs) if '__pycache__' not in d]; print('$O/$N.skill', len(z.namelist()), 'arquivos')"
