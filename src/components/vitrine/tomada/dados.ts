/** Dados da cena da página de entrada. Matérias, assuntos e nº de questões: Edital nº 04/2024 da PCMG (Investigador), o mesmo Raio X do app. */
export const FONTE = "Edital nº 04/2024 · PCMG";
export const MATERIAS: readonly { n: string; t: string; q: number }[] = [
  { n: "Língua Portuguesa", t: "Interpretação de textos; coerência e coesão; pontuação; sintaxe; semântica", q: 10 },
  { n: "Raciocínio Lógico-Matemático", t: "Proposições e conectivos; conjuntos; porcentagem e juros; probabilidade", q: 6 },
  { n: "Informática Básica", t: "Windows 10 e Linux; redes; correio eletrônico; segurança; certificação digital", q: 8 },
  { n: "Lei Orgânica da PCMG", t: "Lei nº 5.406/1969, regime disciplinar; Lei Complementar nº 129/2013", q: 6 },
  { n: "Direito Administrativo", t: "Atos administrativos; poderes; agentes públicos; administração direta e indireta", q: 6 },
  { n: "Direito Constitucional", t: "Princípios fundamentais; direitos e garantias; organização do Estado", q: 6 },
  { n: "Direito Penal", t: "Crimes contra a pessoa, o patrimônio e a Administração Pública; ação penal", q: 5 },
  { n: "Direito Processual Penal", t: "Inquérito policial; prisão em flagrante; teoria geral da prova; cadeia de custódia", q: 5 },
  { n: "Legislação Penal Extravagante", t: "Lei de Drogas; Maria da Penha; Desarmamento; Abuso de Autoridade", q: 4 },
  { n: "Direitos Humanos", t: "Teoria geral; sistemas global e interamericano; tratados internacionais", q: 4 },
  { n: "Medicina Legal", t: "Traumatologia; lesões corporais; asfixias; tanatologia; perícias", q: 5 },
  { n: "Criminologia", t: "Escolas criminológicas; teorias sociológicas; anomia; labeling approach", q: 5 },
];

/** Exemplo ilustrativo de um dia do Plano de estudo (mesmos tipos de bloco do app). `linha` = matéria do edital de onde o bloco sai; -1 = a folha inteira. */
export const BLOCOS: readonly { k: string; t: string; m: number; linha: number }[] = [
  { k: "Aula", t: "Língua Portuguesa", m: 50, linha: 0 },
  { k: "Questões", t: "Lei Orgânica da PCMG", m: 40, linha: 3 },
  { k: "Revisão", t: "Informática Básica", m: 25, linha: 2 },
  { k: "Simulado", t: "Todas as matérias", m: 15, linha: -1 },
];
export const TOTAL = BLOCOS.reduce((s, b) => s + b.m, 0);

/** Geometria da folha (unidades do mundo = px). */
export const G = { W: 640, PAINEL: 304, H: 912, TOPO: 118, PASSO: 62, BW: 584, BH: 88, BP: 104, LENTE: 186 } as const;
export const yLinha = (i: number) => G.TOPO + G.PASSO * i + G.PASSO / 2 - G.H / 2;
export const yBloco = (i: number) => (i - (BLOCOS.length - 1) / 2) * G.BP;
