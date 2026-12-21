import { PartnerRefBeacon } from "@/components/partner-ref-beacon";
import type { Metadata, Viewport } from "next";
import { ServiceWorkerRegistration } from "@/components/pwa";
import { VisitaBeacon } from "@/components/visitas/visita-beacon";
import { CookieNotice } from "@/components/legal/cookie-notice";
import { PerfGuard } from "@/components/perf-guard";
import { TiltRoot } from "@/components/tilt/tilt-root";
import { SCRIPT_TEMA } from "@/components/tema/tema";
import "./globals.css";
import "./perf-leve.css";
import "./transicao.css";

export const metadata: Metadata = {
  title: { default: "APROVUM", template: "%s · APROVUM" },
  description: "Estude um tema, artigo ou matéria por vez, com aula completa, três níveis de avaliação e PDF do conteúdo, aulas, questões e revisões.",
  applicationName: "APROVUM",
  appleWebApp: { capable: true, title: "APROVUM", statusBarStyle: "black" },
  formatDetection: { telephone: false },
  icons: {
    icon: [{ url: "/icons/favicon-64.png?v=2", type: "image/png", sizes: "64x64" }],
    apple: [{ url: "/icons/apple-touch-icon.png?v=2", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        {/* aplica o tema escolhido antes da primeira pintura (sem piscar) */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
      </head>
      <body className="min-h-dvh antialiased">
        <a href="#conteudo" className="skip-link">Ir para o conteúdo</a>
        {children}
        <VisitaBeacon />
        <PartnerRefBeacon />
        <CookieNotice />
        <ServiceWorkerRegistration />
        <PerfGuard />
        <TiltRoot />
      </body>
    </html>
  );
}
