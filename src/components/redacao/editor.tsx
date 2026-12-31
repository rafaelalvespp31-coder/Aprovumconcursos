"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, FileText, LoaderCircle } from "lucide-react";
import "@fontsource-variable/mona-sans/wdth.css";
import { MODALIDADES, BANCAS } from "@/domain/redacao/rubricas";
import { MAX_CHARS, MIN_WORDS, contar, linhasEstimadas, validarParaEnvio } from "@/domain/redacao/texto";
import { enviarAction, extrairArquivoAction, salvarRascunhoAction } from "@/app/(app)/redacao/actions";
import { Aviso } from "./ui";
import { gsap } from "@/motion/gsap";
import { Abertura } from "./escrita/abertura";
import { Barra } from "./escrita/barra";
import { andar, anotar, novoHistorico, podeDesfazer, podeRefazer } from "./escrita/historico";
import { Painel } from "./escrita/painel";
import { Pauta } from "./escrita/pauta";
import { ligarSom, somLigado, tocar } from "./escrita/som";
import "./escrita/escrita.css";

export interface EditorInicial {
  id: string | null;
  themeId: string | null;
  themeTitle: string | null;
  themeText: string | null;
  title: string;
  body: string;
  modality: string;
  board: string | null;
  contest: string | null;
  criteriaText: string | null;
  lineLimit: number | null;
  parentId: string | null;
}

const campo = "rd-campo";
/** As ações reais do servidor. A galeria de desenvolvimento troca por versões de exemplo; o app usa sempre estas. */
export interface AcoesRedacao { salvar: typeof salvarRascunhoAction; enviar: typeof enviarAction; extrair: typeof extrairArquivoAction; rota: string }
const REAIS: AcoesRedacao = { salvar: salvarRascunhoAction, enviar: enviarAction, extrair: extrairArquivoAction, rota: "/redacao" };
interface Anexo { nome: string; kb: number; estado: "lendo" | "pronto" | "erro"; erro?: string; truncado?: boolean; antes: string }

/** cobrar = plano gratuito (R$ 5,00 por correção); pago = esta redação já tem o PIX aprovado. */
export function Editor({ inicial, temaDaProposta, cobrar = false, pago = false, acoes = REAIS }: { inicial: EditorInicial; temaDaProposta: boolean; cobrar?: boolean; pago?: boolean; acoes?: AcoesRedacao }) {
  const router = useRouter();
  const [s, setS] = useState(inicial);
  const [msg, setMsg] = useState<{ tom: "info" | "erro" | "alerta"; texto: string } | null>(null);
  const [salvo, setSalvo] = useState<"salvo" | "alterado" | "salvando" | "erro">(inicial.id ? "salvo" : "alterado");
  const [confirmaLimpar, setConfirmaLimpar] = useState(false);
  const [pend, start] = useTransition();
  const idRef = useRef(inicial.id);
  const versao = useRef(0);
  const arquivoRef = useRef<HTMLInputElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const folhaRef = useRef<HTMLElement>(null), propostaRef = useRef<HTMLButtonElement>(null), anexoRef = useRef<HTMLButtonElement>(null);
  const [aberta, setAberta] = useState(false), [painel, setPainel] = useState<"proposta" | "anexo" | null>(null), [anexo, setAnexo] = useState<Anexo | null>(null), [hist, setHist] = useState(() => novoHistorico(inicial.body)), [som, setSom] = useState(false);

  const c = contar(s.body);
  const linhas = linhasEstimadas(s.body);
  const enem = s.modality === "enem";

  const payload = useCallback(
    (x: EditorInicial) => ({ id: idRef.current ?? undefined, themeId: x.themeId, themeTitle: x.themeTitle, themeText: x.themeText, title: x.title, body: x.body, modality: x.modality, board: x.board, contest: x.contest, criteriaText: x.criteriaText, lineLimit: x.lineLimit }),
    [],
  );

  const salvar = useCallback(
    async (x: EditorInicial): Promise<string | null> => {
      setSalvo("salvando");
      const r = await acoes.salvar(payload(x)).catch(() => null);
      if (!r || !r.ok) {
        setSalvo("erro");
        if (r && !r.ok) setMsg({ tom: "erro", texto: r.error });
        return null;
      }
      idRef.current = r.id;
      setSalvo("salvo");
      window.history.replaceState(null, "", `${acoes.rota}/escrever?id=${r.id}`);
      return r.id;
    },
    [payload, acoes],
  );

  // Salvamento automático do rascunho (2,5 s depois da última alteração).
  useEffect(() => {
    if (!versao.current) return;
    if (!s.body.trim() && !s.title.trim()) return;
    const v = versao.current;
    const t = setTimeout(() => {
      if (v === versao.current) void salvar(s);
    }, 2500);
    return () => clearTimeout(t);
  }, [s, salvar]);

  const mudar = (patch: Partial<EditorInicial>) => {
    versao.current += 1;
    setSalvo("alterado");
    setS((p) => ({ ...p, ...patch }));
  };

  const escrever = (texto: string, avulso = false) => { setHist((h) => anotar(h, texto, Date.now(), avulso)); mudar({ body: texto }); };
  const passo = (d: 1 | -1) => { const h = andar(hist, d); setHist(h); mudar({ body: h.passos[h.i]! }); };

  const salvarAgora = () =>
    start(async () => {
      const id = await salvar(s);
      if (id) setMsg({ tom: "info", texto: "Rascunho salvo." });
    });

  const enviar = () => {
    const v = validarParaEnvio(s.body);
    if (!v.ok) return setMsg({ tom: "alerta", texto: v.error });
    setMsg(null);
    tocar("enviar");
    if (cobrar && !pago) {
      // Plano gratuito: salva e abre a página do PIX (o QR Code é gerado ao abrir).
      start(async () => {
        const novoId = await salvar(s);
        if (novoId) router.push(`${acoes.rota}/pagar/${novoId}`);
      });
      return;
    }
    start(async () => {
      const r = await acoes.enviar(payload(s)).catch(() => null);
      if (!r || !r.ok) return setMsg({ tom: "erro", texto: r && !r.ok ? r.error : "Não foi possível enviar agora." });
      router.push(`${acoes.rota}/${r.id}`);
    });
  };

  // Importa o texto de um PDF. O estado mostrado é o do envio real; "Remover" devolve o texto de antes.
  const arquivo = (f: File | undefined) => {
    if (!f) return;
    setPediuEnvio(false);
    const form = new FormData();
    form.set("arquivo", f);
    const a: Anexo = { nome: f.name, kb: Math.max(1, Math.round(f.size / 1024)), estado: "lendo", antes: anexo?.estado === "pronto" ? anexo.antes : s.body };
    setAnexo(a);
    setPainel("anexo");
    start(async () => {
      const r = await acoes.extrair(form).catch(() => null);
      if (!r || !r.ok) return setAnexo({ ...a, estado: "erro", erro: r && !r.ok ? r.error : "Não foi possível ler o arquivo." });
      escrever(r.texto, true);
      setAnexo({ ...a, estado: "pronto", truncado: r.truncado });
      tocar("ok");
    });
    if (arquivoRef.current) arquivoRef.current.value = "";
  };

  // Enquanto o envio real acontece, a câmera recua da folha; se falhar, volta.
  const [pediuEnvio, setPediuEnvio] = useState(false), enviando = pediuEnvio && pend;
  useEffect(() => {
    const f = folhaRef.current;
    if (!f || !enviando || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const y = scrollY + innerHeight * 0.42 - f.offsetTop;
    // só o trecho à vista entra na cena: a folha inteira, inclinada, passaria da tela
    f.style.clipPath = `inset(${Math.max(0, scrollY - f.offsetTop - 60)}px 0 ${Math.max(0, f.offsetHeight - (scrollY - f.offsetTop + innerHeight + 260))}px 0)`;
    const t = gsap.to(f, { transformPerspective: 1150, transformOrigin: `50% ${y}px`, rotateX: 24, z: -300, y: -20, duration: 0.8, ease: "power3.inOut" });
    return () => { t.kill(); f.style.clipPath = ""; gsap.to(f, { rotateX: 0, z: 0, y: 0, duration: 0.5, ease: "power3.out", clearProps: "transform,transformOrigin" }); };
  }, [enviando]);
  useEffect(() => { const t = setTimeout(() => setSom(somLigado()), 0); return () => clearTimeout(t); }, []);

  const precisaPagar = cobrar && !pago, modalidade = MODALIDADES.find((m) => m.id === s.modality)?.label ?? "", proposta = s.themeTitle?.trim();
  const estado = { salvando: "Salvando…", salvo: "Salvo", erro: "Falha ao salvar", alterado: "Salvar" }[salvo];
  return (
    <div className="fr" data-testid="redacao-editor" data-aberta={aberta ? "" : undefined}>
      <div className="fr-ceu" aria-hidden />
      <article ref={folhaRef} className="fr-folha">
        <i className="fr-marca" aria-hidden /><i className="fr-marca" aria-hidden />
        <header className="fr-cab">
          <Link href="/redacao" className="fr-volta"><ChevronLeft aria-hidden />Redação</Link>
          {/* eslint-disable-next-line @next/next/no-img-element -- logo oficial */}
          <img src="/images/aprovum-logo-novo.png" alt="Aprovum Concursos" width={1000} height={542} className="fr-logo" />
        </header>
        <h1>Folha de redação</h1>
        <button type="button" className="fr-quadro" onClick={() => setPainel("proposta")} aria-label={`Proposta: ${proposta || "tema livre"}. Avaliação: ${modalidade}. Abrir`} data-testid="redacao-quadro">
          <span className="fr-q-tema"><small>Proposta</small><b>{proposta || "Tema livre"}</b></span>
          <span><small>Avaliação</small><b>{modalidade}</b></span>
          <span><small>{s.lineLimit ? "Limite" : "Pauta"}</small><b>{s.lineLimit ?? 30} linhas</b></span>
          <ChevronRight aria-hidden />
        </button>
        <div className="fr-instr">
          {s.parentId && <p>Você está reescrevendo uma redação já corrigida. A versão anterior continua no histórico.</p>}
          <p>Escreva pelo menos {MIN_WORDS} palavras. Separe os parágrafos com uma quebra de linha.</p>
          {precisaPagar && <p data-testid="redacao-aviso-preco">No plano gratuito, a correção custa <b>R$ 5,00 por redação</b>, paga por PIX. Escrever e salvar é grátis.</p>}
          {pago && <p><b>Correção já paga.</b> É só enviar.</p>}
        </div>
        <input className="fr-titulo" value={s.title} maxLength={200} onChange={(e) => mudar({ title: e.target.value })} placeholder="Título (opcional)" aria-label="Título da redação" data-testid="redacao-titulo" />
        <Pauta taRef={taRef} valor={s.body} aoMudar={escrever} minimo={Math.max(30, Math.min(s.lineLimit ?? 30, 60))} limite={s.lineLimit} descritoPor="redacao-contagem" />
        <footer className="fr-pe">
          <p>{c.chars.toLocaleString("pt-BR")} de {MAX_CHARS.toLocaleString("pt-BR")} caracteres. O número de linhas é uma estimativa, não a contagem oficial da prova.</p>
          {!confirmaLimpar ? (
            <button type="button" onClick={() => setConfirmaLimpar(true)} disabled={!s.body}>Limpar texto</button>
          ) : (
            <span role="alertdialog" aria-label="Confirmar limpeza">Apagar todo o texto?
              <button type="button" onClick={() => { escrever("", true); setConfirmaLimpar(false); }}>Sim, limpar</button>
              <button type="button" onClick={() => setConfirmaLimpar(false)}>Cancelar</button>
            </span>
          )}
        </footer>
      </article>

      <input ref={arquivoRef} type="file" accept="application/pdf,.pdf" className="sr-only" tabIndex={-1} onChange={(e) => arquivo(e.target.files?.[0])} aria-label="Escolher arquivo PDF" data-testid="redacao-arquivo" />
      {aberta && <Barra palavras={c.words} minimo={MIN_WORDS} linhas={linhas} estado={estado} tomEstado={salvo === "erro" ? "erro" : salvo === "salvo" ? "ok" : "espera"} desfazer={() => passo(-1)} refazer={() => passo(1)} podeDesfazer={podeDesfazer(hist)} podeRefazer={podeRefazer(hist)} abrirProposta={() => setPainel("proposta")} propostaRef={propostaRef} anexar={() => (anexo ? setPainel("anexo") : arquivoRef.current?.click())} anexoRef={anexoRef} lendo={anexo?.estado === "lendo"} salvar={() => { setPediuEnvio(false); salvarAgora(); }} enviar={() => { if (validarParaEnvio(s.body).ok) setPediuEnvio(true); enviar(); }} ocupado={pend} rotuloEnviar={enviando ? "Enviando…" : precisaPagar ? "Pagar R$ 5,00 e corrigir" : "Enviar para correção"} rotuloCurto={enviando ? "Enviando…" : precisaPagar ? "Corrigir R$ 5" : "Corrigir"}
        aviso={msg && <div className="fd-aviso"><Aviso tom={msg.tom}>{msg.texto}</Aviso><button type="button" onClick={() => setMsg(null)}>Entendi</button></div>} />}
      <Abertura folha={() => folhaRef.current} aoFim={() => setAberta(true)} />

      <Painel aberto={painel === "anexo"} titulo="Anexar arquivo" origem={() => anexoRef.current} aoFechar={() => setPainel(null)} testId="redacao-painel-anexo">
        {anexo && <div className="fp-arq" data-estado={anexo.estado} data-pp=""><span className="fp-arq-ic" aria-hidden>{anexo.estado === "lendo" ? <LoaderCircle className="fd-gira" /> : <FileText />}</span><span><b>{anexo.nome}</b><small>{anexo.kb.toLocaleString("pt-BR")} KB</small></span></div>}
        <p role="status" className="fp-nota" data-pp="">{!anexo ? "PDF com texto selecionável, até 5 MB." : anexo.estado === "lendo" ? "Enviando e lendo o arquivo…" : anexo.estado === "erro" ? anexo.erro : `O texto já está na folha${anexo.truncado ? ", cortado em 12.000 caracteres" : ""}. Confira e corrija antes de enviar.`}</p>
        <div className="fp-acoes" data-pp="">
          {anexo?.estado === "pronto" && <button type="button" className="fp-bt fp-bt-v" onClick={() => setPainel(null)}>Conferir na folha</button>}
          <button type="button" className="fp-bt" disabled={pend} onClick={() => arquivoRef.current?.click()}>{anexo ? "Trocar arquivo" : "Escolher arquivo"}</button>
          {anexo && anexo.estado !== "lendo" && <button type="button" className="fp-bt" onClick={() => { if (anexo.estado === "pronto") escrever(anexo.antes, true); setAnexo(null); setPainel(null); }}>Remover{anexo.estado === "pronto" && anexo.antes.trim() ? " e voltar ao meu texto" : ""}</button>}
        </div>
      </Painel>

      <Painel aberto={painel === "proposta"} titulo="Proposta e avaliação" origem={() => propostaRef.current} aoFechar={() => setPainel(null)} testId="redacao-painel-proposta">
        <section data-pp="" data-testid="redacao-tema-box">
          {temaDaProposta ? (
            <><h3>{s.themeTitle}</h3><p className="fp-texto">{s.themeText}</p></>
          ) : (
            <>
              <label>Tema<input className={campo} value={s.themeTitle ?? ""} maxLength={300} onChange={(e) => mudar({ themeTitle: e.target.value || null })} placeholder="Tema livre (recomendado)" data-testid="redacao-tema" /></label>
              <label>Proposta da prova<textarea className={campo} rows={4} value={s.themeText ?? ""} maxLength={6000} onChange={(e) => mudar({ themeText: e.target.value || null })} placeholder="Cole aqui a proposta ou o comando da prova, se houver." /></label>
              <Link href="/redacao/temas" className="fp-link">Pedir um tema ao professor<ChevronRight aria-hidden /></Link>
            </>
          )}
        </section>
        <section data-pp="">
          <label>Modalidade de avaliação<select className={campo} value={s.modality} onChange={(e) => mudar({ modality: e.target.value })} aria-label="Modalidade" data-testid="redacao-modalidade">{MODALIDADES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select></label>
          {!enem && (
            <>
              <label>Banca<select className={campo} value={s.board ?? ""} onChange={(e) => mudar({ board: e.target.value || null })} aria-label="Banca"><option value="">Banca (opcional)</option>{BANCAS.map((b) => <option key={b} value={b}>{b}</option>)}</select></label>
              <label>Concurso e cargo<input className={campo} value={s.contest ?? ""} maxLength={160} onChange={(e) => mudar({ contest: e.target.value || null })} placeholder="Opcional" /></label>
              <label>Limite de linhas da prova<input className={campo} type="number" inputMode="numeric" min={1} max={200} value={s.lineLimit ?? ""} onChange={(e) => mudar({ lineLimit: e.target.value ? Number(e.target.value) : null })} placeholder="Opcional" data-testid="redacao-limite" /></label>
              <label>Critérios do edital ou espelho de correção<textarea className={campo} rows={4} value={s.criteriaText ?? ""} maxLength={8000} onChange={(e) => mudar({ criteriaText: e.target.value || null })} placeholder="Cole os critérios oficiais com a pontuação de cada um. A correção segue o que estiver aqui." /></label>
            </>
          )}
          {!enem && !s.criteriaText && <p className="fp-nota">Sem os critérios do edital, a nota é uma <b>estimativa pedagógica</b> e pode não reproduzir a correção oficial da banca.</p>}
          {enem && <p className="fp-nota">As 5 competências do ENEM (0 a 200 cada). Nota pedagógica, não a oficial do INEP.</p>}
        </section>
        <label className="fp-som" data-pp="">Sons da folha<input type="checkbox" role="switch" checked={som} onChange={(e) => { setSom(e.target.checked); ligarSom(e.target.checked); }} /></label>
      </Painel>
    </div>
  );
}
