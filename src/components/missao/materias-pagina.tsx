import type { MateriaCatalogo } from "@/domain/missao/materias";
import { Biblioteca } from "@/components/biblioteca/biblioteca";

/** Página própria de Matérias: a biblioteca em 3D, aberta direto (sem passar pela antiga Central). */
export function MateriasPagina({ materias, busca = "" }: { materias: MateriaCatalogo[]; /** termo já buscado ao chegar por um atalho */ busca?: string }) {
  return <Biblioteca materias={materias} busca={busca} />;
}
