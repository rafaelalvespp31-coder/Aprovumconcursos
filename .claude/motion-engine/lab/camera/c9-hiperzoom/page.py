"""C9 · A página em três densidades: inteira (36 px/mm), linha (110 px/mm) e palavra (330 px/mm).
As três saem do mesmo desenho; a trama de fibras decide onde a tinta e o lápis pegam. Nada é ampliado."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); from _cam import *; import cv2, json; from PIL import Image, ImageDraw, ImageFont
SLUG = 'c9-hiperzoom'; PW, PH = 160., 235.; ML, MR, MT = 20., 17., 24.; EM = 3.75; LEAD = 5.35; SER = '/usr/share/fonts/truetype/liberation/LiberationSerif-%s.ttf'
F = lambda px, w='Regular': ImageFont.truetype(SER % w, px); REF = {w: F(1000, w) for w in ('Regular', 'Bold', 'Italic')}; wid = lambda s, em, w='Regular': REF[w].getlength(s) * em / 1000
LEFT = [('c', 'TÍTULO II', 3.9, 'Bold'), ('c', 'Dos Direitos e Garantias Fundamentais', 3.9, 'Bold'), ('s', 3), ('c', 'CAPÍTULO I', 3.5, 'Regular'), ('c', 'DOS DIREITOS E DEVERES INDIVIDUAIS E COLETIVOS', 3.3, 'Regular'), ('s', 5),
 ('p', 'Art. 5º Todos são iguais perante a lei, sem distinção de qualquer natureza, garantindo-se aos brasileiros e aos estrangeiros residentes no País a inviolabilidade do direito à vida, à liberdade, à igualdade, à segurança e à propriedade, nos termos seguintes:'),
 ('p', 'I - homens e mulheres são iguais em direitos e obrigações, nos termos desta Constituição;'), ('p', 'II - ninguém será obrigado a fazer ou deixar de fazer alguma coisa senão em virtude de lei;'), ('p', 'III - ninguém será submetido a tortura nem a tratamento desumano ou degradante;'),
 ('p', 'IV - é livre a manifestação do pensamento, sendo vedado o anonimato;'), ('p', 'V - é assegurado o direito de resposta, proporcional ao agravo, além da indenização por dano material, moral ou à imagem;'),
 ('p', 'VI - é inviolável a liberdade de consciência e de crença, sendo assegurado o livre exercício dos cultos religiosos e garantida, na forma da lei, a proteção aos locais de culto e a suas liturgias;'),
 ('p', 'VII - é assegurada, nos termos da lei, a prestação de assistência religiosa nas entidades civis e militares de internação coletiva;'), ('p', 'VIII - ninguém será privado de direitos por motivo de crença religiosa ou de convicção filosófica ou política, salvo se as invocar para eximir-se de obrigação legal a todos imposta e recusar-se a cumprir prestação alternativa, fixada em lei;'), ('p', 'IX - é livre a expressão da atividade intelectual, artística, científica e de comunicação, independentemente de censura ou licença;'), ('p', 'X - são invioláveis a intimidade, a vida privada, a honra e a imagem das pessoas, assegurado o direito a indenização pelo dano material ou moral decorrente de sua violação;')]
RIGHT = [('p', 'XI - a casa é asilo inviolável do indivíduo, ninguém nela podendo penetrar sem consentimento do morador, salvo em caso de flagrante delito ou desastre, ou para prestar socorro, ou, durante o dia, por determinação judicial;'), ('p', 'XII - é inviolável o sigilo da correspondência e das comunicações telegráficas, de dados e das comunicações telefônicas, salvo, no último caso, por ordem judicial, nas hipóteses e na forma que a lei estabelecer para fins de investigação criminal ou instrução processual penal;'), ('p', 'XIII - é livre o exercício de qualquer trabalho, ofício ou profissão, atendidas as qualificações profissionais que a lei estabelecer;'), ('p', 'XIV - é assegurado a todos o acesso à informação e resguardado o sigilo da fonte, quando necessário ao exercício profissional;'), ('p', 'XV - é livre a locomoção no território nacional em tempo de paz, podendo qualquer pessoa, nos termos da lei, nele entrar, permanecer ou dele sair com seus bens;'), ('p', 'XVI - todos podem reunir-se pacificamente, sem armas, em locais abertos ao público, independentemente de autorização, desde que não frustrem outra reunião anteriormente convocada para o mesmo local, sendo apenas exigido prévio aviso à autoridade competente;'), ('p', 'XVII - é plena a liberdade de associação para fins lícitos, vedada a de caráter paramilitar;'), ('p', 'XVIII - a criação de associações e, na forma da lei, a de cooperativas independem de autorização, sendo vedada a interferência estatal em seu funcionamento;'), ('p', 'XIX - as associações só poderão ser compulsoriamente dissolvidas ou ter suas atividades suspensas por decisão judicial, exigindo-se, no primeiro caso, o trânsito em julgado;'), ('p', 'XX - ninguém poderá ser compelido a associar-se ou a permanecer associado;')]
def layout(items, ml, mr):
    """-> [(palavra, x, y_base, em, peso)] em mm; justificado, com recuo de parágrafo."""
    out, y, W = [], MT + 6, PW - ml - mr
    for it in items:
        if it[0] == 's': y += it[1]; continue
        if it[0] == 'c': out.append((it[1], ml + (W - wid(it[1], it[2], it[3])) / 2, y, it[2], it[3])); y += LEAD + .6; continue
        line, ind = [], 6.; ws = it[1].split(' ')
        def flush(line, ind, last):
            free = W - ind - sum(wid(w, EM) for w in line); gap = wid(' ', EM) if last else free / max(len(line) - 1, 1); x = ml + ind
            for w in line: out.append((w, x, y, EM, 'Regular')); x += wid(w, EM) + gap
        for w in ws:
            if line and sum(wid(q, EM) for q in line) + wid(w, EM) + len(line) * wid(' ', EM) * .92 > W - ind: flush(line, ind, False); y += LEAD; line, ind = [], 0.
            line.append(w)
        flush(line, ind, True); y += LEAD + 1.1
    return out
LL = layout(LEFT, ML, MR); LR = layout(RIGHT, MR, ML); w0 = next(w for w in LL if w[0] == 'iguais'); WX, WB = w0[1] + wid('iguais', EM) / 2, w0[2]; WY = WB - .27 * EM + .22                 # centro óptico da palavra com o traço
def cover(words, x0, y0, w, h, ppm, head, num):
    im = Image.new('L', (round(w * ppm), round(h * ppm)), 0); g = ImageDraw.Draw(im); L = list(words) + [(head, (PW - wid(head, 2.9, 'Italic')) / 2, 15.5, 2.9, 'Italic'), (num, (PW - wid(num, 3.1)) / 2, PH - 12, 3.1, 'Regular')]
    for s, x, y, em, wt in L:
        if x - x0 < w + 5 and x + 130 > x0 and -8 < y - y0 < h + 8: g.text(((x - x0) * ppm, (y - y0) * ppm), s, fill=255, font=F(em * ppm, wt), anchor='ls')
    return np.asarray(im, np.float32) / 255
def pencil(x0, y0, w, h, ppm):
    """Pressão do lápis (0-1) sob a palavra: dois passes à mão."""
    n, m = round(h * ppm), round(w * ppm); X = x0 + (np.arange(m, dtype=np.float32) + .5) / ppm; Y = y0 + (np.arange(n, dtype=np.float32) + .5) / ppm; a, b = w0[1] - .9, w0[1] + wid('iguais', EM) + 1.1; o = np.zeros((n, m), np.float32)
    for k, (c, wd, ph, p) in enumerate(((1.30, .30, 0, 1.), (1.44, .24, 2., .85))):
        u = (X - a) / (b - a); cy = WB + c + .09 * np.sin(u * 5 + ph) - .16 * u + .03 * np.sin(u * 23 + ph * 3); ends = np.clip((X - a - .25 * k) / .35, 0, 1) * np.clip((b - .5 * k - X) / .7, 0, 1); hw = wd * (.8 + .2 * np.sin(u * 7 + ph)); d = np.abs(Y[:, None] - cy[None]) / hw[None]; o = np.maximum(o, np.clip(1.25 - d, 0, 1) ** .7 * np.clip(ends * 3, 0, 1)[None] * p)
    return np.clip(o, 0, 1)
FX, FY, FW, FH, FP = WX - 13, WY - 8, 26., 16., 330                    # recorte da palavra
def fibers(seed=4):
    """Relevo do papel: dezenas de milhares de fibras de celulose sobrepostas, cada uma um tubo de 14 a 34 micrômetros."""
    r = np.random.default_rng(seed); h, w = round(FH * FP), round(FW * FP); H = np.full((h, w), 40, np.uint8); N = 34000; sh = 4
    for i in range(N):
        L = r.uniform(.5, 2.4) * FP; a = r.normal(.15, .75) + (np.pi if r.random() < .5 else 0); k = r.normal(0, 1.1) / L; n = 9; th = a + np.cumsum(np.r_[0, np.full(n - 1, k * L / n) + r.normal(0, .07, n - 1)]); p = np.array([r.uniform(-.05, 1.05) * w, r.uniform(-.05, 1.05) * h]) + np.cumsum(np.c_[np.cos(th), np.sin(th)] * L / n, 0); q = [(p * 2 ** sh).astype(np.int32)]
        wd = r.uniform(.014, .034) * FP; b = 55 + 150 * (i / N) ** 1.0 + r.normal(0, 16)
        for f, g in ((1., -34), (.72, -8), (.4, 10)): cv2.polylines(H, q, False, float(np.clip(b + g, 0, 255)), max(1, round(wd * f)), cv2.LINE_AA, sh)
    return cv2.GaussianBlur(H, (0, 0), 1.1).astype(np.float32) / 255
def tile(H, x0, y0, w, h, ppm):
    """Mesma trama, reamostrada e espelhada para cobrir áreas maiores; no recorte da palavra coincide com o original."""
    t = cv2.resize(H, (round(FW * ppm), round(FH * ppm)), interpolation=cv2.INTER_AREA); th, tw = t.shape; f = lambda i, n: np.where((i // n) % 2 == 0, i % n, n - 1 - i % n); X = np.round((x0 - FX) * ppm).astype(int) + np.arange(round(w * ppm)); Y = np.round((y0 - FY) * ppm).astype(int) + np.arange(round(h * ppm)); return t[f(Y, th)][:, f(X, tw)]
def ink(words, x0, y0, w, h, ppm, H, head, num, pen=True):
    ss = lambda e0, e1, x: (lambda q: q * q * (3 - 2 * q))(np.clip((x - e0) / (e1 - e0), 0, 1)); T = tile(H, x0, y0, w, h, ppm); sd = np.std(T) / np.std(H); Z = (T - T.mean()) / max(np.std(H), 1e-6); c = cover(words, x0, y0, w, h, ppm, head, num); s = .011 * ppm
    if s > .5: c = cv2.GaussianBlur(c, (0, 0), s); c = ss(.30, .70, c + .085 * Z) * (.90 + .10 * ss(-1.9, -.9, Z))           # a tinta escorre pelas fibras e falha nos vales
    paper = np.array([.795, .765, .690], np.float32) * (1 + .055 * Z[..., None]); o = paper * (1 - c[..., None]) + np.array([.020, .019, .024], np.float32) * (1 + .25 * np.clip(Z, -1, 2))[..., None] * c[..., None]
    if pen: q = pencil(x0, y0, w, h, ppm); k = ss(-.35, .35, Z + 3.1 * (q - .42)) * (q > .01) * .93; k = k * sd + (1 - sd) * np.clip(q * 1.25 - .1, 0, 1) * .80; o = o * (1 - k[..., None]) + np.array([.46, .010, .010], np.float32) * (1 + .20 * np.clip(Z, -2, 2))[..., None] * k[..., None]
    return np.clip(o, 0, 1), T
def save(path, a): cv2.imwrite(path, np.clip(np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-9) ** (1 / 2.4) - .055)[..., ::-1] * 255 + .5, 0, 255).astype(np.uint8), [cv2.IMWRITE_PNG_COMPRESSION, 1])
MX, MY, MW, MH, MP = max(0, WX - 52), WY - 30, 108., 62., 110
if __name__ == '__main__':
    import time; t0 = time.time(); w = work(SLUG); os.makedirs(w + '/tex', exist_ok=True); H = fibers(); print('fibras', round(time.time() - t0, 1), 's')
    if 'paginas' not in sys.argv:                                        # 'paginas' refaz só as páginas inteiras
        a, T = ink(LL, FX, FY, FW, FH, FP, H, 'Constituição da República Federativa do Brasil', '4'); save(w + '/tex/word.png', a); cv2.imwrite(w + '/tex/word_h.png', (T * 65535).astype(np.uint16)); del a
        a, T = ink(LL, MX, MY, MW, MH, MP, H, 'Constituição da República Federativa do Brasil', '4'); save(w + '/tex/line.png', a); cv2.imwrite(w + '/tex/line_h.png', (T * 65535).astype(np.uint16)); del a
    for n, ww, num, pen in (('left', LL, '4', True), ('right', LR, '5', False)): save(f'{w}/tex/{n}.png', ink(ww, 0, 0, PW, PH, 36, H, 'Constituição da República Federativa do Brasil', num, pen)[0])
    json.dump(dict(WX=WX, WY=WY, word=[FX, FY, FW, FH], line=[MX, MY, MW, MH], page=[PW, PH], largura_palavra=wid('iguais', EM)), open(w + '/tex/meta.json', 'w')); print('pronto', round(time.time() - t0, 1), 's', dict(WX=round(WX, 2), WY=round(WY, 2), larg=round(wid('iguais', EM), 2)), 'fim do texto', LL[-1][2], LR[-1][2])
