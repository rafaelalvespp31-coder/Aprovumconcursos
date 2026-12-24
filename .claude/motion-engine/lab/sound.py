"""Trilhas do laboratório. Cada uma tem material sonoro próprio e lê os tempos da própria simulação quando existem.
uso: sound.py 01 [02 ...]  ->  .work/<id>/audio.wav   (o 10 não entra: a imagem dele É o áudio)"""
from _common import *; import json, numpy as np; from synth import *
def s01():
    """Madeira: um toque por dominó, no quadro exato em que ele cai; afinação sobe até o fechamento do ✓."""
    fell = json.load(open(work('01')+'/fell.json')); D = 132/24; m = Mix(D); n = len(fell)
    m.add(sweep_noise(1.0, 200, 700, seed=1), .1, .12, bus='amb').add(wood(300, 5), 27/24, .7, bus='fx')
    for i, f in enumerate(fell): m.add(wood(330*2**(i/n*1.0), i), (f-3)/24, .34+.25*i/n, pan=-.5+1.1*i/n, bus='fx')
    t = fell[-1]/24+.12; m.add(impact(62, 1.0, .1, 3), t, .55, bus='fx'); [m.add(modal([f, f*2.76], [.9, .3], d=1.7), t+.02+k*.05, .20, bus='fx') for k, f in enumerate((392, 587.3, 784))]
    m.reverb('fx', 1.1, .22); return m
def s02():
    """Sala: relógio, ar noturno e um grave que sobe sem nunca chegar (Shepard), em laço de 4 s."""
    D = 8; T = np.arange(D*SR)/SR; m = Mix(D); x = np.zeros(len(T))
    for k in range(8):
        u = (k+T/4) % 8; f = 32.7*2**u; x += np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-((u-3.2)/1.35)**2)
    m.add(norm(x), 0, .42, bus='tom'); [m.add(tick(2300 if k % 2 else 1900, k), k*.5+.02, .32, pan=.35*np.cos(k*np.pi/8), bus='rel') for k in range(16)]
    for c in (3.75, 7.75): m.add(sweep_noise(1.5, 250, 1300, seed=int(c), peak=.55), c-.8, .34, pan=-.7, pan_to=.7, bus='ar')
    m.reverb('rel', 1.4, .35).reverb('ar', 1., .2); return m
def s03():
    """Memória: um acorde que perde parciais conforme a palavra perde área; o brilho segue os dados da simulação."""
    L = np.array(json.load(open(work('03')+'/live.json'))); D = len(L)/24; m = Mix(D); T = np.arange(int(D*SR))/SR; lv = np.interp(T*24, np.arange(len(L)), L); x = np.zeros(len(T))
    for i, f in enumerate((146.8, 220, 293.7, 370, 440, 587.3, 740, 880)): x += np.sin(2*np.pi*f*T+i)*np.clip((lv-i*.11)*3, 0, 1)/(1+i*.45)*(1+.15*np.sin(2*np.pi*(.3+.07*i)*T))
    m.add(norm(x*np.minimum(1, T/.4)*np.minimum(1, (D-T)/.9)), 0, .5, bus='tom'); m.add(texture(2., 1800, 7000, 60, .012, 3), .3, .10, bus='fx')
    for i, r in enumerate((2.2, 4.4, 6.7)): m.add(modal([293.7*2**(i*5/12), 293.7*2**(i*5/12)*3.9], [1.1, .2], d=2.), r, .5, pan=(-.4, 0, .4)[i], bus='fx')
    m.reverb('fx', 2., .3); return m
def s04():
    """Perfume: líquido e ar em reverso (o tempo corre ao contrário), depois vidro e o clique da tampa."""
    D = 5; m = Mix(D); d = 3.1; b = texture(d, 250, 2400, 90, .05, 4)*np.linspace(1, .05, int(d*SR))**1.3; r = rng(5); dr = np.zeros(int(d*SR))
    for _ in range(46):
        at = r.uniform(0, 1)**1.7*(d-.2); f = r.uniform(380, 1500); t = np.arange(int(.09*SR))/SR; g = np.sin(2*np.pi*(f*t+f*3.2*t*t))*np.exp(-t*48); i = int(at*SR); dr[i:i+len(g)] += g*r.uniform(.2, 1)
    m.add(norm(b)[::-1], 0, .34, bus='liq').add(norm(dr)[::-1], 0, .40, pan=-.4, pan_to=.2, bus='liq').add(riser(3.1, 55, 165, 2), 0, .22, bus='amb'); m.add(glass(1320, 1.8, 2), 3.12, .26, bus='fx'); m.add(pad([110, 164.8, 246.9], 2.6, 3, 900, .8), 2.4, .15, bus='amb')
    m.add(sweep_noise(.9, 500, 1500, seed=8, peak=.8), 3.3, .10, bus='fx').add(modal([950, 2300, 4100], [.02, .012, .008], d=.2), 4.29, .55, bus='fx').add(impact(95, .4, .2, 3), 4.29, .28, bus='fx'); m.reverb('fx', 1.8, .3).reverb('liq', .9, .15); return m
def s05():
    """Prensa: motor hidráulico, esmagamento granular, tensão e a abertura em vidro."""
    D = 5; m = Mix(D); T = np.arange(int(3.3*SR))/SR; hum = np.sign(np.sin(2*np.pi*48*T))*.4+np.sin(2*np.pi*96.6*T)+.4*np.sin(2*np.pi*193*T); hum = low(hum, 420)*np.minimum(1, T/.4)*np.minimum(1, (3.3-T)/.3); m.add(norm(hum), .2, .26, bus='mec')
    m.add(impact(44, 1.4, .8, 1), 35/24, .85, bus='fx').add(texture(1.2, 500, 6500, 130, .018, 2)*np.linspace(1, .1, int(1.2*SR)), 35/24, .5, bus='fx').add(riser(1.75, 60, 420, 3), 1.6, .5, bus='mec'); m.add(sweep_noise(1., 900, 180, seed=4, peak=.2), 80/24, .30, bus='fx')
    for k, f in enumerate((1174.7, 1760, 2349.3, 2793.8)): m.add(glass(f, 1.6, k), 80/24+.05+k*.09, .30-.04*k, pan=(-.5, .5, -.2, .3)[k], bus='vid')
    m.reverb('vid', 2.4, .5).reverb('fx', 1., .18).duck('mec', 'fx', .35); return m
def s06():
    """Anamorfose: intervalo dissonante (ERRO), enxame de toques no voo, resolução consonante (ACERTO)."""
    D = 7; m = Mix(D); r = rng(3); m.add(pad([98, 103.8, 146.8], 2.6, 1, 700, .3), 0, .30, bus='amb'); m.add(sweep_noise(3.9, 180, 1500, seed=2, peak=.5), 1.0, .40, pan=-.8, pan_to=.8, bus='fx')
    for t in np.sort(np.clip(r.normal(2.95, .75, 110), 1.1, 4.88)): m.add(tick(r.uniform(1500, 4200), int(t*1000)), t, .10+.10*np.exp(-((t-4.7)/.3)**2), pan=r.uniform(-.9, .9), bus='pec')
    m.add(impact(73, 1.3, .3, 5), 4.84, .6, bus='fx').add(pad([98, 146.8, 196, 246.9], 2.2, 7, 1500, .06), 4.8, .42, bus='amb'); m.reverb('pec', 1.2, .4).reverb('fx', 1.3, .2); return m
def s07():
    """Seda: só tecido, ar e o assentamento; o silêncio depois da queda é parte da ideia."""
    D = 110/24; m = Mix(D); fall = texture(1.9, 700, 6000, 260, .03, 1); u = np.linspace(0, 1, len(fall)); m.add(fall*np.sin(np.pi*u**.6)**1.5, .05, .42, pan=-.3, pan_to=.2, bus='pano'); m.add(sweep_noise(1.0, 900, 220, seed=3, peak=.55), .1, .42, bus='pano')
    m.add(impact(58, .8, .03, 2), .62, .5, bus='fx').add(texture(1.6, 400, 3000, 60, .05, 6)*np.linspace(1, 0, int(1.6*SR)), 1.2, .16, pan=.3, bus='pano'); m.add(pad([73.4, 110, 146.8], 3., 4, 520, 1.4), 1.5, .22, bus='amb'); m.reverb('pano', 1.6, .3).reverb('fx', 1.8, .3); return m
def s08():
    """Papel: rasgo leve e um pouso afinado por palavra (cinco direitos, escala pentatônica)."""
    D = 5; m = Mix(D); m.add(low(rng(1).standard_normal(int(D*SR)), 380)*.5, 0, .05, bus='amb')
    for i, (t0, p) in enumerate(((26, -.5), (36, 0), (46, .5), (56, -.25), (66, .4))):
        t = t0/24; m.add(texture(.35, 1500, 8000, 160, .008, i)*np.hanning(int(.35*SR)), t, .30, pan=p, bus='fx').add(sweep_noise(.9, 350, 1100, seed=i, peak=.6), t+.2, .15, pan=p, bus='fx').add(wood(196*2**((0, 2, 4, 7, 9)[i]/12), i), t+31/24, .5, pan=p, bus='fx').add(modal([392*2**((0, 2, 4, 7, 9)[i]/12)], [.7], d=1.2), t+31/24, .16, pan=p, bus='fx')
    m.reverb('fx', 1.2, .24); return m
def s09():
    """Interface: gota, leitura por linha, captura da palavra, quatro divisões, três eliminações descendentes, confirmação."""
    D = 8.4; m = Mix(D); drop = lambda f, k=1.: (lambda t: norm(np.sin(2*np.pi*(f*t+k*f*2.2*t*t))*np.exp(-t*26)))(np.arange(int(.2*SR))/SR); m.add(drop(420), .1, .4, bus='ui')
    for i, t in enumerate((.36, .88, 1.34, 1.78)): m.add(sweep_noise(.36, 900, 2600, seed=i), t-.05, .12, pan=.5, pan_to=-.5, bus='ui')
    m.add(impact(82, .6, .1, 1), 2.88, .5, bus='ui').add(drop(660, .6), 2.86, .5, bus='ui'); [m.add(drop(330*2**(i*3/12)), 3.6+i*.12, .34, pan=(-.4, .4, -.2, .2)[i], bus='ui') for i in range(4)]
    [m.add(drop(520*2**(-i*2/12), -.32), 5.8+i*.28, .34, pan=-.2, bus='ui') for i in range(3)]; [m.add(modal([f, f*2.01], [.5, .2], d=1.2), 7.0+k*.09, .32, bus='ui') for k, f in enumerate((523.3, 784))]; m.add(pad([130.8, 196, 261.6], D, 2, 600, 1.2), 0, .09, bus='amb'); m.reverb('ui', .9, .2); return m
for k in sys.argv[1:]: globals()['s'+k]().export(work(k)+'/audio.wav')
