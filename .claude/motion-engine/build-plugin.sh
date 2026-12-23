#!/usr/bin/env bash
# Empacota o estúdio de vídeo como plugin do Claude Code, para uso em qualquer repositório.
# uso: build-plugin.sh PASTA_NOVA   (os mp4 e as folhas de contato do laboratório ficam só no repositório)
set -euo pipefail; R=$(cd "$(dirname "$0")/../.." && pwd); O=${1:?informe a pasta de saída}; [ ! -e "$O" ] || { echo "$O já existe" >&2; exit 1; }
mkdir -p "$O/.claude-plugin" "$O/skills" "$O/agents"; O=$(cd "$O" && pwd); cd "$R"
git ls-files .claude/motion-engine | grep -vE 'lab/(renders|audits|scorecards)/|lab/camera/.*\.(mp4|jpg|png)$|build-(plugin|skill)' | while read -r f; do d="$O/${f#.claude/}"; mkdir -p "$(dirname "$d")"; cp "$f" "$d"; done
cp docs/studio/motion/README.md "$O/GUIA.md"
for s in motion-master creative-intelligence narrative-transformation camera-cinematography cinematic-camera-master lighting-materials kinetic-typography vfx-simulation product-visualization interface-motion sound-design short-form-video reference-analysis video-art-direction motion-quality-audit; do
  cp -r ".claude/skills/$s" "$O/skills/"; printf '\n## Motor\nSe `.claude/motion-engine/` não existir no projeto, rode antes, na raiz dele: `bash "${CLAUDE_PLUGIN_ROOT}/install.sh"`.\n' >> "$O/skills/$s/SKILL.md"; done
for a in film-director cinematic-camera-director motion-architect quality-supervisor; do cp ".claude/agents/$a.md" "$O/agents/"; done
cat > "$O/install.sh" <<'I'
#!/usr/bin/env bash
# Copia o motor para o projeto atual (sem sobrescrever nada) e instala as dependências (~1,6 GB, isoladas).
set -euo pipefail; P=$(cd "$(dirname "$0")" && pwd); [ ! -e .claude/motion-engine ] || { echo "motor já existe em .claude/motion-engine"; exec bash .claude/motion-engine/setup.sh; }
mkdir -p .claude docs/studio/motion; cp -r "$P/motion-engine" .claude/motion-engine; [ -e docs/studio/motion/README.md ] || cp "$P/GUIA.md" docs/studio/motion/README.md
exec bash .claude/motion-engine/setup.sh
I
cat > "$O/.claude-plugin/plugin.json" <<'J'
{
  "name": "motion-master-studio",
  "version": "1.1.0",
  "description": "Estúdio de vídeo: do briefing ao mp4 renderizado, com 15 skills, 4 agentes (inclusive um diretor de câmera) e motor próprio (Blender, Three.js, câmera, hiper zoom em 4K, simulação, som e auditoria)."
}
J
echo "plugin em $O: $(find "$O" -type f | wc -l) arquivos, $(du -sh "$O" | cut -f1)"
