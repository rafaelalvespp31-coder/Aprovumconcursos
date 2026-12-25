import type { Gamification } from "@/domain/progress/gamification";

/** Foto do crachá: o avatar do aluno (padrão ou personalizado), recortado no busto. */
export interface Foto { src: string; /** Largura ÷ altura do arquivo. */ aspecto: number; /** Eixo do corpo (0–1). */ eixo: number; /** Quanto da altura do corpo o arquivo mostra (1 = corpo inteiro). */ parte: number; /** Quanto da altura do corpo aparece no crachá. */ corte: number }
export interface Campos { nome: string; whatsapp: string; nascimento: string; frase: string; genero: "m" | "f"; questoes: string; aulas: string }
export interface Salvo { ok?: boolean; error?: string }
export type Salvar = (anterior: Salvo, form: FormData) => Promise<Salvo>;
export interface ItemEquipe { href: string; label: string; badge?: number }
export interface NotaEquipe { id: string; title: string; detail: string; when: string; href: string }
export interface PlanoInfo { nome: string; pago: boolean; linhas: Array<{ t: string; v: string; alerta?: boolean }>; texto: string }

export interface DadosPerfil {
  email: string | null;
  /** ISO da criação da conta. */
  desde: string | null;
  agora?: string;
  campos: Campos;
  /** Avatar personalizado pela equipe, quando existe. */
  fotoPropria: Foto | null;
  /** Foto enviada pelo aluno (link temporário). Vem antes de qualquer avatar. */
  fotoAluno: string | null;
  g: Gamification;
  temas: number;
  hoje: number;
  aulasSemana: number;
  plano: PlanoInfo;
  equipe: { admin: boolean; itens: ItemEquipe[]; notas: NotaEquipe[] } | null;
  socio: boolean;
}

export const CENAS = ["Evolução", "Metas", "Medalhas", "Conta"] as const;
/** A cena de cada âncora antiga: links como /perfil#plano continuam valendo. */
export const ANCORAS: Record<string, number> = { carteirinha: 0, sequencia: 0, evolucao: 0, metas: 1, medalhas: 2, conquistas: 2, conta: 3, plano: 3, dados: 3 };
export const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
