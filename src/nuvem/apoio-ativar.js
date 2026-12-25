/* O pedido do botão Ativar Meu Apoio (2026-12-24). Manda só a sessão da conta: o servidor lê o e-mail do login e pergunta
   à APOIA.se (api/apoiadores/ativar). Devolve o estado, ou "indisponivel" quando algo falha no caminho. */

import { cliente } from "./nuvem-sync";

export async function ativarApoio() {
  try {
    const sb = await cliente();
    const token = (await sb?.auth.getSession())?.data?.session?.access_token;
    if (!token) return "indisponivel";
    const resposta = await fetch("/api/apoiadores/ativar", { method: "POST", headers: { Authorization: `Bearer ${token}` } });
    if (!resposta.ok) return "indisponivel";
    return (await resposta.json())?.estado ?? "indisponivel";
  } catch {
    return "indisponivel";
  }
}
