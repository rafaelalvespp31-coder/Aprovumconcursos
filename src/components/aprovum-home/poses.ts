/**
 * Coreografia da home APROVUM: poses dos atores 3D em cada keyframe de rolagem.
 *
 * Keyframes (índice = momento da rolagem):
 *   0 HERO · 1 CONCURSOS · 2 PREPARAÇÃO · 3 MENTOR (esfera) · 4 MENTOR (painel)
 * Unidades de cada pose:
 *   x, y  → fração da largura / da altura da tela, a partir do centro (y positivo sobe)
 *   w     → largura do plano como fração da largura da tela
 *   z     → profundidade em unidades de mundo (negativo = mais longe da câmera)
 *   rx, ry, rz → rotação em graus
 *   o     → opacidade (0 a 1)
 */
export type Pose = { x: number; y: number; z: number; w: number; rx: number; ry: number; rz: number; o: number };
export type LayoutKind = "wide" | "tall";
export const KEYFRAMES = 5;

export type ActorId = "hero" | "concursos" | "painelA" | "painelB" | "materias" | "questoes" | "esfera" | "mentor" | "orbita";

/** Proporção (largura/altura) de cada plano e teto de altura (fração da altura da tela) no layout largo. */
export const ACTORS: Record<ActorId, { aspect: number; cap?: number }> = {
  hero: { aspect: 1536 / 1024, cap: 0.92 },
  concursos: { aspect: 1672 / 941, cap: 0.7 },
  painelA: { aspect: 760 / 262 },
  painelB: { aspect: 760 / 262 },
  materias: { aspect: 1672 / 941, cap: 0.5 },
  questoes: { aspect: 1672 / 941, cap: 0.5 },
  esfera: { aspect: 1672 / 941, cap: 0.5 },
  mentor: { aspect: 1672 / 941, cap: 0.5 },
  orbita: { aspect: 1672 / 941, cap: 0.5 },
};

const P = (x: number, y: number, w: number, z = 0, o = 1, rx = 0, ry = 0, rz = 0): Pose => ({ x, y, w, z, o, rx, ry, rz });

type Table = Record<ActorId, Pose[]>;

const wide: Table = {
  hero: [P(0.225, -0.03, 0.66, 0, 1, 2, -6, 0), P(0.04, 0.14, 0.5, -2.5, 0, 0, 14, 4), P(0.04, 0.14, 0.5, -2.5, 0, 0, 14, 4), P(0.04, 0.14, 0.5, -2.5, 0, 0, 14, 4), P(0.04, 0.14, 0.5, -2.5, 0, 0, 14, 4)],
  concursos: [P(0.5, 0.02, 0.5, -3, 0, 0, -25, 0), P(0.235, 0.0, 0.54, 0, 1, 3, -10, 0), P(0.12, 0.2, 0.46, -3, 0, 0, 14, 0), P(0.12, 0.2, 0.46, -3, 0, 0, 14, 0), P(0.12, 0.2, 0.46, -3, 0, 0, 14, 0)],
  painelA: [P(0.1, -0.45, 0.2, 0, 0), P(0.1, -0.3, 0.2, 1.8, 1, 0, -8, 0), P(0.02, -0.1, 0.18, 0, 0), P(0.02, -0.1, 0.18, 0, 0), P(0.02, -0.1, 0.18, 0, 0)],
  painelB: [P(0.5, 0.38, 0.2, 0, 0), P(0.385, 0.27, 0.2, 2.2, 1, 0, -10, 0), P(0.46, 0.45, 0.18, 0, 0), P(0.46, 0.45, 0.18, 0, 0), P(0.46, 0.45, 0.18, 0, 0)],
  materias: [P(0.56, 0.3, 0.4, -4, 0, 0, -30, 0), P(0.56, 0.3, 0.4, -4, 0, 0, -30, 0), P(0.17, 0.17, 0.44, -1, 1, 2, -12, 0), P(0.1, 0.4, 0.3, -5, 0, 0, 20, 0), P(0.1, 0.4, 0.3, -5, 0, 0, 20, 0)],
  questoes: [P(0.75, -0.2, 0.4, -2, 0, 0, -30, 0), P(0.75, -0.2, 0.4, -2, 0, 0, -30, 0), P(0.29, -0.2, 0.42, 1, 1, -2, -16, -2), P(0.1, -0.5, 0.3, -3, 0, 0, 20, 0), P(0.1, -0.5, 0.3, -3, 0, 0, 20, 0)],
  esfera: [P(0, 0.3, 0.5, -4, 0), P(0, 0.3, 0.5, -4, 0), P(0, 0.3, 0.5, -4, 0), P(0, 0.15, 0.62, 0, 1), P(0, 0.15, 0.62, -2, 0, 0, -18, 0)],
  mentor: [P(0, 0.15, 0.55, -4, 0, 0, 18, 0), P(0, 0.15, 0.55, -4, 0, 0, 18, 0), P(0, 0.15, 0.55, -4, 0, 0, 18, 0), P(0, 0.15, 0.55, -4, 0, 0, 18, 0), P(0, 0.15, 0.62, 0, 1)],
  orbita: [P(0, 0.15, 0.62, 0.5, 0), P(0, 0.15, 0.62, 0.5, 0), P(0, 0.15, 0.62, 0.5, 0), P(0, 0.15, 0.62, 0.5, 1), P(0, 0.15, 0.62, 0.5, 1)],
};

const tall: Table = {
  hero: [P(0, 0.19, 1.5, 0, 1, 0, -5, 0), P(0, 0.3, 1.1, -2.5, 0, 0, 14, 4), P(0, 0.3, 1.1, -2.5, 0, 0, 14, 4), P(0, 0.3, 1.1, -2.5, 0, 0, 14, 4), P(0, 0.3, 1.1, -2.5, 0, 0, 14, 4)],
  concursos: [P(0.3, 0.2, 0.8, -3, 0, 0, -25, 0), P(0, 0.2, 1.05, 0, 1, 2, -8, 0), P(0, 0.3, 0.8, -3, 0, 0, 14, 0), P(0, 0.3, 0.8, -3, 0, 0, 14, 0), P(0, 0.3, 0.8, -3, 0, 0, 14, 0)],
  painelA: [P(-0.3, 0.02, 0.5, 0, 0), P(-0.26, 0.03, 0.5, 1.8, 1, 0, -6, 0), P(-0.3, 0.1, 0.45, 0, 0), P(-0.3, 0.1, 0.45, 0, 0), P(-0.3, 0.1, 0.45, 0, 0)],
  painelB: [P(0.3, 0.4, 0.5, 0, 0), P(0.24, 0.37, 0.52, 2.2, 1, 0, -8, 0), P(0.3, 0.4, 0.45, 0, 0), P(0.3, 0.4, 0.45, 0, 0), P(0.3, 0.4, 0.45, 0, 0)],
  materias: [P(0.2, 0.34, 0.7, -4, 0, 0, -30, 0), P(0.2, 0.34, 0.7, -4, 0, 0, -30, 0), P(-0.03, 0.31, 0.92, -0.5, 1, 2, -10, 0), P(0, 0.4, 0.6, -5, 0, 0, 20, 0), P(0, 0.4, 0.6, -5, 0, 0, 20, 0)],
  questoes: [P(0.3, 0.1, 0.7, -2, 0, 0, -30, 0), P(0.3, 0.1, 0.7, -2, 0, 0, -30, 0), P(0.05, 0.1, 0.92, 1, 1, -2, -12, -1), P(0, 0.05, 0.6, -3, 0, 0, 20, 0), P(0, 0.05, 0.6, -3, 0, 0, 20, 0)],
  esfera: [P(0, 0.3, 0.8, -4, 0), P(0, 0.3, 0.8, -4, 0), P(0, 0.3, 0.8, -4, 0), P(0, 0.22, 1.08, 0, 1), P(0, 0.22, 1.08, -2, 0, 0, -18, 0)],
  mentor: [P(0, 0.22, 0.9, -4, 0, 0, 18, 0), P(0, 0.22, 0.9, -4, 0, 0, 18, 0), P(0, 0.22, 0.9, -4, 0, 0, 18, 0), P(0, 0.22, 0.9, -4, 0, 0, 18, 0), P(0, 0.22, 1.08, 0, 1)],
  orbita: [P(0, 0.22, 1.08, 0.5, 0), P(0, 0.22, 1.08, 0.5, 0), P(0, 0.22, 1.08, 0.5, 0), P(0, 0.22, 1.08, 0.5, 1), P(0, 0.22, 1.08, 0.5, 1)],
};

export const POSES: Record<LayoutKind, Table> = { wide, tall };

/** Marcas de aprovação flutuantes (cenário): posição por layout; derivam a cada keyframe. */
export type CheckDef = { x: number; y: number; z: number; w: number; color: number; drift: number; spin: number };
export const CHECKS: Record<LayoutKind, CheckDef[]> = {
  wide: [
    { x: 0.455, y: 0.27, z: 1.4, w: 0.04, color: 0xd71920, drift: 0.07, spin: 0.5 },
    { x: -0.02, y: -0.36, z: 0.8, w: 0.03, color: 0x111111, drift: 0.06, spin: -0.4 },
    { x: 0.06, y: 0.32, z: -1.2, w: 0.026, color: 0xd71920, drift: 0.05, spin: 0.35 },
    { x: 0.47, y: -0.3, z: -0.6, w: 0.034, color: 0x858585, drift: 0.12, spin: -0.3 },
  ],
  tall: [
    { x: 0.4, y: 0.46, z: 1.4, w: 0.1, color: 0xd71920, drift: 0.06, spin: 0.5 },
    { x: -0.42, y: 0.12, z: 0.8, w: 0.07, color: 0x111111, drift: 0.08, spin: -0.4 },
  ],
};
