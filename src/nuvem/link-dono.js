/* Fichas por Link, o lado do DONO (etapa 3, 2026-12-02). Guia: docs/fichas-por-link.md, seções 9 e 11.

   Três coisas, sem React, para o assert rodar no Node: as quatro funções do banco que o dono chama, a espera do envio
   da ficha para a nuvem e a máquina de estados do diálogo (link-ui/CompartilharFicha.jsx).

   ⚠ O token é o único segredo do link. Nada daqui o escreve no console.
   ⚠ Este arquivo importa o nuvem-sync.js. Quem o importa é só o diálogo, que chega sob demanda: o App.jsx lê a
   elegibilidade direto da folha link-projecao.js. */
import { ERROS, ESTADOS_DONO, LIMITE_FICHA_NUVEM, RPC, TEXTOS, corpoDaRpc, tokenValido } from "./link-contrato";
import { fichaCompartilhavel } from "./link-projecao";
import { cliente, enviar, lerEstadoNuvem, ouvirNuvem } from "./nuvem-sync";

/** Quanto o diálogo espera a ficha subir antes de desistir. */
export const ESPERA_DO_ENVIO_MS = 15_000;

/* As falhas que o banco não nomeia. */
export const FALHAS = Object.freeze({
  INDISPONIVEL: "indisponivel", // a função não existe neste banco (SQL ainda não colado) ou a nuvem está desligada
  NUVEM: "nuvem", // rede, sessão vencida, resposta que não se entende
});

/* Os extras que o autor pediu na etapa 3 ("Contrato, com extras": o estado de função ausente, os dois botões de provedor
   e o Enviar Link do celular) moram no contrato desde a etapa 4. */
export const ESTADO_INDISPONIVEL = ESTADOS_DONO.INDISPONIVEL;

/** Os textos do diálogo, todos do contrato. */
export const ROTULOS = TEXTOS.dono;

/* ---------------------------------------------------------------- o banco */

/** O erro do supabase-js (ou a exceção do fetch) em um código de ERROS ou de FALHAS. */
export function codigoDaFalha(erro) {
  const mensagem = String(erro?.message ?? "");
  if (Object.values(ERROS).includes(mensagem)) return mensagem;
  if (erro?.code === "PGRST202") return FALHAS.INDISPONIVEL;
  return FALHAS.NUVEM;
}

async function chamar(funcao, { chave, id }, deps) {
  try {
    const sb = await (deps.cliente ?? cliente)();
    if (!sb) return { ok: false, erro: FALHAS.INDISPONIVEL };
    const { data, error } = await sb.rpc(funcao, corpoDaRpc(funcao, chave, String(id)));
    return error ? { ok: false, erro: codigoDaFalha(error) } : { ok: true, dados: data };
  } catch (e) {
    return { ok: false, erro: codigoDaFalha(e) };
  }
}

/* `{ token, criadoEm, atualizadoEm }` do banco. `semLinkVale` é só o link_da_ficha: nas outras, null é resposta estranha. */
function comoLink(resposta, semLinkVale) {
  if (!resposta.ok) return resposta;
  const d = resposta.dados;
  if (d === null && semLinkVale) return { ok: true, link: null };
  if (!d || !tokenValido(d.token)) return { ok: false, erro: FALHAS.NUVEM };
  return { ok: true, link: { token: d.token, criadoEm: d.criadoEm ?? null, atualizadoEm: d.atualizadoEm ?? null } };
}

export const obterLink = async (ref, deps = {}) => comoLink(await chamar(RPC.LINK_DA_FICHA, ref, deps), true);
export const criarLink = async (ref, deps = {}) => comoLink(await chamar(RPC.CRIAR, ref, deps), false);
export const trocarLink = async (ref, deps = {}) => comoLink(await chamar(RPC.TROCAR, ref, deps), false);
export async function revogarLink(ref, deps = {}) {
  const r = await chamar(RPC.REVOGAR, ref, deps);
  return r.ok ? { ok: true, havia: r.dados === true } : r;
}

const PEDIDOS = Object.freeze({ obter: obterLink, criar: criarLink, trocar: trocarLink, revogar: revogarLink });
export const executarPedido = (pedido, ref, deps = {}) => PEDIDOS[pedido](ref, deps);

/* ---------------------------------------------------------------- a ficha na nuvem */

/* ⚠ "N itens recusados" fala do LOTE inteiro, e não desta ficha (etapa 4): qualquer outra linha grande demais acende o
   mesmo aviso. O tamanho DESTA ficha já foi conferido antes (`prepararParaCompartilhar`), então a recusa segue como pronta
   e o banco responde por ela: se a linha não subiu, `link_da_ficha` diz `link_ficha_ausente`, volta a sincronizar uma
   vez e depois vira erro. */
const ehRecusa = (estado) => estado?.fase === "cheia" || /itens recusados/.test(String(estado?.erro ?? "")); // a nuvem cheia também fala do lote

/**
 * Espera o que está no aparelho chegar à nuvem. Resolve com "pronta", "sem_conta", "erro" ou "cancelado".
 *
 * ⚠ `enviar()` do nuvem-sync.js volta na hora quando a nuvem ainda não leu ou quando já há um envio no ar, e o
 * `definir("pronta")` de lá avisa os ouvintes ANTES de o envio se dar por encerrado. Por isso a avaliação vai para o
 * próximo ciclo (`setTimeout`), e só vale como pronta a volta de um `enviar()` pedido daqui.
 */
export function esperarEnvio({
  lerEstado = lerEstadoNuvem, ouvir = ouvirNuvem, mandar = enviar, limiteMs = ESPERA_DO_ENVIO_MS, sinal = null,
} = {}) {
  return new Promise((resolver) => {
    let feito = false;
    let mandando = false;
    let proximo = null;
    let prazo = null;
    let sair = null;
    const cancelar = () => fim("cancelado");
    function fim(resultado) {
      if (feito) return;
      feito = true;
      clearTimeout(prazo);
      clearTimeout(proximo);
      sair?.();
      sinal?.removeEventListener("abort", cancelar);
      resolver(resultado);
    }
    const avaliar = async () => {
      if (feito || mandando) return;
      const antes = lerEstado();
      if (!antes.usuario) {
        // Na abertura a sessão ainda está sendo lida: isso não é "sem conta".
        if (antes.fase !== "sincronizando") fim("sem_conta");
        return;
      }
      if (!["pronta", "erro", "cheia"].includes(antes.fase)) return;
      mandando = true;
      try { await mandar(); } catch { /* o estado da nuvem conta o que houve */ }
      mandando = false;
      const depois = lerEstado();
      if (depois.fase === "pronta") fim("pronta");
      else if (depois.fase === "erro" || depois.fase === "cheia") fim(ehRecusa(depois) ? "pronta" : "erro");
      // Ainda "enviando": o envio no ar não era o nosso. O aviso dele volta aqui.
    };
    const agendar = () => { clearTimeout(proximo); proximo = setTimeout(avaliar, 0); };
    if (sinal?.aborted) { fim("cancelado"); return; }
    sinal?.addEventListener("abort", cancelar);
    sair = ouvir(agendar);
    prazo = setTimeout(() => fim("erro"), limiteMs);
    agendar();
  });
}

/**
 * O caminho até a ficha poder ter link: elegível, cabendo na nuvem, com conta e enviada.
 * Resolve com "pronta", "sem_conta", "grande_demais", "nao_suportada", "indisponivel", "erro" ou "cancelado".
 */
export async function prepararParaCompartilhar({ chave, ficha }, deps = {}) {
  const pode = fichaCompartilhavel(chave, ficha);
  if (!pode.ok) return pode.motivo === ERROS.TIPO_NAO_SUPORTADO ? "nao_suportada" : "erro";
  // Antes da conta: ficha que não sobe não ganha nada com um login.
  if (JSON.stringify(ficha).length > LIMITE_FICHA_NUVEM) return "grande_demais";
  return esperarEnvio(deps);
}

/* ---------------------------------------------------------------- os estados do diálogo */

export const ESTADO_INICIAL = Object.freeze({
  estado: ESTADOS_DONO.ENVIANDO,
  link: null,
  pedido: null, // com CARREGANDO: "obter", "criar", "trocar" ou "revogar"
  revogado: false, // SEM_LINK logo depois de revogar
  repetiu: false, // já voltou uma vez a ENVIANDO por link_ficha_ausente
});

const PREPARO = Object.freeze({
  sem_conta: ESTADOS_DONO.SEM_CONTA,
  grande_demais: ESTADOS_DONO.GRANDE_DEMAIS,
  nao_suportada: ESTADOS_DONO.NAO_SUPORTADA,
  indisponivel: ESTADO_INDISPONIVEL,
  erro: ESTADOS_DONO.ERRO,
});

const ir = (e, estado, mais = {}) => ({ ...e, estado, pedido: null, ...mais });

function falha(e, codigo) {
  if (codigo === ERROS.CONTA_ANONIMA) return ir(e, ESTADOS_DONO.CONTA_ANONIMA, { link: null });
  if (codigo === ERROS.TIPO_NAO_SUPORTADO) return ir(e, ESTADOS_DONO.NAO_SUPORTADA, { link: null });
  // A linha pode estar a caminho: volta a sincronizar uma vez só.
  if (codigo === ERROS.FICHA_AUSENTE && !e.repetiu) return ir(e, ESTADOS_DONO.ENVIANDO, { link: null, repetiu: true });
  if (codigo === FALHAS.INDISPONIVEL) return ir(e, ESTADO_INDISPONIVEL, { link: null });
  return ir(e, ESTADOS_DONO.ERRO, { link: null });
}

/**
 * Pura. Evento que não cabe no estado devolve o MESMO objeto, e é isso que impede resposta atrasada ou toque dobrado.
 * Eventos: `preparo` (resultado), `resposta` (resposta), `criar`, `trocar`, `revogar`, `confirmar`, `cancelar`, `tentar`.
 */
export function proximoEstadoDono(e, evento) {
  const D = ESTADOS_DONO;
  switch (evento?.tipo) {
    case "preparo":
      if (e.estado !== D.ENVIANDO || evento.resultado === "cancelado") return e;
      if (evento.resultado === "pronta") return ir(e, D.CARREGANDO, { pedido: "obter" });
      return ir(e, PREPARO[evento.resultado] ?? D.ERRO);
    case "resposta": {
      if (e.estado !== D.CARREGANDO) return e;
      const r = evento.resposta;
      if (!r?.ok) return falha(e, r?.erro);
      if (e.pedido === "revogar") return ir(e, D.SEM_LINK, { link: null, revogado: true, repetiu: false });
      return ir(e, r.link ? D.COM_LINK : D.SEM_LINK, { link: r.link ?? null, revogado: false, repetiu: false });
    }
    case "criar":
      return e.estado === D.SEM_LINK ? ir(e, D.CARREGANDO, { pedido: "criar", revogado: false }) : e;
    case "trocar":
      return e.estado === D.COM_LINK ? ir(e, D.CONFIRMAR_TROCA) : e;
    case "revogar":
      return e.estado === D.COM_LINK ? ir(e, D.CONFIRMAR_REVOGACAO) : e;
    case "cancelar":
      return e.estado === D.CONFIRMAR_TROCA || e.estado === D.CONFIRMAR_REVOGACAO ? ir(e, D.COM_LINK) : e;
    case "confirmar":
      if (e.estado === D.CONFIRMAR_TROCA) return ir(e, D.CARREGANDO, { pedido: "trocar" });
      if (e.estado === D.CONFIRMAR_REVOGACAO) return ir(e, D.CARREGANDO, { pedido: "revogar" });
      return e;
    case "tentar":
      return e.estado === D.ERRO ? ir(e, D.ENVIANDO, { repetiu: false }) : e;
    default:
      return e;
  }
}
