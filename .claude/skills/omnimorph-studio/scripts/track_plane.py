#!/usr/bin/env python3
"""Texto preso a uma superfície plana de FOTO ou VÍDEO real: rastreio planar, oclusão, relevo com paralaxe e pose da câmera.
  python track_plane.py quadros/ --quad "210,80;520,60;530,300;205,290" --aspect 1.6 --text ABRIL --mode engraved --out saida
  python track_plane.py quadros/ --quad ... --pose camera.json      # câmera para morph3d.py (letras 3D com sombra na filmagem)
--quad: 4 cantos, no 1º quadro, de um RETÂNGULO real da superfície (sup-esq, sup-dir, inf-dir, inf-esq).
Entrada: imagem, pasta de PNG/JPG ou vídeo. Precisa de opencv-python-headless. Limites: references/spatial-typography.md"""
import argparse, glob, json, math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import omnilib as ol
try:
    import cv2
except ImportError:
    sys.exit("falta OpenCV: pip install opencv-python-headless")


def frames(src):
    if os.path.isdir(src):
        for p in sorted(glob.glob(src + "/*.png") + glob.glob(src + "/*.jpg")):
            yield cv2.imread(p)
    elif src.lower().endswith((".png", ".jpg", ".jpeg", ".webp")):
        yield cv2.imread(src)
    else:
        c = cv2.VideoCapture(src)
        while True:
            ok, f = c.read()
            if not ok:
                break
            yield f


class Tracker:
    """Sempre contra o 1º quadro (não acumula deriva): prevê com a pose anterior, corrige com fluxo óptico, SIFT se perder."""
    def __init__(s, img, quad, grow=1.0):
        s.g0 = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        c = quad.mean(0)
        s.mask = np.zeros(s.g0.shape, np.uint8)
        cv2.fillConvexPoly(s.mask, np.int32(c + (quad - c) * grow), 255)
        s.p = cv2.goodFeaturesToTrack(s.g0, 900, 0.004, 6, mask=s.mask)
        if s.p is None or len(s.p) < 12:
            sys.exit("superfície sem textura suficiente para rastrear: amplie --grow, escolha outra região ou grave com marcadores")
        s.p = s.p.reshape(-1, 2).astype(np.float32)
        s.H, s.sift = np.eye(3), cv2.SIFT_create(1500)
        s.k0, s.d0 = s.sift.detectAndCompute(s.g0, s.mask)

    def flow(s, g, H):
        h, w = g.shape
        pred = cv2.warpPerspective(s.g0, H, (w, h))
        a = cv2.perspectiveTransform(s.p[None], H)[0].astype(np.float32)
        ok = (a[:, 0] > 4) & (a[:, 1] > 4) & (a[:, 0] < w - 5) & (a[:, 1] < h - 5)
        if ok.sum() < 8:
            return None, 0, 0
        b, st, _ = cv2.calcOpticalFlowPyrLK(pred, g, a[ok], None, winSize=(21, 21), maxLevel=3)
        r, st2, _ = cv2.calcOpticalFlowPyrLK(g, pred, b, None, winSize=(21, 21), maxLevel=3)
        good = (st[:, 0] > 0) & (st2[:, 0] > 0) & (np.linalg.norm(r - a[ok], axis=1) < 0.6)
        if good.sum() < 8:
            return None, 0, 0
        N, inl = cv2.findHomography(s.p[ok][good], b[good], cv2.RANSAC, 1.5)
        return N, 0 if inl is None else int(inl.sum()), int(ok.sum())

    def step(s, img):
        g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        N, n, seen = s.flow(g, s.H)
        if N is None or n < max(12, 0.25 * seen):
            k, d = s.sift.detectAndCompute(g, None)
            if d is not None and s.d0 is not None and len(d) > 8:
                m = [a for a, b in (q for q in cv2.BFMatcher().knnMatch(s.d0, d, 2) if len(q) == 2) if a.distance < 0.75 * b.distance]
                if len(m) >= 8:
                    M, _ = cv2.findHomography(np.float32([s.k0[q.queryIdx].pt for q in m]), np.float32([k[q.trainIdx].pt for q in m]), cv2.RANSAC, 2.5)
                    if M is not None:
                        N2, n2, seen2 = s.flow(g, M)
                        if N2 is not None and n2 > n:
                            N, n, seen = N2, n2, seen2
        if N is not None and n >= 8:
            N2, n2, seen2 = s.flow(g, N)  # segunda passada, já alinhada
            if N2 is not None and n2 >= n * 0.8:
                N, n, seen = N2, n2, seen2
            N = N / N[2, 2]
            if n >= 0.2 * seen:  # abaixo disso o encaixe pode ser do objeto que está na frente
                s.H = N
        return s.H.copy(), n, seen


def pose(Hp, K):
    """Hp: plano (unidades, y para baixo) -> imagem. Devolve R, t com o plano em z=0 e z>0 para dentro da parede."""
    M = np.linalg.inv(K) @ Hp
    k = 2 / (np.linalg.norm(M[:, 0]) + np.linalg.norm(M[:, 1]))
    if M[2, 2] * k < 0:
        k = -k
    R = np.stack([M[:, 0] * k, M[:, 1] * k, np.cross(M[:, 0] * k, M[:, 1] * k)], 1)
    U, _, V = np.linalg.svd(R)
    return U @ np.diag([1, 1, np.linalg.det(U @ V)]) @ V, M[:, 2] * k


def camera_key(R, t, f, size, facing):
    """Pose do plano -> quadro-chave de câmera de morph3d (superfície em at=[0,0,0], centro na origem)."""
    m = (lambda v: np.array([v[0], v[2], -v[1]])) if facing == "front" else (lambda v: np.array([v[0], -v[1], -v[2]]))
    C, fw, up = m(-R.T @ t), m(R.T @ np.array([0, 0, 1.0])), m(R.T @ np.array([0, -1.0, 0]))
    r0 = np.cross(fw, [0, 0, 1.0])
    r0 /= np.linalg.norm(r0) + 1e-12
    u0 = np.cross(r0, fw)
    roll = math.degrees(math.atan2(-up @ r0, up @ u0))
    dist = float(np.linalg.norm(t))
    return dict(pos=[round(float(v), 5) for v in C], target=[round(float(v), 5) for v in C + fw * dist], lens=round(f * 36 / max(size), 4), roll=round(roll, 4), fstop=64)


def layer(a, H, size):
    return cv2.warpPerspective(a, H, size, flags=cv2.INTER_AREA if np.linalg.det(H[:2, :2]) < 0.5 else cv2.INTER_LINEAR)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("source")
    ap.add_argument("--quad", required=True)
    ap.add_argument("--aspect", type=float, required=True, help="largura/altura real do retângulo")
    ap.add_argument("--text")
    ap.add_argument("--shape", help="logotipo em imagem, no lugar de --text")
    ap.add_argument("--font", default="/usr/share/fonts/opentype/inter/Inter-Bold.otf")
    ap.add_argument("--mode", default="painted", choices=["painted", "engraved", "embossed", "light"])
    ap.add_argument("--center", default="0.5,0.5", help="posição no retângulo, 0..1")
    ap.add_argument("--height", type=float, default=0.4, help="altura do texto / altura do retângulo")
    ap.add_argument("--depth", type=float, default=0.12, help="profundidade / altura do texto")
    ap.add_argument("--color", default="235,230,220")
    ap.add_argument("--wear", type=float, default=0.3)
    ap.add_argument("--light", default="-0.6,-0.7,0.6", help="direção PARA a luz, no plano: x direita, y baixo, z para fora")
    ap.add_argument("--lens", type=float, default=28, help="lente equivalente a 35 mm (28 = celular comum)")
    ap.add_argument("--grow", type=float, default=1.0, help="amplia a região rastreada em volta do retângulo")
    ap.add_argument("--no-occlusion", action="store_true")
    ap.add_argument("--window", default="", help="aparece entre a,b (0..1 do vídeo)")
    ap.add_argument("--out", default="tracked")
    ap.add_argument("--pose", help="grava a câmera reconstruída para morph3d.py")
    ap.add_argument("--facing", default="front", choices=["front", "up"])
    ap.add_argument("--fps", type=float, default=24)
    a = ap.parse_args()
    F = list(frames(a.source))
    if not F:
        sys.exit("nenhum quadro lido")
    h, w = F[0].shape[:2]
    quad = np.array([[float(v) for v in p.split(",")] for p in a.quad.split(";")], np.float32)
    PH = 2.0  # altura do retângulo em unidades de cena
    PW = PH * a.aspect
    plane = np.float32([[-PW / 2, -PH / 2], [PW / 2, -PH / 2], [PW / 2, PH / 2], [-PW / 2, PH / 2]])
    H0 = cv2.getPerspectiveTransform(plane, quad).astype(float)
    f = a.lens / 36 * max(w, h)
    K = np.array([[f, 0, w / 2], [0, f, h / 2], [0, 0, 1.0]])
    tr = Tracker(F[0], quad, a.grow)
    Hs, rep = [], []
    for i, im in enumerate(F):
        H, n, seen = (np.eye(3), len(tr.p), len(tr.p)) if i == 0 else tr.step(im)
        Hs.append(H)
        rep.append((i, n, seen))
    lost = [i for i, n, s in rep if n < max(12, 0.2 * s)]
    warn = []
    if lost:  # sem ver a parede, o melhor palpite é a trajetória dos vizinhos confiáveis
        good = [i for i in range(len(F)) if i not in lost]
        C = np.array([cv2.perspectiveTransform(quad[None], Hs[i])[0].ravel() for i in good])
        for i in lost:
            j = np.argsort(np.abs(np.array(good) - i))[:4]
            j = np.sort(j)
            x = np.array(good)[j]
            deg = 2 if x.min() < i < x.max() and len(x) >= 4 else 1 if x.min() < i < x.max() else 0
            c = np.array([np.polyval(np.polyfit(x - i, C[j, k], deg), 0) for k in range(8)], np.float32).reshape(4, 2)
            Hs[i] = cv2.getPerspectiveTransform(quad, c)
        run = max(len(q) for q in "".join("x" if i in lost else " " for i in range(len(F))).split())
        warn.append(f"superfície encoberta ou borrada em {len(lost)} quadros, interpolados: {lost[:12]}" + ("; trecho longo demais para confiar, corte ou refilme" if run > 8 else ""))
    if len(F) > 4:
        q = np.array([cv2.perspectiveTransform(quad[None], H)[0] for H in Hs])
        jit = np.abs(q[2:] - 2 * q[1:-1] + q[:-2]).max(2).mean(1)
        if np.percentile(jit, 95) > 1.5:
            warn.append(f"tremor de {np.percentile(jit, 95):.1f}px nos cantos (p95): pode ser câmera na mão ou erro de rastreio, confira a olho")
    else:
        jit = np.zeros(1)
    P = [pose(H @ H0, K) for H in Hs]
    sq = np.linalg.inv(K) @ H0
    bad = abs(np.linalg.norm(sq[:, 0]) / np.linalg.norm(sq[:, 1]) - 1)
    if bad > 0.05:
        warn.append(f"--lens ou --aspect incoerentes com o retângulo ({100 * bad:.0f}%): relevo e pose saem distorcidos")
    if a.pose:
        N = max(1, len(F) - 1)
        json.dump({"meta": {"fps": a.fps, "duration": round(len(F) / a.fps, 4), "resolution": [w, h]},
                   "camera": [{"t": round(i / N, 6), **camera_key(R, t, f, (w, h), a.facing)} for i, (R, t) in enumerate(P)],
                   "surfaces": [{"id": "plate", "size": [round(PW * 1.6, 3), round(PH * 1.6, 3)], "at": [0, 0, 0], "facing": a.facing, "catcher": True, "material": "<material parecido>", "texts": []}],
                   "look": {"plate": os.path.abspath(a.source), "floor": False}}, open(a.pose, "w"), indent=1, ensure_ascii=False)
    done = 0
    if a.text or a.shape:
        os.makedirs(a.out, exist_ok=True)
        m = ol.load_shape(a.shape or "glyph:" + a.text, a.font, 420)
        ys, xs = np.nonzero(m)
        m = np.pad(m[ys.min():ys.max() + 1, xs.min():xs.max() + 1], 60).astype(np.float32)
        k = a.height * PH / (m.shape[0] - 120)  # unidades por pixel da máscara
        cx, cy = (float(v) for v in a.center.split(","))
        A = np.array([[k, 0, (cx - 0.5) * PW - m.shape[1] / 2 * k], [0, k, (cy - 0.5) * PH - m.shape[0] / 2 * k], [0, 0, 1.0]])
        D = a.depth * a.height * PH
        L = np.array([float(v) for v in a.light.split(",")])
        L /= np.linalg.norm(L)
        col = np.array([float(v) for v in a.color.split(",")])[::-1] / 255
        blur = cv2.GaussianBlur(m, (0, 0), 3)
        gx, gy = cv2.Sobel(blur, cv2.CV_32F, 1, 0), cv2.Sobel(blur, cv2.CV_32F, 0, 1)
        g = np.sqrt(gx ** 2 + gy ** 2) + 1e-6
        nx, ny = -gx / g, -gy / g  # normal para fora da letra
        ref = F[0].astype(np.float32) / 255
        rect = np.linalg.inv(H0 @ A)  # textura da superfície vista de frente, no espaço da letra
        tex = cv2.warpPerspective(ref, rect, (m.shape[1], m.shape[0]), flags=cv2.INTER_AREA).mean(2)
        relief = tex / (cv2.GaussianBlur(tex, (0, 0), 25) + 1e-3) - 1
        wear = np.clip((relief / (relief.std() + 1e-4) + 1.6 - 2.2 * a.wear) / 0.9 + 0.5, 0, 1).astype(np.float32)
        occ_prev = None
        win = [float(v) for v in a.window.split(",")] if a.window else [-2, -1]
        SL = 16
        for i, im in enumerate(F):
            bg = im.astype(np.float32) / 255
            grow = float(ol.smooth((i / max(1, len(F) - 1) - win[0]) / (win[1] - win[0])))
            R, t = P[i]
            H1 = Hs[i] @ H0
            warp0 = cv2.warpPerspective(ref, Hs[i], (w, h))
            valid = cv2.warpPerspective(np.ones((h, w), np.float32), Hs[i], (w, h))
            size = (w, h)

            def at(z):  # homografia do plano paralelo a z (z>0 para dentro), ancorada na rastreada
                dz = np.zeros((3, 3))
                dz[:, 2] = K @ R[:, 2] * z
                s = (np.linalg.norm(np.linalg.inv(K) @ H1[:, 0]) + np.linalg.norm(np.linalg.inv(K) @ H1[:, 1])) / 2
                return (H1 + dz * s) @ A
            lum = bg.mean(2, keepdims=True)
            loc = cv2.GaussianBlur(lum, (0, 0), 12)[..., None]
            if a.mode == "painted":
                al = layer(m * wear, at(0), size)[..., None] * grow
                shade = np.clip(lum / max(float(np.median(tex)), 0.05), 0, 1.8)
                out = bg * (1 - al) + col * shade * al
            elif a.mode == "light":
                al = layer(cv2.GaussianBlur(m, (0, 0), 2.5), at(0), size)[..., None] * grow
                out = bg + (bg * 1.1 + 0.03) * col * al
            else:
                d = D * grow
                op = layer(m, at(0), size)
                if a.mode == "engraved":
                    floor, sh = op.copy(), np.zeros_like(op)
                    for j in range(1, SL + 1):
                        q = layer(m, at(d * j / SL), size)
                        floor = np.minimum(floor, q)
                    base = at(d)
                    for j in range(1, SL + 1):  # sombra da borda sobre o fundo
                        dx, dy = L[:2] / max(L[2], 0.15) * d * j / SL / k
                        sh = np.maximum(sh, 1 - layer(m, base @ np.array([[1, 0, -dx], [0, 1, -dy], [0, 0, 1.0]]), size))
                    wx, wy = layer(nx * (blur > 0.02), at(d / 2), size), layer(ny * (blur > 0.02), at(d / 2), size)
                    wall = np.clip(0.55 - 0.75 * (wx * L[0] + wy * L[1]), 0.12, 1.5)  # parede olha para dentro
                    sh = cv2.GaussianBlur(sh, (0, 0), 0.8)
                    s = floor * (0.92 - 0.5 * sh) + (1 - floor) * wall
                    rough = np.where(floor[..., None] > 0.5, bg, 0.5 * bg + 0.5 * loc)
                    out = bg * (1 - op[..., None]) + rough * s[..., None] * op[..., None]
                else:
                    body, top = np.zeros_like(op), layer(m, at(-d), size)
                    for j in range(SL + 1):
                        body = np.maximum(body, layer(m, at(-d * j / SL), size))
                    sh = np.zeros_like(op)
                    for j in range(1, SL + 1):
                        dx, dy = -L[:2] / max(L[2], 0.15) * d * j / SL / k
                        sh = np.maximum(sh, layer(blur, at(0) @ np.array([[1, 0, dx], [0, 1, dy], [0, 0, 1.0]]), size))
                    wx, wy = layer(nx * (blur > 0.02), at(-d / 2), size), layer(ny * (blur > 0.02), at(-d / 2), size)
                    wall = np.clip(0.5 + 0.75 * (wx * L[0] + wy * L[1]), 0.12, 1.4)
                    out = bg * (1 - 0.6 * (sh * (1 - body))[..., None])
                    face = bg if a.color == "match" else col * np.clip(lum / max(float(np.median(tex)), 0.05), 0, 1.8)
                    out = out * (1 - body[..., None]) + face * (top + (body - top).clip(0) * wall)[..., None] * 1.0
            # oclusão: o que difere da superfície esperada está na frente dela
            if not a.no_occlusion and i:
                gain = cv2.GaussianBlur(bg, (0, 0), 30) / (cv2.GaussianBlur(warp0, (0, 0), 30) + 1e-3)
                gain = np.clip(np.median(gain[valid > 0.9].reshape(-1, 3), 0) if (valid > 0.9).any() else 1, 0.5, 2)
                e = np.abs(cv2.GaussianBlur(bg, (0, 0), 1.2) - cv2.GaussianBlur(warp0 * gain, (0, 0), 1.2)).max(2) * (valid > 0.9)
                # sombra escurece mas mantém o desenho da parede; objeto troca o desenho ou a cor
                g1, g2 = bg.mean(2), warp0.mean(2)
                G = lambda v: cv2.GaussianBlur(v, (0, 0), 5)
                m1, m2 = G(g1), G(g2)
                ncc = (G(g1 * g2) - m1 * m2) / np.sqrt(np.maximum((G(g1 * g1) - m1 ** 2) * (G(g2 * g2) - m2 ** 2), 1e-10))
                hue = np.abs(cv2.GaussianBlur(bg / (g1[..., None] + 0.02) - warp0 / (g2[..., None] + 0.02), (0, 0), 1.5)).max(2)
                shadow = (ncc > 0.55) & (hue < 0.3) & (g1 < g2 * 1.1)
                o = ((e > max(0.07, 3.5 * float(np.median(e)))) & ~shadow).astype(np.uint8)
                o = cv2.morphologyEx(cv2.morphologyEx(o, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)), cv2.MORPH_CLOSE, np.ones((13, 13), np.uint8))
                nlab, lab, st, _ = cv2.connectedComponentsWithStats(o)
                for c in range(1, nlab):
                    if st[c, 4] < w * h * 0.0015:
                        o[lab == c] = 0
                oc = cv2.GaussianBlur(o.astype(np.float32), (0, 0), 0.9)[..., None]
                out = out * (1 - oc) + bg * oc
                done = max(done, float(o.mean()))
            cv2.imwrite(f"{a.out}/{i:05d}.png", np.uint8(np.clip(out, 0, 1) * 255 + 0.5))
    inl = [n / max(1, s) for _, n, s in rep]
    print(json.dumps({"quadros": len(F), "pontos": len(tr.p), "inliers_%": {"min": round(100 * min(inl)), "medio": round(100 * float(np.mean(inl)))}, "tremor_px_p95": round(float(np.percentile(jit, 95)), 2),
                      "oclusao_max_%": round(100 * done, 1), "avisos": warn}, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
