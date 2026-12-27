// Diagnóstico do dispositivo e perfis. Resolução de tela NÃO entra na estimativa de capacidade: ela só define o custo por quadro.
export const PROFILES = {
  BASIC:    { pixelRatio: 1,    minScale: .5,  msaa: false, tier: "low",  aniso: 2,  shadow: 0,    shadowRange: 0,  lod: [10, 40],  grass: 16, grassDensity: .35, treeBias: .35, detail: 0, concurrency: 3, budgetMB: 260,  far: 420 },
  STANDARD: { pixelRatio: 1.25, minScale: .6,  msaa: true,  tier: "low",  aniso: 4,  shadow: 1024, shadowRange: 26, lod: [22, 60],  grass: 30, grassDensity: .7,  treeBias: .7,  detail: 0, concurrency: 4, budgetMB: 600,  far: 900 },
  HIGH:     { pixelRatio: 1.75, minScale: .7,  msaa: true,  tier: "high", aniso: 8,  shadow: 2048, shadowRange: 34, lod: [38, 90],  grass: 46, grassDensity: 1,   treeBias: 1,   detail: 1, concurrency: 6, budgetMB: 1300, far: 2200 },
  MAXIMUM:  { pixelRatio: 2,    minScale: .85, msaa: true,  tier: "high", aniso: 16, shadow: 4096, shadowRange: 44, lod: [64, 140], grass: 70, grassDensity: 1,   treeBias: 1.8, detail: 1, concurrency: 8, budgetMB: 2600, far: 2600 },
};
export const ORDER = ["BASIC", "STANDARD", "HIGH", "MAXIMUM"];

export function probe() {
  const c = document.createElement("canvas"), gl = c.getContext("webgl2", { powerPreference: "high-performance", antialias: false }), n = navigator;
  const d = { webgl2: !!gl, webgpu: "gpu" in n, cpuThreads: n.hardwareConcurrency || null, ramGB: n.deviceMemory || null, touch: matchMedia("(pointer: coarse)").matches, screen: `${screen.width}×${screen.height} @${devicePixelRatio}`, os: n.userAgentData?.platform || (/Android|iPhone|iPad|Windows|Mac|Linux/.exec(n.userAgent) || ["?"])[0], gpu: null, software: false, benchMs: null, vram: "não exposta pelo navegador" };
  if (!gl) return d;
  const ex = gl.getExtension("WEBGL_debug_renderer_info"); d.gpu = gl.getParameter(ex ? ex.UNMASKED_RENDERER_WEBGL : gl.RENDERER); d.software = /swiftshader|llvmpipe|software|basic render/i.test(d.gpu); d.maxTexture = gl.getParameter(gl.MAX_TEXTURE_SIZE); d.maxSamples = gl.getParameter(gl.MAX_SAMPLES);
  d.compressed = ["WEBGL_compressed_texture_astc", "EXT_texture_compression_bptc", "WEBGL_compressed_texture_s3tc", "WEBGL_compressed_texture_etc"].filter(e => gl.getExtension(e)).map(e => e.split("_").pop());
  d.benchMs = bench(gl); gl.getExtension("WEBGL_lose_context")?.loseContext(); return d;
}
// carga fixa em 512x512, igual em qualquer tela: mede a GPU, não o monitor
function bench(gl) {
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, "#version 300 es\nvoid main(){vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(q*2.-1.,0,1);}"));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, "#version 300 es\nprecision highp float;uniform float s;out vec4 o;void main(){vec3 v=vec3(gl_FragCoord.xy*.01,s);for(int i=0;i<48;i++)v=fract(sin(v.yzx*1.7+v.zxy)*43.7);o=vec4(v,1);}"));
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null; gl.canvas.width = gl.canvas.height = 512; gl.viewport(0, 0, 512, 512); gl.useProgram(p); const u = gl.getUniformLocation(p, "s"), px = new Uint8Array(4);
  const run = n => { const t = performance.now(); for (let i = 0; i < n; i++) { gl.uniform1f(u, i); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return (performance.now() - t) / n; };
  const a = run(1); if (a > 60) return a; run(4); return run(12);
}
export async function webgpuInfo() { try { const a = await navigator.gpu?.requestAdapter(); if (!a) return null; const i = a.info || {}; return `${i.vendor || "?"} ${i.architecture || ""}`.trim(); } catch { return null; } }
export function choose(d) {
  if (!d.webgl2) return { name: null, why: "WebGL 2 indisponível" };
  if (d.software) return { name: "BASIC", why: "renderização por software (sem GPU)" };
  const b = d.benchMs ?? 9; let i = b < .35 ? 3 : b < 1.1 ? 2 : b < 4 ? 1 : 0; const why = [`teste de GPU ${b.toFixed(2)} ms`];
  if (d.touch && i > 1) { i = 1; why.push("aparelho móvel: limitado por calor e memória"); }
  if (d.ramGB && d.ramGB <= 4 && i > 1) { i = 1; why.push("até 4 GB de RAM"); } if (d.ramGB && d.ramGB <= 2) { i = 0; why.push("2 GB de RAM"); }
  if (d.cpuThreads && d.cpuThreads <= 4 && i > 2) { i = 2; why.push("até 4 threads"); } if (d.maxTexture < 8192 && i > 1) i = 1;
  return { name: ORDER[i], why: why.join("; ") };
}
