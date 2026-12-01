"use client";

import { useEffect, useRef } from "react";
import { signIn } from "@/app/(auth)/actions";
import { initCinematic } from "./cinematic-init";
import { CINEMATIC_BODY } from "./cinematic-body";
import "./cinematic.css";

type Handle = { destroy: () => void; timer: ReturnType<typeof setTimeout> | null };
type Root = HTMLDivElement & { __cz?: Handle | null };

/** Landing pública cinematográfica: cenas com rolagem, cards, Modo Jogo e a tela de acesso ao final. */
export function Cinematic({ loggedIn }: { loggedIn: boolean }) {
  const ref = useRef<Root>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let h = el.__cz;
    if (h?.timer) { clearTimeout(h.timer); h.timer = null; }
    if (!h) {
      const destroy = initCinematic(el, {
        loggedIn,
        auth: async ({ email, senha, lembrar }: { email: string; senha: string; lembrar: boolean }) => {
          const fd = new FormData();
          fd.set("email", email);
          fd.set("password", senha);
          fd.set("rememberField", "1");
          if (lembrar) fd.set("remember", "on");
          const r = await signIn({}, fd);
          const msg = r?.error ?? Object.values(r?.fieldErrors ?? {})[0];
          if (msg) throw new Error(String(Array.isArray(msg) ? msg[0] : msg));
        },
      });
      h = { destroy, timer: null };
      el.__cz = h;
    }
    const cur = h;
    return () => {
      // adia a limpeza: no modo estrito do React o efeito é desmontado e remontado na hora.
      cur.timer = setTimeout(() => { cur.destroy(); el.__cz = null; }, 50);
    };
  }, [loggedIn]);

  return <div ref={ref} className={`cz${loggedIn ? " logged" : ""}`} dangerouslySetInnerHTML={{ __html: CINEMATIC_BODY }} />;
}
