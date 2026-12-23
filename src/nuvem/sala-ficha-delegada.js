/* A FICHA DE QUEM RECEBEU A DELEGAÇÃO COM MOVER E AGIR (VTT, decisão A6 do autor, 2026-12-22).

   Uma sessão por DELEGAÇÃO (e não só por combatente): a retomada seguida de uma concessão nova nasce outra, e nada da antiga vai
   junto. Quem escreve é sempre `loja.escritas` (sala-delegacao.js), que troca a recusa do banco por Controle Retomado.

   ⚠ NUNCA PELA LOJA DA SESSÃO (ficha/sessao-loja.js): ela grava em `fm_ficha_sessao_afty_v1:<id>`, que sobe na nuvem pessoal de quem
   está com o aparelho. A ficha é de outra pessoa, então aqui tudo mora na memória.

   ⚠ NADA ATRASADO. O que vai ao banco é uma transformação, que o cliente refaz a cada tentativa (sem rede, ou no conflito de versão).
   Ela só devolve dados enquanto ESTA delegação vale. Acabou, está em Intervenção ou a linha sumiu: não há o que gravar.

   ⚠ CADA EDIÇÃO RODA UMA VEZ. O passo da Ficha pode sortear dado e criar id. Guarda-se o antes e o depois dele, e o que vai por cima
   da versão do banco é a diferença (`reaplicarSobre`, relativa em Vida, PE e Alma).

   Puro, sem React. */

/* Os motores entram PRIMEIRO (ver o topo de encontros/modelo.js). */
import { MOTORES } from "../systems/afty/encontros/motores/index";
import { MOTOR } from "../systems/afty/encontros/modelo";
import { reaplicarSobre } from "../systems/afty/encontros/usar-encontro";
import { ESCOPO, MOTIVO } from "../systems/afty/encontros/vtt/contrato-delegacao";
import { RECUSAS } from "../systems/afty/encontros/vtt/contrato-sala";
import { aplicarAddons, epocaAddons, unirAddons } from "../systems/afty/afty-addons";
import { APLICADOR_PROPRIO } from "../systems/afty/ficha/ficha-uso-estado";
import { sistemaGravado } from "../systems/afty/afty-sistema";
import { estavel, parteDe } from "./sala-cliente";
import { rolagemParaASala, rolagensNovas } from "./sala-telas";

const ESPERA_SEM_REDE = 3000;

/** O motor de uma ficha da Sala. A da 2.5.2 não tem marca de sistema (como em encontros/listas.js). */
export const motorDaFicha = (ficha) => (sistemaGravado(ficha) ? MOTORES[MOTOR.AFTY] : MOTORES[MOTOR.M252]);

/**
 * O que esta conta controla por delegação com Mover e Agir: `[{ id, combatente, nome, temFicha }]`, com o `id` da delegação. Só Mover
 * e a delegação em Intervenção ficam de fora. `delegacao` é o `ler()` da loja, ou null.
 */
export function controladasPorDelegacao(retrato, delegacao) {
  const menu = delegacao?.menu;
  if (!menu) return [];
  return Object.values(retrato?.resumos ?? {})
    .filter((r) => menu.escopoMeu(r.combatente) === ESCOPO.MOVER_E_AGIR)
    .map((r) => ({ id: menu.ativa(r.combatente).id, combatente: r.combatente, nome: r.nome, temFicha: r.tipo !== "marcador" }))
    .sort((a, b) => String(a.nome).localeCompare(String(b.nome), "pt-BR"));
}

/** O aviso de quem perdeu a delegação `id`, ou null quando foi ele que devolveu. */
export const avisoDaPerda = (delegacao, id) => (
  delegacao?.delegacoes?.find((d) => d.id === id)?.motivo === MOTIVO.DEVOLVIDA ? null : RECUSAS.CONTROLE_RETOMADO
);

/**
 * A sessão viva de um combatente delegado. `loja` é a da delegação e `id` a delegação que a sustenta. `ficha()` devolve a ficha de
 * agora e `minhas()` as do aparelho (os Addons das duas entram juntos, porque o registro é global).
 *
 * `ler()` devolve `{ estado, derivado }` (o mesmo objeto até mudar) ou null enquanto a sessão não chegou.
 */
export function criarSessaoDelegada({
  cliente, loja, id, combatente, ficha, minhas = () => [], aoErro = null,
  agendar = (fn, ms) => setTimeout(fn, ms), cancelar = (t) => clearTimeout(t),
}) {
  const motor = motorDaFicha(ficha());
  const ouvintes = new Set();
  let base = null; // { versao, dados }: a última do banco, normalizada
  let pendentes = []; // [{ antes, depois }]: o que ainda não gravou
  let tentativa = null; // { texto, lote }: o que foi mandado e ficou sem resposta
  let vista = null;
  let subindo = false;
  let solta = false; // a tela fechou: o que está na fila termina, e depois ela para de ouvir
  let fim = false;
  let timer = null;

  const vale = () => {
    if (fim) return false;
    const { menu } = loja.ler();
    return menu.ativa(combatente)?.id === id && menu.escopoMeu(combatente) === ESCOPO.MOVER_E_AGIR;
  };
  const derivar = (estado) => {
    try {
      aplicarAddons(unirAddons([...minhas(), ficha()]).pacotes);
      return motor.derivar(ficha(), estado, epocaAddons());
    } catch {
      return null;
    }
  };
  const normal = (dados) => {
    // Os máximos vêm do derive: o que falta na sessão nasce cheio, como na loja da Ficha.
    const d = derivar(motor.normalizarEstado(dados, null));
    return motor.aparar(motor.normalizarEstado(dados, d), d);
  };
  const porCima = (dados, edicoes) => edicoes.reduce((s, e) => reaplicarSobre(s, e.antes, e.depois, motor), dados);

  function mostrar(estado) {
    vista = Object.freeze({ estado, derivado: derivar(estado) });
    for (const f of [...ouvintes]) f();
  }
  function parar() {
    if (fim) return;
    fim = true;
    pendentes = [];
    cancelar(timer);
    sairDoCliente();
    sairDaLoja();
  }

  /* Durante a gravação a versão nova espera: o cliente avisa que guardou antes de a promessa voltar, e a edição entraria duas vezes. */
  function receber() {
    if (subindo) return;
    if (!vale()) { parar(); return; }
    const linha = parteDe(cliente.ler(), combatente, "sessao");
    if (!linha?.dados || (base && Number(linha.versao) <= Number(base.versao))) return;
    // A gravação sem resposta que tinha entrado: aplicar de novo dobraria o dano.
    if (tentativa && linha.atualizado_por === cliente.ler().eu.conta && estavel(linha.dados) === tentativa.texto) entrou(tentativa.lote, linha);
    else { base = { versao: linha.versao, dados: normal(linha.dados) }; mostrar(porCima(base.dados, pendentes)); }
  }

  /* O lote está no banco. O resumo e as rolagens vão atrás, e a falha deles não segura a sessão. O id da linha é o da rolagem: repetir
     não duplica. */
  function entrou(lote, linha) {
    tentativa = null;
    pendentes = pendentes.slice(lote.length);
    base = { versao: linha.versao, dados: normal(linha.dados) };
    mostrar(porCima(base.dados, pendentes));
    const falhou = (e) => falha(e, { fila: false });
    const resumo = vista.derivado && motor.resumo(vista.estado, vista.derivado);
    if (resumo) loja.escritas.publicarResumo(combatente, resumo).catch(falhou);
    for (const rol of lote.flatMap((e) => rolagensNovas(e.antes, e.depois))) {
      loja.escritas.registrar("rolagem", {
        id: `rol:${rol.id}`, combatente, autor: { combatente }, rolagem: rolagemParaASala(rol),
      }).catch(falhou);
    }
  }

  async function subir() {
    if (subindo || !pendentes.length || !vale()) return;
    const lote = pendentes;
    subindo = true;
    let esperar = false;
    try {
      const r = await loja.escritas.gravarParte(combatente, "sessao", (remota) => {
        if (!remota || !vale()) return null;
        const novos = porCima(normal(remota), lote);
        tentativa = { texto: estavel(novos), lote };
        return novos;
      });
      if (!vale()) { parar(); return; }
      if (!r.dados) throw Object.assign(new Error("Ficha Ausente"), { codigo: "Ficha Ausente" });
      entrou(lote, r);
    } catch (e) {
      esperar = falha(e, { fila: true });
    } finally {
      subindo = false;
      if (!fim) {
        receber();
        if (pendentes.length) {
          if (esperar) timer = agendar(subir, ESPERA_SEM_REDE);
          else subir();
        } else if (solta) parar();
      }
    }
  }

  /* Devolve true quando vale tentar de novo. A edição que o banco recusou por outro motivo sai da tela: ela não aconteceu. */
  function falha(e, { fila }) {
    console.warn("[sala] ficha delegada", e?.codigo ?? e);
    const jaAcabou = fim;
    if (e?.codigo === RECUSAS.CONTROLE_RETOMADO || !vale()) {
      parar();
      if (!jaAcabou && avisoDaPerda(loja.ler(), id)) aoErro?.(RECUSAS.CONTROLE_RETOMADO);
      return false;
    }
    aoErro?.(e?.codigo ?? "Falha na Sala");
    if (!fila || e?.rede || e?.codigo === RECUSAS.VERSAO_MUDOU) return true;
    pendentes = [];
    if (base) mostrar(base.dados);
    return false;
  }

  /** A mudança de quem está com a ficha: `fn(estado) -> estado`, a forma do `onSessao` da Ficha. Aparece na hora e sobe em seguida. */
  function atualizar(fn) {
    if (!vista || !vale()) return;
    const antes = vista.estado;
    const depois = motor.aparar(fn(antes), vista.derivado);
    if (!depois || depois === antes) return;
    pendentes = [...pendentes, { antes, depois }];
    mostrar(depois);
    cancelar(timer);
    subir();
  }

  const sairDoCliente = cliente.ouvir(receber);
  const sairDaLoja = loja.ouvir(() => { if (!vale()) parar(); });
  receber();

  return {
    motor,
    ler: () => vista,
    ouvir(f) { ouvintes.add(f); return () => { ouvintes.delete(f); }; },
    atualizar,
    /** A tela fechou. O que já foi feito ainda grava, se a delegação continuar valendo. */
    soltar() { solta = true; if (!pendentes.length && !subindo) parar(); },
  };
}

/**
 * As `acoes` que o painel da criatura da 2.5.2 chama (PainelCriatura252.jsx), por cima da sessão delegada. Os Ajustes de Combate
 * mudam a ficha, que é só do dono. `vezId()` diz de quem é a vez: a condição guarda quem aplicou, e é no turno dele que a duração desce.
 */
export function acoesDa252(sessao, { combatente, vezId = () => null, aoErro = null } = {}) {
  const { motor } = sessao;
  const verbo = (nome, ...args) => {
    try {
      sessao.atualizar((s) => motor[nome](s, sessao.ler().derivado, ...args));
    } catch (e) {
      aoErro?.(e?.message ?? "Ficha sem Cálculo");
    }
  };
  const VERBOS = {
    gastarPe: (e) => verbo("gastarPe", e.valor),
    recuperarPe: (e) => verbo("recuperarPe", e.valor),
    alma: (e) => verbo("alma", e),
    condicao: ({ aplicadorId = null, ...e }) => sessao.atualizar((s) => {
      const quem = aplicadorId ?? combatente;
      return motor.marcarAplicador(s, motor.condicao(s, sessao.ler().derivado, e), {
        aplicadorId: quem === combatente ? APLICADOR_PROPRIO : quem, noTurno: vezId() === quem,
      });
    }),
  };
  return {
    sessao: (_id, fn) => sessao.atualizar(fn),
    dano: (_id, valor) => verbo("aplicarDano", valor),
    cura: (_id, valor) => verbo("aplicarCura", valor),
    operar: ({ tipo, entrada }) => VERBOS[tipo]?.(entrada),
    ajustarCombate: () => aoErro?.("Ajuste Indisponível na Ficha Delegada"),
  };
}
