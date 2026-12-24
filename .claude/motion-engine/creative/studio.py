#!/usr/bin/env python3
"""Memória criativa e portões de decisão do estúdio.
  studio.py memory [termo]           histórico (consultar ANTES de conceber)
  studio.py patterns                 técnicas, câmeras e paletas repetidas
  studio.py add registro.json        registra um projeto (valida os campos)
  studio.py concept conceito.json    valida divergência e calcula a seleção
  studio.py gate scorecard.json      aplica a nota mínima 8,5 e exige evidência"""
import collections, json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); LEDGER = os.path.join(HERE, 'ledger.jsonl')
FAMILIES = {'transformacao-fisica', 'metamorfose', 'escala', 'dimensao', 'travessia-espacial', 'interacao-objetos', 'tipografia-narrativa',
            'fluido', 'deformacao', 'composicao-impossivel', 'perspectiva', 'camera-experimental', 'hibrido', 'procedural', 'som-imagem'}
CRITERIA = {'originalidade': 2, 'coerencia_narrativa': 2, 'impacto_visual': 1.5, 'sofisticacao': 1, 'viabilidade_tecnica': 1, 'clareza': 1.5, 'continuidade': 1, 'surpresa': 1.5}
DIMS = ['originalidade', 'direcao_de_arte', 'cinematografia', 'transicoes', 'tipografia', 'animacao', 'iluminacao', 'sound_design', 'composicao', 'clareza_narrativa', 'qualidade_tecnica', 'consistencia_visual']
FIELDS = ['projeto', 'data', 'segmento', 'conceito', 'familia', 'tecnica', 'camera', 'transicoes', 'tipografia', 'paleta', 'som', 'resultado', 'problemas', 'aprovadas', 'reprovadas']
def ledger(): return [json.loads(l) for l in open(LEDGER, encoding='utf8') if l.strip()] if os.path.exists(LEDGER) else []
def die(errs):
    print('REPROVADO'); [print(' -', e) for e in errs]; sys.exit(1)

def memory(term=''):
    for e in ledger():
        if term.lower() in json.dumps(e, ensure_ascii=False).lower():
            print(f"[{e['projeto']}] {e['conceito']}\n  técnica: {e['tecnica']} | câmera: {e['camera']} | paleta: {e['paleta']}\n  aprovadas: {'; '.join(e['aprovadas'])}\n  reprovadas: {'; '.join(e['reprovadas'])}\n  render: {e['resultado']}")

def patterns():
    L = ledger(); print(len(L), 'projetos')
    for k in ('familia', 'camera', 'tipografia', 'paleta', 'segmento'):
        c = collections.Counter(str(e[k]) for e in L); rep = [(v, n) for v, n in c.most_common() if n > 1]
        print(f'{k}:', '; '.join(f'{v} ×{n}' for v, n in rep) or 'sem repetição')

def add(path):
    e = json.load(open(path, encoding='utf8')); miss = [f for f in FIELDS if f not in e]
    if miss: die([f'campo ausente: {m}' for m in miss])
    if e['familia'] not in FAMILIES: die([f"família desconhecida: {e['familia']} (use {sorted(FAMILIES)})"])
    if any(x['projeto'] == e['projeto'] for x in ledger()): die(['projeto já registrado'])
    open(LEDGER, 'a', encoding='utf8').write(json.dumps(e, ensure_ascii=False) + '\n'); print('registrado:', e['projeto'])

def concept(path):
    """{"sequencia","mensagem","emocao","propostas":[{"nome","ideia","familia","por_que_este_conteudo","notas":{...}}],"justificativa_reuso"?}"""
    c = json.load(open(path, encoding='utf8')); P = c['propostas']; err = []
    if len(P) < 5: err.append(f'{len(P)} propostas; mínimo 5')
    bad = {p['familia'] for p in P} - FAMILIES
    if bad: err.append(f'famílias desconhecidas: {bad}')
    if len({p['familia'] for p in P}) < min(5, len(P)): err.append('propostas da mesma família: são variações, não conceitos distintos')
    for p in P:
        if len(p.get('por_que_este_conteudo', '')) < 30: err.append(f"{p['nome']}: falta explicar por que nasce DESTE conteúdo")
        m = set(CRITERIA) - set(p.get('notas', {}))
        if m: err.append(f"{p['nome']}: notas ausentes {sorted(m)}")
    if err: die(err)
    score = lambda p: sum(p['notas'][k] * w for k, w in CRITERIA.items()) / sum(CRITERIA.values())
    R = sorted(P, key=score, reverse=True)
    for p in R:
        fatal = [k for k in ('coerencia_narrativa', 'clareza', 'viabilidade_tecnica') if p['notas'][k] < 5]
        print(f"{score(p):.2f}  {p['nome']} [{p['familia']}]" + (f'  ELIMINADA: {fatal}' if fatal else '')); p['_x'] = bool(fatal)
    ok = [p for p in R if not p['_x']]
    if not ok: die(['nenhuma proposta viável: volte à divergência'])
    recent = [e['projeto'] for e in ledger()[-5:] if e['familia'] == ok[0]['familia']]
    if recent and not c.get('justificativa_reuso'): print(f"AVISO: a família '{ok[0]['familia']}' foi usada em {recent}. Preencha justificativa_reuso ou escolha outra.")
    print('ESCOLHIDA:', ok[0]['nome'])

def gate(path):
    """{"projeto","avaliador":"auto|independente|cliente","dimensoes":{dim:{"nota":0-10|null,"evidencia":["arquivo ou medida"],"obs"}}}"""
    s = json.load(open(path, encoding='utf8')); D = s['dimensoes']; err = []; val = {}; nv = []; base = os.path.dirname(os.path.abspath(path))
    for d in DIMS:
        x = D.get(d)
        if x is None: err.append(f'dimensão ausente: {d}'); continue
        if x.get('nota') is None: nv.append(d); continue
        ev = x.get('evidencia') or []
        if not ev: err.append(f'{d}: nota sem evidência'); continue
        for f in ev:
            if f.startswith('arquivo:') and not os.path.exists(os.path.join(base, f[8:])): err.append(f'{d}: evidência inexistente {f[8:]}')
        val[d] = x['nota']
    if err: die(err)
    media = sum(val.values()) / len(val); low = {d: n for d, n in val.items() if n < 8.5}
    print(f"{s['projeto']}: média {media:.2f} em {len(val)}/12 dimensões | avaliador: {s['avaliador']}")
    if nv: print('NÃO VALIDADAS:', ', '.join(nv))
    if low: print('ABAIXO DE 8,5 (corrigir e renderizar de novo):', low); sys.exit(1)
    print('APROVADO INTERNAMENTE' + (' (provisório: falta avaliação independente)' if s['avaliador'] == 'auto' else '') + (' com ressalvas de validação' if nv else ''))

if __name__ == '__main__':
    cmds = dict(memory=memory, patterns=patterns, add=add, concept=concept, gate=gate)
    if len(sys.argv) < 2 or sys.argv[1] not in cmds: print(__doc__); sys.exit(1)
    cmds[sys.argv[1]](*sys.argv[2:])
