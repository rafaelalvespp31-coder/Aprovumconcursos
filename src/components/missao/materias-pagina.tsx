"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { MateriaCatalogo } from "@/domain/missao/materias";
import { PainelEscolha } from "./painel-escolha";
import "./central-missao.css";
import "./catalogo-pagina.css";

/** Página própria de Matérias: abre direto no carrossel de livros (sem passar pela antiga Central). */
export function MateriasPagina({ materias, busca = "" }: { materias: MateriaCatalogo[]; /** termo já buscado ao chegar por um atalho */ busca?: string }) {
  return (
    <main className="hm" data-folha="materias">
      <div className="hm-folha" role="region" aria-label="Matérias">
        <div className="hm-folha-rolagem">
          <div className="hm-folha-conteudo">
            <header className="cat-cab" data-pagina="materias">
              <Link href="/painel" className="cat-voltar" aria-label="Voltar para a tela inicial"><ArrowLeft aria-hidden /></Link>
              <div className="cat-titulos">
                <p className="cat-kicker">Escolha a matéria</p>
                <h1 className="cat-titulo">Matérias</h1>
              </div>
              <p className="cat-sub">Organize seus estudos e domine cada conteúdo da sua preparação.</p>
            </header>
            <PainelEscolha concursos={[]} materias={materias} somente="materias" busca={busca} />
          </div>
        </div>
      </div>
    </main>
  );
}
