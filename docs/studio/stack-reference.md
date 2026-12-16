# Referência de Stack

Todas as ferramentas abaixo são open source e gratuitas para os usos previstos. **Confirme a licença e a versão atual de cada uma no início de cada projeto**, pois licenças e APIs mudam.

| Camada | Ferramenta | Pacote npm | Documentação oficial |
|---|---|---|---|
| Framework | Next.js (App Router) | `next` | https://nextjs.org/docs |
| UI | React | `react`, `react-dom` | https://react.dev |
| Linguagem | TypeScript | `typescript` | https://www.typescriptlang.org/docs/ |
| Animação | GSAP 3 (+ ScrollTrigger, SplitText, Flip, Observer, Draggable…) | `gsap` | https://gsap.com/docs/v3/ |
| Animação/React | GSAP React hook | `@gsap/react` | https://gsap.com/resources/React/ |
| Smooth scroll | Lenis | `lenis` | https://github.com/darkroomengineering/lenis |
| 3D | Three.js | `three` | https://threejs.org/docs/ |
| 3D/React | React Three Fiber | `@react-three/fiber` | https://r3f.docs.pmnd.rs/ |
| Helpers 3D | Drei | `@react-three/drei` | https://drei.docs.pmnd.rs/ |
| Pós-processamento | postprocessing / R3F postprocessing | `postprocessing`, `@react-three/postprocessing` | https://github.com/pmndrs/postprocessing |
| Otimização 3D | glTF Transform (CLI) | `@gltf-transform/cli` | https://gltf-transform.dev/ |
| Estilo (opcional) | Tailwind CSS | `tailwindcss` | https://tailwindcss.com/docs |
| Plataforma web | APIs nativas (View Transitions, Pointer Events, Container Queries…) | — | https://developer.mozilla.org |
| Qualidade | Lighthouse / Core Web Vitals | — | https://developer.chrome.com/docs/lighthouse · https://web.dev/articles/vitals |
| Acessibilidade | WCAG 2.2 | — | https://www.w3.org/TR/WCAG22/ |

## Política de dependências
1. Dependências entram no `package.json` da raiz do app, só depois da aprovação das specs da iniciativa e sem duplicar o que o app já usa.
2. Instalar apenas o que o motion-spec e a arquitetura exigirem (ex.: não instalar Three.js se não houver 3D).
3. Nenhum SDK de API paga, analytics de terceiros ou serviço de hospedagem é adicionado sem pedido explícito.
4. Antes de usar uma API pouco comum, abrir a documentação oficial da versão instalada.

## Implementação no Aprovum
Não há scaffold: o app já existe. Antes de usar uma API do Next.js, leia o guia em `node_modules/next/dist/docs/` (ver `AGENTS.md`).
