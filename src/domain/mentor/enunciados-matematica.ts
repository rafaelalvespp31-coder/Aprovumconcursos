/**
 * Enunciados de exemplo da lousa de treino (Matemática). Toda aula de cálculo abre a lousa com um PROBLEMA em texto,
 * como na prova, e o aluno resolve a conta passo a passo no esqueleto ligado a ele (mesmos números do enunciado).
 * `entrada` é o que o aluno digitaria no campo do exercício; `confere` é um trecho que a resposta da conta tem de
 * conter (o teste garante que o enunciado, os números e a resposta batem). `fonte` só existe quando a questão é de
 * prova real: os demais são enunciados autorais no estilo das bancas.
 */
import { lerExercicio, type Exercicio } from "./quadro-esqueleto";
import type { TipoEsqueleto } from "./quadro-esqueleto-base";

export interface Enunciado {
  /** Prova de origem, só quando a questão é real (ex.: "UPE 2017"). */
  fonte?: string;
  texto: string;
  tipo: TipoEsqueleto;
  /** O que se digita no campo do exercício (ex.: "27, 45, 60"). */
  entrada: string;
  /** Resposta do PROBLEMA, em palavras (a conta dá o número; aqui se traduz para o que o enunciado pergunta). */
  resposta: string;
  /** Trecho que a resposta da conta precisa conter (teste de consistência). */
  confere: string;
}

const sem = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const POR_ASSUNTO: [RegExp, Enunciado[]][] = [
  // ---- Frações e decimais (os mais específicos primeiro)
  [/conversao entre fracoes e numeros decimais/, [
    { texto: "Uma torneira enche 1/8 de um tanque a cada minuto. Escreva essa fração na forma decimal.", tipo: "convfd", entrada: "1, 8, 0", resposta: "1/8 = 0,125 do tanque por minuto.", confere: "0,125" },
  ]],
  [/forma fracionaria e decimal/, [
    { texto: "Uma receita pede 3/4 de xícara de leite. Escreva essa quantidade na forma decimal.", tipo: "convfd", entrada: "3, 4, 0", resposta: "3/4 = 0,75 de xícara.", confere: "0,75" },
  ]],
  [/problemas envolvendo fracoes/, [
    { texto: "Em uma turma de 40 alunos, 3/5 são mulheres. Quantas mulheres há na turma?", tipo: "fracde", entrada: "3, 5, 40", resposta: "24 mulheres.", confere: "24" },
  ]],
  [/conceito, representacao e classificacao de fracoes|classificacao de fracoes/, [
    { texto: "Um atleta percorreu 7/4 de uma pista de 1 volta. Classifique a fração 7/4 e escreva-a como número misto.", tipo: "classfrac", entrada: "7, 4", resposta: "7/4 é imprópria: 1 inteiro e 3/4 (1 3/4).", confere: "7/4" },
  ]],
  [/equivalentes|simplificacao e comparacao/, [
    { texto: "Maria correu 2/3 do trajeto e João correu 5/8 do mesmo trajeto. Quem correu mais?", tipo: "fraceq", entrada: "2, 3, 5, 8", resposta: "Maria: 2/3 = 16/24 é maior que 5/8 = 15/24.", confere: "2/3" },
  ]],
  [/operacoes com fracoes/, [
    { texto: "Pedro gastou 1/2 do salário com aluguel e 1/3 com alimentação. Que fração do salário foi gasta ao todo?", tipo: "frac", entrada: "1, 2, 1, 3", resposta: "5/6 do salário.", confere: "5/6" },
    { texto: "Em um sítio, 2/3 da área é cultivada e, dessa parte, 3/4 é de soja. Que fração do sítio é de soja?", tipo: "fracm", entrada: "2, 3, 3, 4", resposta: "1/2 do sítio.", confere: "1/2" },
  ]],
  [/operacoes com numeros decimais/, [
    { texto: "Ana pagou R$ 2,35 no pão e R$ 1,40 no leite. Quanto ela gastou ao todo?", tipo: "decimal", entrada: "2,35+1,4", resposta: "R$ 3,75.", confere: "3,75" },
    { texto: "Um metro de tecido custa R$ 2,50. Quanto custam 1,2 metro?", tipo: "decimal", entrada: "2,5×1,2", resposta: "R$ 3,00.", confere: "3" },
  ]],
  // ---- Conjuntos numéricos e operações
  [/naturais.*inteiros|inteiros.*racionais|irracionais|conjuntos numericos/, [
    { texto: "Classifique cada número em natural, inteiro, racional ou irracional: 7, −3, 0,5 e √2.", tipo: "classnum", entrada: "7;-3;0,5;√2", resposta: "7 é natural; −3 é inteiro; 0,5 é racional; √2 é irracional.", confere: "√2: I" },
  ]],
  [/operacoes fundamentais|adicao|subtracao|multiplicacao/, [
    { texto: "Em um concurso, 478 candidatos fizeram a prova pela manhã e 356 à tarde. Quantos candidatos fizeram a prova ao todo?", tipo: "soma", entrada: "478, 356", resposta: "834 candidatos.", confere: "834" },
    { texto: "Uma caixa tem 756 apostilas, que serão divididas igualmente entre 6 salas. Quantas apostilas cada sala recebe?", tipo: "div", entrada: "756, 6", resposta: "126 apostilas por sala.", confere: "126" },
  ]],
  [/propriedades das operacoes|comutativa|associativa|distributiva/, [
    { texto: "Com os números 3, 4 e 5, verifique as propriedades da adição e da multiplicação: comutativa (3 + 4 = 4 + 3), associativa e distributiva (3 × (4 + 5) = 3 × 4 + 3 × 5).", tipo: "propr", entrada: "3, 4, 5", resposta: "Todas as propriedades conferem; por exemplo, 3 × (4 + 5) = 3 × 4 + 3 × 5 = 27.", confere: "Propriedades conferidas" },
  ]],
  [/potenciacao|radiciacao|potencia|raiz/, [
    { texto: "Um vírus de computador triplica o número de arquivos infectados a cada hora. Começando com 1 arquivo, quantos estarão infectados depois de 4 horas?", tipo: "pot", entrada: "3, 4", resposta: "3⁴ = 81 arquivos.", confere: "81" },
    { texto: "Um salão quadrado tem 144 m² de área. Quanto mede o lado do salão?", tipo: "raiz", entrada: "144", resposta: "√144 = 12 metros.", confere: "12" },
  ]],
  [/expressoes numericas/, [
    { texto: "Calcule o valor da expressão 5 + 3 × (9 − 4), respeitando a ordem das operações.", tipo: "expr", entrada: "5, 3, 9, 4", resposta: "5 + 3 × 5 = 20.", confere: "20" },
  ]],
  [/comparacao|ordenacao|reta numerica/, [
    { texto: "Coloque em ordem crescente os números 0,5; −2; 1,25 e −0,75.", tipo: "ordem", entrada: "0,5;-2;1,25;-0,75", resposta: "−2 < −0,75 < 0,5 < 1,25.", confere: "<" },
  ]],
  // ---- Múltiplos, divisores
  [/multiplos e divisores/, [
    { texto: "Liste todos os divisores de 12 e os cinco primeiros múltiplos de 5.", tipo: "divisores", entrada: "12, 5", resposta: "Divisores de 12: 1, 2, 3, 4, 6 e 12. Múltiplos de 5: 5, 10, 15, 20 e 25.", confere: "12" },
  ]],
  [/criterios de divisibilidade|divisibilidade/, [
    { texto: "Sem fazer a divisão, diga se o número 4 320 é divisível por 2, por 3, por 5 e por 9.", tipo: "divisib", entrada: "4320", resposta: "É divisível por 2, 3, 5 e 9 (termina em 0 e a soma dos algarismos é 9).", confere: "4320" },
  ]],
  [/primos|fatores primos|decomposicao|fatoracao/, [
    { texto: "Decomponha o número 360 em fatores primos. Essa decomposição é a base para calcular MMC e MDC.", tipo: "fat", entrada: "360", resposta: "360 = 2³ · 3² · 5.", confere: "360" },
  ]],
  [/maximo divisor|\bmdc\b/, [
    { texto: "Uma costureira tem uma fita azul de 48 m e outra vermelha de 60 m. Ela quer cortá-las em pedaços iguais, do maior tamanho possível, sem sobras. Quanto deve medir cada pedaço?", tipo: "mdc", entrada: "48, 60", resposta: "12 metros por pedaço (MDC = 12).", confere: "12" },
  ]],
  [/minimo multiplo|\bmmc\b/, [
    { fonte: "UPE 2017", texto: "Rodrigo estava observando o pisca-pisca do enfeite natalino de sua casa. Ele é composto por lâmpadas nas cores amarelo, azul, verde e vermelho. Rodrigo notou que lâmpadas amarelas acendem a cada 45 segundos, as lâmpadas verdes, a cada 60 segundos, as azuis, a cada 27 segundos, e as vermelhas só acendem quando as lâmpadas das outras cores estão acesas ao mesmo tempo. De quantos em quantos minutos, as lâmpadas vermelhas acendem?", tipo: "mmc", entrada: "27, 45, 60", resposta: "MMC(27, 45, 60) = 540 segundos = 9 minutos. As vermelhas acendem de 9 em 9 minutos.", confere: "540" },
    { texto: "Dois ônibus saem juntos de um terminal às 6h. Um passa pelo terminal a cada 12 minutos e o outro a cada 18 minutos. Depois de quantos minutos eles voltam a sair juntos?", tipo: "mmc", entrada: "12, 18", resposta: "36 minutos (MMC = 36), ou seja, às 6h36.", confere: "36" },
  ]],
  // ---- Razão, proporção, regra de três
  [/conceito de razao e proporcao|razao e proporcao$/, [
    { texto: "Verifique se as razões 3/4 e 9/12 formam uma proporção, usando o produto dos meios pelos extremos.", tipo: "proporcao", entrada: "3, 4, 9, 12", resposta: "Formam proporção: 3 × 12 = 4 × 9 = 36.", confere: "proporcionais" },
  ]],
  [/propriedades das proporcoes/, [
    { texto: "Na proporção 2/5 = 6/x, qual é o valor de x?", tipo: "regra3", entrada: "2, 5, 6", resposta: "x = 15.", confere: "15" },
  ]],
  [/grandezas diretamente|inversamente/, [
    { texto: "Seis operários constroem um muro em 10 dias. Quantos dias 4 operários, no mesmo ritmo, levariam para construir o mesmo muro?", tipo: "regra3i", entrada: "6, 10, 4", resposta: "15 dias (grandezas inversamente proporcionais).", confere: "15" },
  ]],
  [/divisao proporcional/, [
    { texto: "Ana e Bruno vão dividir um prêmio de R$ 120,00 em partes diretamente proporcionais a 2 e 3. Quanto cada um recebe?", tipo: "razao", entrada: "120, 2, 3", resposta: "Ana recebe R$ 48,00 e Bruno recebe R$ 72,00.", confere: "48" },
  ]],
  [/taxas de variacao/, [
    { texto: "O preço de um produto subiu de R$ 80,00 para R$ 100,00. Qual foi a variação percentual?", tipo: "variacao", entrada: "80, 100", resposta: "Aumento de 25%.", confere: "25" },
    { texto: "Um carro percorre 240 km em 3 horas, em velocidade constante. Qual é a velocidade média?", tipo: "vel", entrada: "240, 3", resposta: "80 km/h.", confere: "80" },
  ]],
  [/regra de tres composta/, [
    { texto: "Três máquinas, trabalhando 4 dias, produzem 120 peças. Quantas peças 5 máquinas produzem em 6 dias, no mesmo ritmo?", tipo: "regra3c", entrada: "3, 4, 120, 5, 6", resposta: "300 peças.", confere: "300" },
  ]],
  [/regra de tres simples|regra de tres/, [
    { texto: "Três cadernos custam R$ 12,00. Quanto custam 7 cadernos iguais?", tipo: "regra3", entrada: "3, 12, 7", resposta: "R$ 28,00.", confere: "28" },
  ]],
  [/aplicacoes praticas de razao|proporcionalidade/, [
    { texto: "Em um mapa, 2 cm representam 5 km. Duas cidades estão a 12 cm de distância no mapa. Qual é a distância real entre elas?", tipo: "regra3", entrada: "2, 5, 12", resposta: "30 km.", confere: "30" },
  ]],
  // ---- Porcentagem e matemática financeira
  [/aplicacoes de juros/, [
    { texto: "Ana investiu R$ 2.000,00 a juros simples de 3% ao mês durante 5 meses. Quanto recebeu de juros?", tipo: "juros", entrada: "2000, 3, 5", resposta: "R$ 300,00 de juros (montante de R$ 2.300,00).", confere: "300" },
  ]],
  [/aumentos e descontos/, [
    { texto: "Um produto que custa R$ 200,00 recebeu 15% de desconto. Qual é o novo preço?", tipo: "aumdesc", entrada: "200, 15, 0", resposta: "R$ 170,00.", confere: "170" },
  ]],
  [/capital, taxa, tempo e montante/, [
    { texto: "Um capital de R$ 1.000,00 rendeu R$ 300,00 de juros simples em 6 meses. Qual foi a taxa de juros mensal?", tipo: "taxa", entrada: "1000, 300, 6", resposta: "5% ao mês.", confere: "5" },
  ]],
  [/variacoes percentuais sucessivas|sucessiv/, [
    { texto: "O preço de um produto aumentou 10% e, em seguida, recebeu um desconto de 20%. Qual foi a variação total do preço?", tipo: "sucessivas", entrada: "10, 1, 20, 0", resposta: "Diminuiu 12% (fator 1,10 × 0,80 = 0,88).", confere: "12" },
  ]],
  [/porcentagem aplicada|problemas de porcentagem/, [
    { texto: "Em um concurso com 250 candidatos, 60% eram mulheres. Quantas mulheres participaram?", tipo: "pct", entrada: "250, 60", resposta: "150 mulheres.", confere: "150" },
  ]],
  [/conceito e calculo de porcentagem|porcentagem|percentual/, [
    { texto: "Uma gratificação corresponde a 15% de uma base de R$ 80,00. Qual é o valor da gratificação?", tipo: "pct", entrada: "80, 15", resposta: "R$ 12,00.", confere: "12" },
    { texto: "Em uma prova de 80 questões, Carlos acertou 20. Qual foi a porcentagem de acertos?", tipo: "pctqto", entrada: "20, 80", resposta: "25% de acertos.", confere: "25" },
  ]],
  [/juros compostos/, [
    { texto: "Um capital de R$ 1.000,00 é aplicado a juros compostos de 10% ao ano durante 2 anos. Qual é o montante?", tipo: "jurosc", entrada: "1000, 10, 2", resposta: "R$ 1.210,00.", confere: "1210" },
  ]],
  [/juros simples|juros/, [
    { texto: "Um capital de R$ 1.000,00 é aplicado a juros simples de 5% ao mês durante 3 meses. Quanto rende de juros?", tipo: "juros", entrada: "1000, 5, 3", resposta: "R$ 150,00 de juros (montante de R$ 1.150,00).", confere: "150" },
  ]],
];

/** Enunciados de exemplo do assunto da aula (vazio se o assunto não tem lousa de problemas). A primeira é a que abre sozinha. */
export function enunciadosDaAula(titulo: string | null | undefined): Enunciado[] {
  const t = sem(titulo ?? "");
  return POR_ASSUNTO.find(([re]) => re.test(t))?.[1] ?? [];
}

/** Todos os enunciados cadastrados (para conferência e para revisar a cobertura). */
export const TODOS_ENUNCIADOS: Enunciado[] = POR_ASSUNTO.flatMap(([, l]) => l);

/** O exercício do enunciado, pronto para montar a conta (o ordenar números guarda o texto, não só os dígitos). */
export function exercicioDoEnunciado(e: Enunciado): Exercicio | null {
  if (e.tipo === "ordem") return { nums: [], entrada: e.entrada };
  const r = lerExercicio(e.tipo, e.entrada);
  return "ex" in r ? r.ex : null;
}
