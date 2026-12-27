// Abre o Chromium para shoot.mjs e test_viewer.mjs. O projeto do usuário pode ter um Playwright próprio sem navegador
// baixado: tenta cada instalação encontrada e, por fim, um Chrome/Chromium já existente. Não instala nada.
import { createRequire } from "node:module"; import fs from "node:fs"; import { execSync } from "node:child_process"; import { fileURLToPath } from "node:url";
export async function launch(options = {}) {
  let root = ""; try { root = execSync("npm root -g", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); } catch {}
  const bases = [process.cwd(), fileURLToPath(new URL(".", import.meta.url)), root, "/opt/node22/lib/node_modules", ...(process.env.NODE_PATH || "").split(process.platform === "win32" ? ";" : ":")].filter(Boolean);
  const libs = []; for (const b of bases) { try { const f = createRequire(b + "/x.js").resolve("playwright"); if (!libs.some(l => l.f === f)) libs.push({ f, pw: createRequire(b + "/x.js")("playwright") }); } catch {} }
  if (!libs.length) { console.error("Playwright não encontrado (npm i -D playwright && npx playwright install chromium)"); process.exit(69); }
  const why = []; for (const { f, pw } of libs) { try { return await pw.chromium.launch(options); } catch (e) { why.push(`${f}: ${e.message.split("\n")[0]}`); } }
  const exes = [process.env.CHROME_PATH, "/opt/pw-browsers/chromium", "/usr/bin/google-chrome", "/usr/bin/chromium", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "C:/Program Files/Google/Chrome/Application/chrome.exe"].filter(x => x && fs.existsSync(x));
  for (const executablePath of exes) { try { return await libs[0].pw.chromium.launch({ ...options, executablePath }); } catch (e) { why.push(`${executablePath}: ${e.message.split("\n")[0]}`); } }
  console.error("Nenhum Chromium abriu. Tentativas:\n  " + why.join("\n  ") + "\nInstale com: npx playwright install chromium  (ou aponte CHROME_PATH)"); process.exit(69);
}
