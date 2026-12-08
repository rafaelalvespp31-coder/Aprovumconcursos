import { MateriasPagina } from "@/components/missao/materias-pagina";

/** Galeria: página Matérias (real) com dados de exemplo. */
const nomes = ["Língua Portuguesa", "Direito Constitucional", "Direito Penal", "Raciocínio Lógico", "Direito Administrativo", "Informática", "Legislação Especial", "Direitos Humanos"];
const materias = nomes.map((nome, i) => ({ slug: `m${i}`, nome, aulas: 12 + i * 3, minutos: 300 + i * 70, progresso: (i * 17) % 100, assuntos: [{ titulo: "Tópico A", aulas: 5 }, { titulo: "Tópico B", aulas: 4 }] }));
export default function Page() { return <MateriasPagina materias={materias} />; }
