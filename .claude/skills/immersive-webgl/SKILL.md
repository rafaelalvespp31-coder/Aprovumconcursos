---
name: immersive-webgl
description: Padrões para experiências 3D/WebGL com Three.js e React Three Fiber em Next.js — carregamento, performance, shaders, pós-processamento, integração com scroll, fallbacks e limpeza de memória. Use ao planejar, implementar ou revisar qualquer cena WebGL.
---

# Immersive WebGL

Documentação oficial:
- Three.js: https://threejs.org/docs/ · Manual: https://threejs.org/manual/
- React Three Fiber: https://r3f.docs.pmnd.rs/
- Drei: https://drei.docs.pmnd.rs/

## Quando usar WebGL (e quando não)
Use quando o 3D/shader **é** a experiência ou carrega o conceito (material, luz, espaço, produto). Não use para efeitos que CSS/SVG resolvem (gradientes, blur, parallax simples). Todo WebGL tem custo de bundle, GPU e bateria.

## Instalação (somente na fase de implementação)
```bash
npm install three @react-three/fiber @react-three/drei
npm install -D @types/three
```
Verifique a compatibilidade entre as versões de `@react-three/fiber` e `react` na documentação do R3F antes de instalar.

## Carregamento em Next.js
```tsx
// src/webgl/SceneLoader.tsx
'use client';
import dynamic from 'next/dynamic';

const Scene = dynamic(() => import('./Scene'), {
  ssr: false,
  loading: () => <div className="scene-fallback" aria-hidden="true" />,
});
export default Scene;
```
O fallback deve ser visualmente aceitável (imagem/gradiente da direção de arte), pois também é o que aparece quando WebGL não está disponível.

## Canvas base
```tsx
'use client';
import { Canvas } from '@react-three/fiber';

export default function Scene() {
  return (
    <Canvas
      dpr={[1, 2]}                       // limita pixel ratio
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      camera={{ position: [0, 0, 5], fov: 35 }}
      aria-hidden="true"
    >
      {/* conteúdo */}
    </Canvas>
  );
}
```
- Cenas estáticas ou que só mudam com interação: `frameloop="demand"` e `invalidate()` quando algo mudar.
- Animação por frame: `useFrame((state, delta) => { ... })`. Use `delta` para independência de taxa de quadros. Nunca faça `setState` dentro de `useFrame`; mute refs.
- Drei oferece utilitários como `PerformanceMonitor` (ajuste adaptativo de qualidade), `useGLTF`, `Environment`, `View`. Confira a API na documentação da Drei antes de usar.

## Assets
- Modelos em glTF/GLB, comprimidos (Draco ou Meshopt; `gltf-transform` é a ferramenta CLI de referência).
- Texturas em potência de 2 quando possível; KTX2/Basis para texturas grandes.
- Pré-carregue com `useGLTF.preload(url)` quando a cena for essencial.

## Integração com scroll
- Opção A: ScrollTrigger com `scrub` atualizando um objeto/ref lido no `useFrame`.
- Opção B: `ScrollControls` da Drei (scroll gerenciado pelo canvas). Não misture com Lenis/ScrollTrigger no mesmo trecho sem planejar.
- Documente a escolha no motion-spec.

## Memória e limpeza
- R3F descarta automaticamente objetos declarados em JSX ao desmontar. Recursos criados manualmente (`new THREE.Texture`, `new THREE.BufferGeometry`, render targets) precisam de `.dispose()` no cleanup.
- Em Three.js puro: `renderer.dispose()`, `geometry.dispose()`, `material.dispose()`, `texture.dispose()` e remoção de listeners.
- Verifique `renderer.info.memory` (geometries/textures) antes e depois de navegar entre rotas.

## Shaders
- `ShaderMaterial` com uniforms tipados; atualize `uniforms.uTime.value` no `useFrame`.
- Mantenha precisão (`mediump`) em mobile quando suficiente.
- Comente a intenção visual de cada shader.

## Fallbacks e acessibilidade
- Detectar ausência de WebGL e exibir o fallback estático.
- `prefers-reduced-motion`: pausar animações contínuas ou reduzir a uma pose estática.
- Canvas decorativo com `aria-hidden="true"`; conteúdo essencial sempre em HTML.

## Orçamento sugerido (ajustar por projeto)
- Draw calls < 100 em mobile · triângulos visíveis < 300k em desktop médio · texturas totais < ~20 MB na GPU.

## Checklist
- [ ] Carregado via `dynamic(..., { ssr: false })` com fallback visual
- [ ] `dpr` limitado; `frameloop` adequado
- [ ] Sem `setState` em `useFrame`
- [ ] Assets comprimidos e com preload planejado
- [ ] `dispose` de recursos manuais; memória estável entre rotas
- [ ] Fallback sem WebGL e com movimento reduzido
