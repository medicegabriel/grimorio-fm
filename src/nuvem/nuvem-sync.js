/* Sincronização do localStorage com o Supabase.

   O NAVEGADOR CONTINUA SENDO A CÓPIA DE TRABALHO. Construir e usar a ficha nunca
   espera a rede: o app lê e grava o localStorage como sempre, e este módulo
   copia as mudanças para a nuvem em segundo plano, alguns segundos depois da
   última gravação. Por isso nenhum componente sabe que a nuvem existe.

   Três travas contra perda de dado:
   1. Nada sobe antes da primeira leitura da nuvem nesta sessão. O app grava ao
      montar (migrações silenciosas, rascunho), e subir isso antes de ler
      sobrescreveria dado mais novo de outro aparelho.
   2. A leitura entra no localStorage ANTES de o React montar (main.jsx espera
      até 2,5 s). Se a rede atrasar, a leitura tardia grava e recarrega a página,
      em vez de escrever por baixo de hooks vivos que regravariam o antigo.
   3. Ficha vai uma linha por ficha (tabela `fichas`), com apagamento marcado.
      Um bloco por chave ressuscitaria ficha apagada e subiria o inventário
      inteiro a cada edição. As demais chaves vão inteiras (tabela `chaves`).

   O retrato do que já está na nuvem (`nuvem_estado_v1`) guarda só ids e hashes,
   alguns bytes por ficha. Ele fica fora da sincronização (não começa com fm_). */

import {
  nuvemAtiva, SUPABASE_URL, SUPABASE_ANON_KEY,
  chaveDaPessoa, ehChaveDeFichas, temSessaoOuRetorno, destinoDoLogin,
} from "./nuvem-config";
import { paginaDaSala, paginaLeOMapa } from "../systems/afty/encontros/rota-encontros";
import { limitarRemovidos, normalizarRemovidos } from "../systems/afty/encontros/vtt/contrato-chave";

const CHAVE_ESTADO = "nuvem_estado_v1";
const ESPERA_ENVIO_MS = 3000;
const LOTE_FICHAS = 50;
const LIMITE_LINHA = 1_900_000; // abaixo dos checks de tamanho do supabase/esquema.sql
// Recusa do próprio dado (check, tipo, tamanho), e não de rede ou de sessão.
const ehRecusaDeDado = (e) => /^(22|23)/.test(String(e?.code ?? "")) || e?.status === 413;
// A conta passou da cota da nuvem (supabase/migrations/20261223120000_cota_da_nuvem.sql). É a única recusa que passa sozinha:
// a linha fica como não enviada e sobe quando houver espaço.
const ehNuvemCheia = (e) => e?.code === "22GNC";
// Depois de tantas recusas por cota numa tabela, o resto do lote espera o próximo envio.
const RECUSAS_POR_COTA = 20;

// ---------------------------------------------------------------- estado visível
let estado = { fase: "desligada", usuario: null, leituraInicial: null };
const ouvintes = new Set();
function definir(parcial) {
  estado = { ...estado, ...parcial };
  ouvintes.forEach((f) => f());
}
export const lerEstadoNuvem = () => estado;
export const lerLeituraInicial = () => estado.leituraInicial;
export function ouvirNuvem(f) { ouvintes.add(f); return () => ouvintes.delete(f); }

// ---------------------------------------------------------------- cliente
let clientePromessa = null;
export function cliente() {
  if (!nuvemAtiva) return Promise.resolve(null);
  clientePromessa ??= import("@supabase/supabase-js").then(({ createClient }) =>
    createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" },
    }));
  return clientePromessa;
}

// ---------------------------------------------------------------- utilidades
function hash(texto) {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36) + ":" + texto.length.toString(36);
}
const parse = (texto) => { try { return JSON.parse(texto); } catch { return undefined; } };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

const setOriginal = typeof Storage !== "undefined" ? Storage.prototype.setItem : null;
const removeOriginal = typeof Storage !== "undefined" ? Storage.prototype.removeItem : null;
function gravarCru(chave, valor) {
  try {
    if (valor == null) removeOriginal.call(localStorage, chave);
    else setOriginal.call(localStorage, chave, valor);
  } catch { /* cota cheia: o próximo envio tenta de novo */ }
}

// Um `null` aqui é chave listada que este build não lê (ver `foraDaSincronia`), nunca chave apagada: a apagada nem é listada.
function lerLocal() {
  const tudo = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (chaveDaPessoa(k)) tudo[k] = localStorage.getItem(k);
    }
  } catch { /* armazenamento bloqueado */ }
  return tudo;
}

function lerRetrato() {
  const r = parse(localStorage.getItem(CHAVE_ESTADO) ?? "");
  return r && typeof r === "object" ? r : null;
}
function gravarRetrato(r) {
  try { setOriginal.call(localStorage, CHAVE_ESTADO, JSON.stringify(r)); } catch { /* ignora */ }
}

/* A CHAVE QUE ESTE BUILD NÃO CONHECE (2026-12-07). Um prefixo pesado novo mora no IndexedDB, e um build mais velho que
   ele não o enxerga: uma reversão na Vercel, ou uma aba antiga ainda aberta quando outra aba já roda o build novo. Sem
   esta regra o envio desse build dava a chave por apagada. Na reversão a chave some da leitura, e família de 1 ou 2
   chaves saía da nuvem, porque a trava 3 só segura de `MIN_LISTA_TRAVADA` para cima. Na aba antiga a escrita da outra
   aba deixava a chave listada e lida como nula, e a família inteira saía, de qualquer tamanho.
   Agora ela fica de fora da sincronização inteira: não sobe, não é apagada lá, o download não escreve por cima, o
   retrato guarda o que já sabia e o cursor da leitura para antes da linha dela (`cursorDaLeitura`), para o build que a
   conhecer baixar o que mudou nesse meio tempo. As duas fontes são as chaves que o armazém deixou só no banco (`desconhecidas`, lidas
   pela ponte `globalThis.__fmArmazem` para não mudar o grafo de imports) e a chave listada que volta nula na leitura.
   ⚠ Só protege um build que já tem esta regra. Aba aberta com um build anterior a ela segue exposta, e é por isso que
   prefixo novo ainda entra sozinho num push antes do código que o grava (o piso de reversão). */
function desconhecidasDoArmazem() {
  try { return globalThis.__fmArmazem?.desconhecidas?.() ?? new Set(); } catch { return new Set(); }
}

/* O ARMAZÉM DESLIGADO NUM APARELHO JÁ MIGRADO (2026-12-07). Com a marca de migrado (`MARCA_MIGRADO` de
   src/armazem/armazem.js), as chaves pesadas moram só no IndexedDB. Se o banco der erro ou passar do teto nesta abertura,
   o armazém não liga, a leitura não enxerga essas chaves e `desconhecidas` fica vazia. As travas seguravam a lista grande
   e a família com 3 ou mais, mas uma lista de 1 ou 2 fichas e uma família de 1 ou 2 rascunhos saíam da nuvem, e o
   apagamento descia para os outros aparelhos.
   Agora, nessa abertura, a nuvem lê e sobe, mas nenhum apagamento sai daqui: nem a ficha marcada como apagada nem a
   chave apagada. O retrato segue conhecendo o que ficou retido, como na trava 1, para a próxima abertura comparar com a
   lista inteira. Sem a ponte (o navegador sumiu com o IndexedDB depois da migração) vale o mesmo.
   O preço: apagar algo numa abertura assim não chega aos outros aparelhos. Fica o aviso no console. */
const MARCA_MIGRADO = "armazem_migrado_aparelho_v1";
function armazemFaltandoNoMigrado() {
  try {
    if (localStorage.getItem(MARCA_MIGRADO) !== "1") return false;
    return globalThis.__fmArmazem?.ligado?.() !== true;
  } catch { return true; }
}
/* O teste de "fica de fora": a chave anotada pelo armazém, a listada que volta nula e toda chave por item (com ":") da
   mesma família de uma delas. Este build não entende a família, então não mexe em nenhuma: sem isso, uma irmã ausente
   sairia da nuvem porque a nula deixava a família parecer viva aqui (trava 3). */
function foraDaSincronia(local, desconhecidas) {
  const nulas = Object.keys(local).filter((k) => local[k] === null);
  const familias = new Set([...desconhecidas, ...nulas].filter((k) => k.includes(":")).map(familiaDaChave));
  return (chave) => desconhecidas.has(chave) || (Object.hasOwn(local, chave) && local[chave] === null)
    || (chave.includes(":") && familias.has(familiaDaChave(chave)));
}

// ---------------------------------------------------------------- mesclagem
/* Junta duas listas de objetos com `id`. `preferirRemoto(l, r)` decide o
   conflito. A ordem é a local, e o que só existe na nuvem entra no fim. */
function unirPorId(local, remoto, preferirRemoto, idsQueSairamAqui) {
  const porId = new Map(remoto.map((r) => [r.id, r]));
  const saida = [];
  for (const l of local) {
    const r = porId.get(l?.id);
    if (r) { saida.push(preferirRemoto(l, r) ? r : l); porId.delete(l.id); } else saida.push(l);
  }
  for (const [id, r] of porId) if (!idsQueSairamAqui?.has(id)) saida.push(r);
  return saida;
}
// Lista vazia também conta: "[]" gravado por uma visita não pode jogar fora a lista de lá.
const listaDeIds = (v) => Array.isArray(v) && v.every((x) => x && typeof x === "object" && "id" in x);

/* Devolve o que gravar no localStorage e o retrato do que a nuvem tem agora.

   Com `retratoAntigo` do mesmo usuário a leitura é INCREMENTAL: as linhas são só
   as mudadas desde o último cursor, e o que não veio é o que o retrato já diz.
   Sem ele (primeiro login do aparelho) as linhas são a nuvem inteira.
   A chave que este build não conhece fica como está, aqui e no retrato (ver `foraDaSincronia`). */
function mesclar(local, todasFichas, todasChaves, retratoAntigo, desconhecidas = new Set()) {
  const fora = foraDaSincronia(local, desconhecidas);
  const linhasFichas = todasFichas.filter((l) => !fora(l.chave));
  const linhasChaves = todasChaves.filter((l) => !fora(l.chave));
  const gravar = {};
  const retrato = retratoAntigo
    ? { fichas: structuredClone(retratoAntigo.fichas ?? {}), chaves: { ...(retratoAntigo.chaves ?? {}) } }
    : { fichas: {}, chaves: {} };

  // Fichas, uma linha por ficha.
  const remotoPorChave = {};
  for (const linha of linhasFichas) {
    (remotoPorChave[linha.chave] ??= []).push(linha);
    const doRetrato = (retrato.fichas[linha.chave] ??= {});
    if (linha.apagado) delete doRetrato[linha.id];
    else doRetrato[linha.id] = hash(JSON.stringify(linha.dados));
  }
  const chavesDeFichas = new Set([...Object.keys(remotoPorChave), ...Object.keys(local).filter(ehChaveDeFichas)]);
  for (const chave of chavesDeFichas) {
    if (fora(chave)) continue;
    const linhas = remotoPorChave[chave] ?? [];
    const lista = parse(local[chave] ?? "[]");
    const atual = Array.isArray(lista) ? lista : [];
    const apagadas = new Map(linhas.filter((l) => l.apagado).map((l) => [l.id, l.atualizado_em]));
    // Apagada na nuvem: sai daqui, salvo se foi editada aqui depois do apagamento.
    const mantidas = atual.filter((f) => {
      const quando = apagadas.get(f?.id);
      return !quando || String(f.updatedAt ?? "") > String(quando);
    });
    const vivas = linhas.filter((l) => !l.apagado).map((l) => l.dados);
    const antigas = retratoAntigo?.fichas?.[chave] ?? {};
    const sairamAqui = new Set(Object.keys(antigas).filter((id) => !atual.some((f) => f?.id === id)));
    const unida = unirPorId(mantidas, vivas,
      (l, r) => String(r.updatedAt ?? "") > String(l.updatedAt ?? ""), sairamAqui);
    const texto = JSON.stringify(unida);
    if (texto !== (local[chave] ?? "[]")) gravar[chave] = texto;
  }

  // Demais chaves, inteiras.
  const remotoChaves = Object.fromEntries(linhasChaves.map((l) => [l.chave, l.valor]));
  for (const [chave, valor] of Object.entries(remotoChaves)) retrato.chaves[chave] = hash(valor);
  const todas = new Set([...Object.keys(remotoChaves), ...Object.keys(local).filter((k) => !ehChaveDeFichas(k))]);
  for (const chave of todas) {
    if (fora(chave)) continue;
    const r = remotoChaves[chave];
    const l = local[chave];
    const antes = retratoAntigo?.chaves?.[chave];
    if (r == null) continue; // só aqui: o envio sobe
    if (l == null) { if (!antes) gravar[chave] = r; continue; } // apagada aqui: o envio apaga lá
    if (l === r) continue;
    const mexidaAqui = antes ? hash(l) !== antes : true;
    if (!mexidaAqui) { gravar[chave] = r; continue; }
    const lv = parse(l), rv = parse(r);
    if (retratoAntigo) continue; // mexida aqui depois do último envio: a local fica e sobe
    // Primeiro login deste aparelho: lista com id se une, o resto a nuvem manda.
    gravar[chave] = listaDeIds(lv) && listaDeIds(rv) ? JSON.stringify(unirPorId(lv, rv, () => true)) : r;
  }
  return { gravar, retrato };
}

/* A mesclagem que a conexão usa: a de cima sem as chaves do VTT (ver "chaves do VTT", abaixo). As duas famílias não entram
   nem pelo aparelho, nem pela leitura, nem pelo retrato, nem pela lista do armazém. */
function mesclarGenerico(local, todasFichas, todasChaves, retratoAntigo, desconhecidas = new Set()) {
  return mesclar(semVtt(local), todasFichas, todasChaves.filter((l) => !ehChaveVtt(l.chave)), retratoSemVtt(retratoAntigo),
    desconhecidasSemVtt(desconhecidas));
}

// ---------------------------------------------------------------- leitura
async function lerTabela(sb, tabela, colunas, desde) {
  const linhas = [];
  const passo = 1000;
  for (let de = 0; ; de += passo) {
    let q = sb.from(tabela).select(colunas);
    if (desde) q = q.gt("atualizado_em", desde);
    const { data, error } = await q.order("atualizado_em").range(de, de + passo - 1);
    if (error) throw error;
    linhas.push(...data);
    if (data.length < passo) return linhas;
  }
}

/* O cursor da próxima leitura incremental: a hora da linha mais nova lida. A linha de uma chave que ficou de fora
   (`foraDaSincronia`) não conta, e o cursor para antes da mais antiga delas. Assim o build que conhecer a chave lê essa linha
   de novo e a mescla, em vez de seguir com a cópia velha do aparelho. Até lá cada leitura repete essas linhas, o que é
   inofensivo. A comparação de texto vale entre horas do servidor, que vêm no mesmo formato, e o cursor recuado (que vem
   de `toISOString`) só erra para o lado de ler de novo. */
function cursorDaLeitura(cursorAntigo, linhas, fora) {
  let cursor = cursorAntigo;
  let antesDe = null;
  for (const l of linhas) {
    if (fora(l.chave)) {
      if (!antesDe || Date.parse(l.atualizado_em) < Date.parse(antesDe)) antesDe = l.atualizado_em;
      continue;
    }
    if (!cursor || l.atualizado_em > cursor) cursor = l.atualizado_em;
  }
  if (antesDe && (!cursor || Date.parse(cursor) >= Date.parse(antesDe))) {
    cursor = new Date(Date.parse(antesDe) - 1).toISOString();
  }
  return cursor ?? new Date(0).toISOString();
}

// ---------------------------------------------------------------- envio
let pronta = false;
let usuarioId = null;
let retrato = null;
let timer = null;
let enviando = false;
let pendente = false;

function agendar() {
  if (!pronta) return;
  clearTimeout(timer);
  timer = setTimeout(enviar, ESPERA_ENVIO_MS);
}

/* A TRAVA DE APAGAMENTO (2026-11-28, antes do armazém em IndexedDB). As chaves pesadas vão sair do localStorage para o
   IndexedDB, e um build sem armazém (um rollback da Vercel, por exemplo) veria o inventário VAZIO. Sem esta trava, o envio
   desse build marcaria toda ficha como apagada e apagaria as chaves na nuvem, e o apagamento desceria para todo aparelho.
   1. Lista de fichas que perdeu `MIN_LISTA_TRAVADA` fichas ou mais E mais da metade (ausente, "[]", ou ausente e depois
      com uma ficha nova): nenhum apagamento daquela chave sobe. O retrato segue conhecendo as fichas, então a trava vale
      de novo no próximo envio.
   2. Chave inteira ausente aqui: só uma chave POR ITEM (com ":" no nome, como rascunho e sessão de ficha) pode ser apagada
      na nuvem. As chaves de lista (Encontros, Addons, Pastas, modelos) nunca são apagadas lá por estarem ausentes aqui.
   3. Família de chaves por item (o prefixo antes do ":") que sumiu INTEIRA daqui, com `MIN_LISTA_TRAVADA` ou mais no
      retrato: nenhuma sobe como apagada. É o rascunho e a sessão de todas as fichas sumindo de uma vez.
   O preço: apagar TODAS as fichas de uma lista grande não chega aos outros aparelhos. Fica o aviso no console. */
const MIN_LISTA_TRAVADA = 3;
const familiaDaChave = (chave) => chave.slice(0, chave.indexOf(":"));

/* O que o envio faria, sem rede. Pura, para os asserts. `semApagar` é o armazém desligado num aparelho já migrado
   (`armazemFaltandoNoMigrado`): todo apagamento fica retido, e o resto sobe. */
function planejarEnvio(local, retratoAtual, usuario, agora, desconhecidas = new Set(), semApagar = false) {
  const novo = { usuario, fichas: structuredClone(retratoAtual.fichas ?? {}), chaves: { ...(retratoAtual.chaves ?? {}) } };
  const subirFichas = [];
  const subirChaves = [];
  const apagarChaves = [];
  const travadas = [];
  const deFora = [];
  const fora = foraDaSincronia(local, desconhecidas);

  const chaves = new Set([...Object.keys(local), ...Object.keys(novo.fichas), ...Object.keys(novo.chaves)]);
  // Famílias de chave por item que ainda têm alguém aqui (trava 3).
  const familiasVivas = new Set(Object.keys(local).filter((k) => k.includes(":")).map(familiaDaChave));
  const porFamilia = {};
  for (const k of Object.keys(novo.chaves)) if (k.includes(":")) porFamilia[familiaDaChave(k)] = (porFamilia[familiaDaChave(k)] ?? 0) + 1;

  for (const chave of chaves) {
    // Chave que este build não conhece: o retrato segue como estava, nada sobe e nada é apagado.
    if (fora(chave)) { deFora.push(chave); continue; }
    if (ehChaveDeFichas(chave)) {
      const lista = parse(local[chave] ?? "[]");
      const atual = Array.isArray(lista) ? lista : [];
      const antes = novo.fichas[chave] ?? {};
      const depois = {};
      for (const f of atual) {
        if (!f || typeof f !== "object" || !f.id) continue;
        const h = hash(JSON.stringify(f));
        depois[f.id] = h;
        if (antes[f.id] !== h) subirFichas.push({ user_id: usuario, chave, id: String(f.id), dados: f, apagado: false, atualizado_em: agora });
      }
      const sairam = Object.keys(antes).filter((id) => !(id in depois));
      /* Trava 1: sumiram MIN_LISTA_TRAVADA ou mais E mais da metade da lista (a lista ausente seguida de uma ficha nova
         criada também cai aqui). O retrato guarda as antigas e as novas, para a nova não subir de novo a cada envio.
         Com o armazém desligado num aparelho já migrado (`semApagar`), qualquer ficha que saiu fica retida do mesmo jeito. */
      if ((semApagar && sairam.length) || (sairam.length >= MIN_LISTA_TRAVADA && sairam.length > Object.keys(antes).length / 2)) {
        travadas.push(chave);
        novo.fichas[chave] = { ...antes, ...depois };
        continue;
      }
      for (const id of sairam) subirFichas.push({ user_id: usuario, chave, id, dados: null, apagado: true, atualizado_em: agora });
      novo.fichas[chave] = depois;
    } else {
      const v = local[chave];
      if (v == null) {
        if (!novo.chaves[chave]) continue;
        if (semApagar) { travadas.push(chave); continue; } // armazém desligado num aparelho já migrado
        const porItem = chave.includes(":");
        const familiaSumiu = porItem && !familiasVivas.has(familiaDaChave(chave)) && porFamilia[familiaDaChave(chave)] >= MIN_LISTA_TRAVADA;
        if (!porItem || familiaSumiu) { travadas.push(chave); continue; } // travas 2 e 3
        apagarChaves.push(chave);
        delete novo.chaves[chave];
      } else {
        const h = hash(v);
        if (novo.chaves[chave] !== h) { subirChaves.push({ user_id: usuario, chave, valor: v, atualizado_em: agora }); novo.chaves[chave] = h; }
      }
    }
  }
  return { novo, subirFichas, subirChaves, apagarChaves, travadas, deFora };
}

/* O envio que o `enviar` usa: o de cima sem as chaves do VTT. Nenhuma sobe, nenhuma é apagada por ausência, e o retrato que
   sai daqui esquece a que um build anterior tenha posto nele. */
function planejarEnvioGenerico(local, retratoAtual, usuario, agora, desconhecidas = new Set(), semApagar = false) {
  return planejarEnvio(semVtt(local), retratoSemVtt(retratoAtual), usuario, agora, desconhecidasSemVtt(desconhecidas), semApagar);
}

// ---------------------------------------------------------------- chaves do VTT (C-22)
/* AS CHAVES DO VTT NA NUVEM PESSOAL (contrato C-22, tarefa T-63, 2026-12-08). Plano VTT v1.2, seções 1.4, 4.2 e 4.6.
   `afty_vtt_v1:<encontroId>` (C-01) e `afty_cena_v1:<id>` (C-02) NUNCA passam pela sincronização genérica: a chave inteira
   contra a chave inteira perderia mapa e cena entre dois aparelhos, e a ausência no aparelho apagaria na nuvem. Elas saem
   da entrada de `mesclar` e de `planejarEnvio` (`mesclarGenerico` e `planejarEnvioGenerico`) e vão pelas três RPCs de
   supabase/migrations/20261208190132_guarda_chaves_vtt.sql, com versão por chave e lápide:
   - Ler (`lerVtt`, na conexão): as linhas e as lápides desde o cursor. Chave parada aqui recebe a da nuvem, chave mexida
     aqui espera o envio, e a lápide apaga a cópia daqui.
   - Enviar (`enviarVtt`): chave mexida aqui grava com a versão base. Conflito NÃO é erro: a chave do VTT funde por token (a
     `versao` de cada token decide, o empate fica com a nuvem e o token de um lado só fica) e grava de novo, e a cena daqui
     vira Cópia de Conflito, com id novo e o aviso Mudou em Outro Aparelho. Apagada também não é erro: a cópia daqui sai, e
     a cena mexida aqui vira Cópia de Conflito, com o aviso Apagada em Outro Aparelho.
   - Apagar só por ação explícita, por `apagarChaveVtt` (que o Encontro alcança pela ponte `globalThis.__fmNuvemVtt`, porque
     não importa este módulo). Ausência no aparelho nunca apaga. No aparelho migrado com o armazém desligado o caminho
     inteiro fica parado nessa abertura (nem lê, nem envia, nem mexe no estado): as chaves pesadas estão fora da vista, e a
     leitura gravaria cena no localStorage nativo.
   - O estado do aparelho (versão e hash de cada chave, lápides vistas, apagamentos pedidos e o cursor) mora em
     `nuvem_vtt_estado_v1`, fora da sincronização e fora do retrato genérico, que um build anterior regrava sem conhecer.
   - As RPCs só são chamadas para quem usa o mapa (`caminhoVttLigado`). A exclusão da sincronização genérica vale sempre. Nada
     sobe antes da leitura desta sessão (`vttLido`): o caminho pode ligar no meio dela. Sem a migração aplicada (RPC ausente), o caminho se cala nesta sessão e o
     genérico segue.
   Os builds anteriores ficam por conta do servidor (políticas e gatilho da migração). Prova: supabase/prova-chaves-pglite.mjs. */
const CHAVE_ESTADO_VTT = "nuvem_vtt_estado_v1";
const PREFIXO_VTT = "afty_vtt_v1:"; // cópia de PREFIXO_CHAVE_VTT (encontros/vtt/contrato-chave.js), conferida na prova
const PREFIXO_CENA = "afty_cena_v1:"; // cópia de PREFIXO_CENA (encontros/vtt/contrato-cena.js), conferida na prova
const RE_CHAVE_VTT = /^afty_(vtt|cena)_v1:/; // a mesma regra das políticas e do gatilho da migração
const ID_MAX_VTT = 128; // cópia de ID_MAX dos dois contratos
const TENTATIVAS_VTT = 3;
export const AVISOS_VTT = Object.freeze({ MUDOU: "Mudou em Outro Aparelho", APAGADA: "Apagada em Outro Aparelho" });
export const ehChaveVtt = (chave) => typeof chave === "string" && RE_CHAVE_VTT.test(chave);

const semVtt = (objeto) => Object.fromEntries(Object.entries(objeto ?? {}).filter(([k]) => !ehChaveVtt(k)));
const soVtt = (objeto) => Object.fromEntries(Object.entries(objeto ?? {}).filter(([k]) => ehChaveVtt(k)));
const retratoSemVtt = (r) => (r ? { ...r, chaves: semVtt(r.chaves) } : r);
const desconhecidasSemVtt = (s) => new Set([...(s ?? [])].filter((k) => !ehChaveVtt(k)));
const ehObjetoSimples = (v) => !!v && typeof v === "object" && !Array.isArray(v);

const estadoVttVazio = (usuario) => ({ usuario, cursor: null, chaves: {}, apagadas: {}, apagar: {} });
/* O estado gravado, se for da mesma conta. Conta trocada no aparelho começa do zero (a leitura inteira refaz tudo). */
function normalizarEstadoVtt(bruto, usuario) {
  if (!ehObjetoSimples(bruto) || bruto.usuario !== usuario) return estadoVttVazio(usuario);
  const mapa = (v) => (ehObjetoSimples(v) ? soVtt(v) : {});
  return {
    usuario, cursor: typeof bruto.cursor === "string" ? bruto.cursor : null,
    chaves: mapa(bruto.chaves), apagadas: mapa(bruto.apagadas), apagar: mapa(bruto.apagar),
  };
}
const clonarEstadoVtt = (e) => normalizarEstadoVtt(e, e?.usuario ?? null);
function lerEstadoVtt(usuario) {
  try { return normalizarEstadoVtt(parse(localStorage.getItem(CHAVE_ESTADO_VTT) ?? ""), usuario); }
  catch { return estadoVttVazio(usuario); }
}
function gravarEstadoVtt(e) {
  try { setOriginal.call(localStorage, CHAVE_ESTADO_VTT, JSON.stringify(e)); } catch { /* ignora */ }
}

const maiorInstante = (a, b) => (!a ? b ?? null : !b ? a : Date.parse(b) > Date.parse(a) ? b : a);
const sufixoPadrao = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/* A cena daqui que perdeu para a da nuvem (ou para a lápide) vira outra cena, com id novo e "(Cópia de Conflito)" no nome.
   Só `id` e `nome` mudam: o resto da C-02 vai como estava. */
function copiaDeConflito(chave, valor, sufixo) {
  const cauda = `-conflito-${sufixo}`;
  const id = chave.slice(PREFIXO_CENA.length).slice(0, Math.max(1, ID_MAX_VTT - cauda.length)) + cauda;
  const cena = parse(valor);
  if (!ehObjetoSimples(cena)) return { chave: PREFIXO_CENA + id, valor };
  const nome = typeof cena.nome === "string" && cena.nome.trim() ? cena.nome : "Cena";
  const resto = Object.fromEntries(Object.entries(cena).filter(([k]) => k !== "__proto__"));
  return { chave: PREFIXO_CENA + id, valor: JSON.stringify({ ...resto, id, nome: `${nome} (Cópia de Conflito)` }) };
}

/* A versão maior vence. Em empate, a remoção vence o token, e o token da nuvem vence o local. */
function fundirChaveVtt(local, remoto) {
  const l = parse(local);
  const r = parse(remoto);
  if (!ehObjetoSimples(l) || !ehObjetoSimples(r)) return remoto;
  const tl = ehObjetoSimples(l.tokens) ? l.tokens : {};
  const tr = ehObjetoSimples(r.tokens) ? r.tokens : {};
  const versao = (t) => (Number.isFinite(t?.versao) ? t.versao : 0);
  const removidos = normalizarRemovidos(r.removidos);
  for (const [id, remocao] of Object.entries(normalizarRemovidos(l.removidos))) {
    const anterior = Object.hasOwn(removidos, id) ? removidos[id] : null;
    if (!anterior || remocao.versao > anterior.versao
      || (remocao.versao === anterior.versao && (remocao.em ?? 0) > (anterior.em ?? 0))) {
      removidos[id] = remocao;
    }
  }
  const tokens = {};
  for (const id of new Set([...Object.keys(tr), ...Object.keys(tl)])) {
    if (id === "__proto__") continue;
    const daqui = Object.hasOwn(tl, id) ? tl[id] : null;
    const deLa = Object.hasOwn(tr, id) ? tr[id] : null;
    const token = !deLa || (daqui && versao(daqui) > versao(deLa)) ? daqui : deLa;
    if (Object.hasOwn(removidos, id)) {
      if (versao(token) <= removidos[id].versao) continue;
      delete removidos[id];
    }
    if (token) tokens[id] = token;
  }
  const resto = Object.fromEntries(Object.entries(r).filter(([k]) => k !== "__proto__" && k !== "removidos"));
  const guardados = limitarRemovidos(removidos);
  return JSON.stringify(guardados.length ? { ...resto, tokens, removidos: Object.fromEntries(guardados) } : { ...resto, tokens });
}

/* As escritas no aparelho vão como `{ chave, antes, depois }` (depois null apaga), e só valem se a chave ainda tiver o
   `antes` quando a rede voltar: uma edição feita aqui no meio do caminho não é atropelada. */
function novasEscritas(local) {
  const atual = { ...local };
  const porChave = new Map();
  const escrever = (chave, valor) => {
    const antes = Object.hasOwn(local, chave) ? local[chave] ?? null : null;
    if (porChave.has(chave)) porChave.get(chave).depois = valor;
    else porChave.set(chave, { chave, antes, depois: valor });
    atual[chave] = valor;
  };
  const lista = () => [...porChave.values()].filter((e) => e.antes !== e.depois);
  return { atual, escrever, lista };
}

/* Lê a nuvem desde o cursor. `local` traz só as chaves do VTT do aparelho. `rpc(nome, args)` devolve o `data` ou lança. */
async function lerVtt(rpc, local, estadoAntigo, { sufixo = sufixoPadrao, ignorar = () => false } = {}) {
  const estado = clonarEstadoVtt(estadoAntigo);
  const { atual, escrever, lista } = novasEscritas(local);
  const avisos = [];

  const aplicarLinha = (linha) => {
    const k = linha?.chave;
    if (!ehChaveVtt(k) || typeof linha.valor !== "string" || ignorar(k)) return;
    const versao = Number(linha.versao) || 0;
    const conhecida = estado.chaves[k];
    if (conhecida && conhecida.versao >= versao) return; // já visto (a folga do cursor relê)
    delete estado.apagadas[k];
    if (estado.apagar[k]) return; // apagamento pedido aqui: o envio tenta com a base antiga e recebe o Conflito
    const l = atual[k];
    if (l == null || l === linha.valor || (conhecida && hash(l) === conhecida.hash)) {
      if (l !== linha.valor) escrever(k, linha.valor);
      estado.chaves[k] = { versao, hash: hash(linha.valor) };
    }
    // Mexida aqui depois da última sincronia: o envio grava com a base antiga, recebe o Conflito e resolve.
  };

  const aplicarLapide = (lapide) => {
    const k = lapide?.chave;
    if (!ehChaveVtt(k) || ignorar(k)) return;
    const versao = Number(lapide.versao) || 0;
    const conhecida = estado.chaves[k];
    if (conhecida && conhecida.versao > versao) return; // recriada depois da lápide
    delete estado.apagar[k];
    const l = atual[k];
    if (l != null) {
      const parada = !!conhecida && hash(l) === conhecida.hash;
      if (!parada && k.startsWith(PREFIXO_CENA)) {
        const c = copiaDeConflito(k, l, sufixo());
        escrever(c.chave, c.valor);
        avisos.push({ texto: AVISOS_VTT.APAGADA, chave: k, copia: c.chave });
      } else if (!parada) avisos.push({ texto: AVISOS_VTT.APAGADA, chave: k });
      escrever(k, null);
    }
    delete estado.chaves[k];
    estado.apagadas[k] = versao;
  };

  // A folga de 10 s só vale entre uma conexão e outra. Entre as páginas da mesma leitura o cursor vai exato.
  let desde = estado.cursor ? new Date(Date.parse(estado.cursor) - 10000).toISOString() : null;
  for (let pagina = 0; pagina < 1000; pagina++) {
    const r = await rpc("ler_chaves_vtt", { p_desde: desde });
    for (const linha of r?.linhas ?? []) aplicarLinha(linha);
    for (const lapide of r?.lapides ?? []) aplicarLapide(lapide);
    estado.cursor = maiorInstante(estado.cursor, r?.cursor ?? null);
    if (!r?.mais || !r.cursor || r.cursor === desde) break;
    desde = r.cursor;
  }
  return { escritas: lista(), estado, avisos };
}

/* Sobe o que mudou aqui e manda os apagamentos pedidos. Recusa do próprio dado (22, 23, 413) conta como recusada e não
   trava nada. Erro de rede ou de sessão sobe para o `enviar`, que tenta de novo em 30 s. */
async function enviarVtt(rpc, local, estadoAntigo, { sufixo = sufixoPadrao, ignorar = () => false } = {}) {
  const estado = clonarEstadoVtt(estadoAntigo);
  const { atual, escrever, lista } = novasEscritas(local);
  const avisos = [];
  let recusadas = 0;
  let cheia = false;
  const chamar = async (nome, args) => {
    try { return await rpc(nome, args); } catch (e) {
      if (!ehRecusaDeDado(e)) throw e;
      recusadas++;
      cheia ||= ehNuvemCheia(e);
      console.warn("[nuvem] chave do VTT recusada", args.p_chave);
      return null;
    }
  };

  // 1. Os apagamentos pedidos por `apagarChaveVtt`.
  for (const k of Object.keys(estado.apagar)) {
    // A chave voltou aqui depois do pedido (Desfazer, por exemplo): vale a de agora, que sobe abaixo.
    if (atual[k] != null || ignorar(k)) { delete estado.apagar[k]; continue; }
    const r = await chamar("apagar_chave_vtt", { p_chave: k, p_versao_base: estado.chaves[k]?.versao ?? 0 });
    if (r?.estado === "conflito" && typeof r.valor === "string") {
      // Outro aparelho mudou a chave depois da última leitura daqui: ela volta com o aviso, em vez de sumir calada.
      escrever(k, r.valor);
      estado.chaves[k] = { versao: Number(r.versao) || 0, hash: hash(r.valor) };
      avisos.push({ texto: AVISOS_VTT.MUDOU, chave: k });
    } else if (r) {
      delete estado.chaves[k];
      estado.apagadas[k] = Number(r.versao) || 0;
    }
    delete estado.apagar[k];
  }

  // 2. As chaves mexidas aqui. A Cópia de Conflito criada no caminho entra na fila e sobe na mesma rodada.
  const fila = Object.keys(atual).filter((k) => ehChaveVtt(k) && typeof atual[k] === "string" && !ignorar(k));
  for (let i = 0; i < fila.length; i++) {
    const k = fila[i];
    let valor = atual[k];
    const conhecida = estado.chaves[k];
    if (typeof valor !== "string" || (conhecida && conhecida.hash === hash(valor))) continue;
    if (valor.length > LIMITE_LINHA) { recusadas++; console.warn("[nuvem] chave do VTT grande demais", k); continue; }
    let base = conhecida?.versao ?? 0;
    for (let tentativa = 0; tentativa < TENTATIVAS_VTT; tentativa++) {
      const r = await chamar("gravar_chave_vtt", { p_chave: k, p_valor: valor, p_versao_base: base });
      if (!r) break;
      const versao = Number(r.versao) || 0;
      if (r.estado === "gravada") {
        if (valor !== atual[k]) escrever(k, valor);
        estado.chaves[k] = { versao, hash: hash(valor) };
        break;
      }
      if (r.estado === "apagada") {
        if (k.startsWith(PREFIXO_CENA)) {
          const c = copiaDeConflito(k, valor, sufixo());
          escrever(c.chave, c.valor);
          fila.push(c.chave);
          avisos.push({ texto: AVISOS_VTT.APAGADA, chave: k, copia: c.chave });
        } else avisos.push({ texto: AVISOS_VTT.APAGADA, chave: k });
        escrever(k, null);
        delete estado.chaves[k];
        estado.apagadas[k] = versao;
        break;
      }
      // Conflito. Sem linha na nuvem, grava do zero (ou ouve Apagada).
      if (typeof r.valor !== "string") { base = 0; continue; }
      if (r.valor === valor) {
        if (valor !== atual[k]) escrever(k, valor);
        estado.chaves[k] = { versao, hash: hash(valor) };
        break;
      }
      if (k.startsWith(PREFIXO_VTT)) {
        const fundida = fundirChaveVtt(valor, r.valor);
        if (fundida !== r.valor) { valor = fundida; base = versao; continue; }
        escrever(k, r.valor);
        estado.chaves[k] = { versao, hash: hash(r.valor) };
        break;
      }
      const c = copiaDeConflito(k, valor, sufixo());
      escrever(c.chave, c.valor);
      fila.push(c.chave);
      escrever(k, r.valor);
      estado.chaves[k] = { versao, hash: hash(r.valor) };
      avisos.push({ texto: AVISOS_VTT.MUDOU, chave: k, copia: c.chave });
      break;
    }
  }
  return { escritas: lista(), estado, avisos, recusadas, cheia };
}

/* Apagar a chave do VTT de um Encontro ou uma cena, por ação explícita (Apagar Encontro, Apagar Cena). Tira a cópia daqui e
   anota o pedido para o próximo envio, com a versão que este aparelho conhece. Chave fora dos dois prefixos volta false. */
export function apagarChaveVtt(chave) {
  if (!ehChaveVtt(chave)) return false;
  try {
    const bruto = parse(localStorage.getItem(CHAVE_ESTADO_VTT) ?? "");
    const dono = usuarioId ?? (ehObjetoSimples(bruto) ? bruto.usuario ?? null : null);
    if (dono) {
      const e = normalizarEstadoVtt(bruto, dono);
      e.apagar[chave] = true;
      gravarEstadoVtt(e);
    }
    localStorage.removeItem(chave); // o gancho agenda o envio
  } catch { return false; }
  return true;
}

let vttSemServidor = false;
let avisouSemServidorVtt = false;
// A RPC não existe no projeto (a migração ainda não foi aplicada): o PostgREST responde PGRST202 com 404.
const rpcAusente = (e) => e?.code === "PGRST202" || e?.code === "42883" || e?.status === 404;
let vttPedido = false; // a recuperação de uma Sala ou a entrada nos Encontros pediu o caminho nesta sessão
let vttLido = false; // as chaves do VTT desta conta já foram lidas nesta sessão
/* O aparelho já tem mapa: uma chave do VTT gravada, ou uma sincronizada ou por apagar no estado. O estado vazio, que toda leitura
   grava, não conta. `local` é o `lerLocal` que quem chama já tem na mão, e sem ele só os nomes das chaves são lidos. */
function temVttNoAparelho(local) {
  try {
    const nomes = local ? Object.keys(local) : Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i));
    if (nomes.some(ehChaveVtt)) return true;
    const e = lerEstadoVtt(usuarioId);
    return Object.keys(e.chaves).length > 0 || Object.keys(e.apagar).length > 0;
  } catch { return false; }
}
/* O caminho do VTT roda agora? Para quem usa o mapa: a página que o lê (`paginaLeOMapa`), a página da Sala, que só sabe o grupo
   depois da leitura inicial, e o aparelho que já tem mapa, em qualquer rota. Sempre com a RPC no projeto e fora do
   armazém desligado num aparelho já migrado (`armazemFaltandoNoMigrado`). */
const caminhoVttLigado = (local = null) => !vttSemServidor && !armazemFaltandoNoMigrado()
  && (vttPedido || paginaLeOMapa() || paginaDaSala() || temVttNoAparelho(local));
/* Uma conversa do VTT por vez: as duas leem o estado, esperam a rede e o gravam. */
let filaVtt = Promise.resolve();
const naFilaVtt = (fn) => {
  const feito = filaVtt.then(fn);
  filaVtt = feito.catch(() => {});
  return feito;
};
/* A leitura das chaves do VTT, dentro da fila. Volta true quando alguma chave daqui mudou. */
async function lerVttDaNuvem(sb, local) {
  const desconhecidas = desconhecidasDoArmazem();
  const r = await lerVtt(rpcDe(sb), soVtt(local), lerEstadoVtt(usuarioId), { ignorar: (k) => desconhecidas.has(k) });
  const n = aplicarEscritas(r.escritas);
  gravarEstadoVtt(r.estado);
  avisarVtt(r.avisos);
  vttLido = true;
  return n > 0;
}
/* A recuperação de uma Sala chama isto antes de gravar cena e chave do mapa (`globalThis.__fmNuvemVtt.garantirLeitura`), e o App ao
   entrar nos Encontros por dentro do site (`useMapaDaNuvem`): liga o
   caminho nesta sessão e espera a leitura. Volta false só quando a nuvem devia responder e não respondeu, ou com a página recarregando. Sem conta na nuvem
   pessoal, sem as RPCs ou com o armazém desligado não há o que ler. */
export async function garantirLeituraVtt() {
  vttPedido = true;
  await conexao;
  if (recarregando) return false; // a próxima abertura recupera
  if (!usuarioId || vttLido || !caminhoVttLigado()) return true;
  try {
    const sb = await cliente();
    await naFilaVtt(() => (vttLido ? null : lerVttDaNuvem(sb, lerLocal())));
    return true;
  } catch (e) {
    return tratarErroVtt(e);
  }
}
function tratarErroVtt(e) {
  if (!rpcAusente(e)) return false;
  vttSemServidor = true;
  if (!avisouSemServidorVtt) { avisouSemServidorVtt = true; console.warn("[nuvem] o projeto não tem as RPCs do VTT, chaves do VTT só no aparelho"); }
  return true;
}
const rpcDe = (sb) => async (nome, args) => {
  const { data, error } = await sb.rpc(nome, args);
  if (error) throw error;
  return data;
};
/* O armazém só avisa as OUTRAS abas. A tela aberta (o Encontro e a loja de cenas) ouve o mesmo evento `storage`. */
function avisarEstaAba(key, oldValue, newValue) {
  if (typeof StorageEvent === "undefined" || typeof window === "undefined") return;
  window.dispatchEvent(new StorageEvent("storage", { key, oldValue: oldValue ?? null, newValue: newValue ?? null, storageArea: localStorage }));
}
function aplicarEscritas(escritas) {
  let n = 0;
  for (const { chave, antes, depois } of escritas) {
    let agora;
    try { agora = localStorage.getItem(chave); } catch { continue; }
    if ((agora ?? null) !== (antes ?? null)) continue; // mudou aqui durante a rede: a próxima rodada resolve
    gravarCru(chave, depois);
    avisarEstaAba(chave, antes, depois);
    n++;
  }
  return n;
}
function avisarVtt(avisos) {
  if (!avisos.length) return;
  console.warn("[nuvem] chaves do VTT", avisos);
  const quando = new Date().toISOString();
  definir({ avisosVtt: [...(estado.avisosVtt ?? []), ...avisos.map((a) => ({ ...a, quando }))].slice(-20) });
}
export const lerAvisosVtt = () => estado.avisosVtt ?? [];

/* Sobe o plano do `planejarEnvio`. `gravar(tabela, linhas)` e `apagar(chaves)` devolvem o erro do banco ou null.

   Uma linha recusada (grande demais, ou outra recusa do banco) não pode travar a fila inteira. O lote cai para linha a linha, a
   recusada fica anotada no retrato como enviada (só tenta de novo quando mudar) e o ícone da Conta fica âmbar. Falha de rede ou
   de sessão sobe e tenta em 30 s.

   A NUVEM CHEIA é diferente (2026-12-23): o retrato volta ao que era para aquela linha, então ela segue como não enviada, a
   leitura da nuvem nunca passa por cima da cópia daqui, e ela sobe sozinha quando houver espaço. Os apagamentos vão primeiro,
   porque são eles que abrem espaço, e depois o que já está na nuvem, que pode ter encolhido. */
async function subirPlano({ gravar, apagar }, plano, retratoAtual) {
  const { novo, subirFichas, subirChaves, apagarChaves } = plano;
  let recusadas = 0;
  let cheia = false;
  const recusar = (linha) => { recusadas++; console.warn("[nuvem] linha recusada", linha.chave, linha.id ?? ""); };
  const conhecida = (l) => (l.id !== undefined ? retratoAtual.fichas?.[l.chave]?.[l.id] : retratoAtual.chaves?.[l.chave]);
  const adiar = (l) => {
    recusadas++;
    cheia = true;
    const antes = conhecida(l);
    const lugar = l.id !== undefined ? (novo.fichas[l.chave] ??= {}) : novo.chaves;
    const nome = l.id ?? l.chave;
    if (antes === undefined) delete lugar[nome]; else lugar[nome] = antes;
  };
  const grandeDemais = (linha) => (linha.dados ? JSON.stringify(linha.dados).length : (linha.valor ?? "").length) > LIMITE_LINHA;
  const porCota = {};
  const subir = async (tabela, linhas) => {
    const cabem = linhas.filter((l) => { if (grandeDemais(l)) { recusar(l); return false; } return true; });
    if (!cabem.length) return;
    if ((porCota[tabela] ?? 0) >= RECUSAS_POR_COTA) { cabem.forEach(adiar); return; }
    const error = await gravar(tabela, cabem);
    if (!error) return;
    if (!ehRecusaDeDado(error)) throw error;
    if (cabem.length === 1) {
      if (ehNuvemCheia(error)) { porCota[tabela] = (porCota[tabela] ?? 0) + 1; adiar(cabem[0]); } else recusar(cabem[0]);
      return;
    }
    for (const linha of cabem) await subir(tabela, [linha]);
  };
  if (apagarChaves.length) {
    const error = await apagar(apagarChaves);
    if (error) throw error;
  }
  const vez = (l) => (l.apagado ? 0 : conhecida(l) !== undefined ? 1 : 2);
  for (const [tabela, linhas] of [["fichas", subirFichas], ["chaves", subirChaves]]) {
    const fila = [...linhas].sort((a, b) => vez(a) - vez(b));
    for (let i = 0; i < fila.length; i += LOTE_FICHAS) await subir(tabela, fila.slice(i, i + LOTE_FICHAS));
  }
  return { novo, recusadas, cheia };
}

let avisouDeFora = false;
let avisouSemArmazem = false;

export async function enviar() {
  clearTimeout(timer);
  if (!pronta || !usuarioId) return;
  if (enviando) { pendente = true; return; }
  enviando = true;
  definir({ fase: "enviando" });
  try {
    const sb = await cliente();
    const semApagar = armazemFaltandoNoMigrado();
    const local = lerLocal();
    const plano =
      planejarEnvioGenerico(local, retrato, usuarioId, new Date().toISOString(), desconhecidasDoArmazem(), semApagar);
    const { travadas, deFora } = plano;
    if (semApagar && !avisouSemArmazem) {
      avisouSemArmazem = true;
      console.warn("[nuvem] armazém desligado num aparelho já migrado: nenhum apagamento sai desta abertura");
    }
    if (travadas.length) console.warn("[nuvem] apagamento retido pela trava", travadas);
    if (deFora.length && !avisouDeFora) {
      avisouDeFora = true;
      console.warn("[nuvem] chaves que este build não conhece ficaram de fora", deFora);
    }

    const subida = await subirPlano({
      gravar: async (tabela, linhas) => (await sb.from(tabela).upsert(linhas)).error,
      apagar: async (chaves) => (await sb.from("chaves").delete().eq("user_id", usuarioId).in("chave", chaves)).error,
    }, plano, retrato);
    const { novo } = subida;
    let { recusadas, cheia } = subida;
    novo.cursor = retrato.cursor;
    retrato = novo;
    gravarRetrato(retrato);
    /* As chaves do VTT vão depois do genérico, que já ficou gravado: um erro aqui só repete o caminho do VTT. Com o armazém
       desligado num aparelho já migrado o caminho fica parado (`caminhoVttLigado`). */
    if (caminhoVttLigado(local)) {
      try {
        await naFilaVtt(async () => {
          if (!vttLido) await lerVttDaNuvem(sb, lerLocal());
          const deFora = desconhecidasDoArmazem();
          const r = await enviarVtt(rpcDe(sb), soVtt(lerLocal()), lerEstadoVtt(usuarioId), { ignorar: (k) => deFora.has(k) });
          aplicarEscritas(r.escritas);
          gravarEstadoVtt(r.estado);
          avisarVtt(r.avisos);
          recusadas += r.recusadas;
          cheia ||= r.cheia;
        });
      } catch (e) {
        if (!tratarErroVtt(e)) throw e;
      }
    }
    definir(cheia ? { fase: "cheia", erro: "Nuvem Cheia" } : recusadas
      ? { fase: "erro", erro: `${recusadas} itens recusados` }
      : { fase: "pronta", erro: null });
  } catch (e) {
    definir({ fase: "erro", erro: String(e?.message ?? e) });
    clearTimeout(timer);
    timer = setTimeout(enviar, 30000);
  } finally {
    enviando = false;
    if (pendente) { pendente = false; agendar(); }
  }
}

// ---------------------------------------------------------------- gancho
let ganchoInstalado = false;
function instalarGancho() {
  if (ganchoInstalado || !setOriginal) return;
  ganchoInstalado = true;
  Storage.prototype.setItem = function (chave, valor) {
    setOriginal.call(this, chave, valor);
    if (this === localStorage && chaveDaPessoa(chave)) agendar();
  };
  Storage.prototype.removeItem = function (chave) {
    removeOriginal.call(this, chave);
    if (this === localStorage && chaveDaPessoa(chave)) agendar();
  };
  // Saindo da aba: tenta mandar o que estiver na fila.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && timer) enviar();
  });
}

// ---------------------------------------------------------------- conexão
function descreverUsuario(user) {
  const m = user?.user_metadata ?? {};
  return {
    id: user.id,
    nome: m.full_name || m.name || m.user_name || user.email || "Conta",
    avatar: m.avatar_url || m.picture || null,
    provedor: user.app_metadata?.provider ?? null,
  };
}

function limparRetornoDaUrl() {
  const url = new URL(location.href);
  if (!url.searchParams.has("code") && !/access_token=/.test(url.hash)) return;
  url.searchParams.delete("code");
  url.searchParams.delete("state");
  if (/access_token=/.test(url.hash)) url.hash = "";
  history.replaceState(history.state, "", url.pathname + url.search + url.hash);
}

let conexao = null; // o `conectar` desta página, que nunca rejeita (ver `prepararNuvem`)
let recarregando = false; // a leitura tardia pediu a recarga da página

/* Lê a nuvem, mescla com o local e libera o envio. `tardia` é a leitura que
   chegou depois de o app montar: grava e recarrega, nunca escreve por baixo. */
async function conectar(ehTardia) {
  definir({ fase: "sincronizando", leituraInicial: "carregando", erro: null });
  const sb = await cliente();
  const { data } = await sb.auth.getSession();
  limparRetornoDaUrl();
  const user = data?.session?.user;
  if (!user) { definir({ fase: "desligada", usuario: null, leituraInicial: null }); return; }
  usuarioId = user.id;
  definir({ usuario: descreverUsuario(user) });

  /* Só o primeiro login do aparelho lê tudo. Depois, só o que mudou desde o
     cursor, que é hora do SERVIDOR (gatilho do esquema), com 10 s de folga para
     transação que confirmou atrasada. Ler de novo a mesma linha é inofensivo. */
  const antigo = lerRetrato();
  const retratoAntigo = antigo?.usuario === user.id && antigo.cursor ? antigo : null;
  const desde = retratoAntigo ? new Date(Date.parse(retratoAntigo.cursor) - 10000).toISOString() : null;
  const [linhasFichas, linhasChaves] = await Promise.all([
    lerTabela(sb, "fichas", "chave,id,dados,apagado,atualizado_em", desde),
    lerTabela(sb, "chaves", "chave,valor,atualizado_em", desde),
  ]);
  const local = lerLocal();
  const desconhecidas = desconhecidasDoArmazem();
  const { gravar, retrato: daNuvem } = mesclarGenerico(local, linhasFichas, linhasChaves, retratoAntigo, desconhecidas);
  let mudou = Object.keys(gravar).length > 0;
  for (const [chave, valor] of Object.entries(gravar)) gravarCru(chave, valor);

  const cursor = cursorDaLeitura(retratoAntigo?.cursor ?? null, [...linhasFichas, ...linhasChaves.filter((l) => !ehChaveVtt(l.chave))],
    foraDaSincronia(semVtt(local), desconhecidasSemVtt(desconhecidas)));
  retrato = { usuario: user.id, cursor, ...daNuvem };
  gravarRetrato(retrato);
  // As chaves do VTT, pelo caminho delas. Uma falha aqui não segura o genérico.
  if (caminhoVttLigado(local)) {
    try {
      if (await naFilaVtt(() => lerVttDaNuvem(sb, local))) mudou = true;
    } catch (e) {
      if (!tratarErroVtt(e)) console.warn("[nuvem] leitura das chaves do VTT falhou", e);
    }
  }
  // Leitura tardia: recarrega JÁ, antes de qualquer espera de rede, para os hooks
  // montados não regravarem o antigo por cima. O próximo carregamento envia.
  if (ehTardia() && mudou) { recarregando = true; location.reload(); return; }
  pronta = true;
  definir({ fase: "pronta", leituraInicial: null });
  await enviar();

  sb.auth.onAuthStateChange((evento) => {
    if (evento === "SIGNED_OUT") desligarLocal();
  });
}

function desligarLocal() {
  pronta = false;
  usuarioId = null;
  retrato = null;
  vttLido = false;
  clearTimeout(timer);
  try { removeOriginal.call(localStorage, CHAVE_ESTADO); } catch { /* ignora */ }
  try { removeOriginal.call(localStorage, CHAVE_ESTADO_VTT); } catch { /* ignora */ }
  definir({ fase: "desligada", usuario: null, leituraInicial: null });
}

/* Chamado pelo main.jsx antes de montar o React. Quem nunca entrou sai daqui na
   hora, sem baixar a biblioteca. */
export async function prepararNuvem({ esperaMs = 2500 } = {}) {
  if (!nuvemAtiva || typeof localStorage === "undefined") return;
  /* ⚠ O main.jsx espera o `armazemPronto()` (src/armazem/armazem.js) ANTES de chamar isto: com o armazém ainda
     carregando, o inventário sairia vazio daqui. Quem chamar de outro lugar precisa esperar o mesmo. */
  instalarGancho();
  if (!temSessaoOuRetorno()) return;
  let montou = false;
  const trabalho = conectar(() => montou).catch((e) => {
    definir({
      fase: "erro", erro: String(e?.message ?? e),
      leituraInicial: estado.leituraInicial === "carregando" ? "falhou" : estado.leituraInicial,
    });
  });
  conexao = trabalho;
  await Promise.race([trabalho, espera(esperaMs)]);
  montou = true;
}

export async function entrar(provedor) {
  const sb = await cliente();
  if (!sb) return;
  definir({ fase: "entrando" });
  const { error } = await sb.auth.signInWithOAuth({
    provider: provedor,
    // A query vai junto (a Sala Nova precisa dela). Ver `destinoDoLogin`.
    options: { redirectTo: destinoDoLogin(location.href) },
  });
  if (error) definir({ fase: "erro", erro: error.message });
}

export async function sair() {
  await enviar();
  const sb = await cliente();
  await sb?.auth.signOut();
  desligarLocal();
}

/* A ponte do Encontro (2026-12-08, C-22). O Encontro não importa este módulo (AGENTS.md, seção 2), então Apagar Encontro e
   Apagar Cena chamam `globalThis.__fmNuvemVtt?.apagar(chave)` e, sem a ponte (nuvem fora desta página), só tiram a chave
   do aparelho. A recuperação da Sala chama `garantirLeitura` antes de gravar o mapa. */
if (typeof globalThis !== "undefined") {
  globalThis.__fmNuvemVtt = { apagar: apagarChaveVtt, avisos: lerAvisosVtt, garantirLeitura: garantirLeituraVtt };
}

// Exportado só para os asserts.
export const _mesclar = mesclar;
export const _planejarEnvio = planejarEnvio;
export const _cursorDaLeitura = cursorDaLeitura;
export const _armazemFaltandoNoMigrado = armazemFaltandoNoMigrado;
export const _mesclarGenerico = mesclarGenerico;
export const _planejarEnvioGenerico = planejarEnvioGenerico;
export const _lerVtt = lerVtt;
export const _enviarVtt = enviarVtt;
export const _subirPlano = subirPlano;
export const _fundirChaveVtt = fundirChaveVtt;
export const _copiaDeConflito = copiaDeConflito;
export const _normalizarEstadoVtt = normalizarEstadoVtt;
export const _caminhoVttLigado = caminhoVttLigado;
export const _rpcAusente = rpcAusente;
export { unirPorId, listaDeIds, lerLocal, gravarCru };
