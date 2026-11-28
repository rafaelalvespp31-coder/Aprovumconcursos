/**
 * Ícone do Mentor APROVUM: a letra A dentro do anel vermelho, recortada da arte do menu inferior.
 */
export function MentorIcone({ size = 64, className = "" }: { size?: number; className?: string }) {
  return (
    <span className={`mi ${className}`} style={{ width: size, height: size }} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element -- ícone fixo e pequeno */}
      <img src="/mentor/a-menu.webp" alt="" width={size} height={size} draggable={false} />
    </span>
  );
}
