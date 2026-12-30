/* AS SALAS DA CONTA NA ABA ENCONTROS E SALAS (2026-12-28). Puro, sem React, sem rede e sem relógio próprio (`agora` entra por fora).

   Junta três respostas do banco com os Encontros do aparelho:
   - `minhas_salas`: toda Sala de que a conta é membro, com o papel e se está aberta (a parada já conta como fechada);
   - `detalhes`: dono, modelo e quando foi recuperada, da tabela `salas`;
   - `lutas`: o estado, a rodada e os lados de cada Sala. Só vale na Sala com mapa (`sala.luta`), onde a cópia do aparelho fica parada;
   - `uso_das_salas`: só as Salas que a conta CRIOU, com o que ocupam, os limites e as datas. Pode faltar (o SQL ainda não aplicado),
     e aí tudo o que depende dela sai `null` e a tela esconde.

   ⚠ NENHUM LIMITE MORA AQUI. Quantas Salas abrem, quanto cabe em cada uma e quando a parada fecha são do banco (`tetos`, e as
   faixas do apoio). A Sala é de quem a CRIOU: o co-Mestre também tem o papel de Mestre, e nem por isso ocupa uma vaga dele. */

const MODELO_COM_MAPA = 2;
const MB = 1048576; // o banco conta em 1024 x 1024 (`tetos.midia_sala_bytes`)
const HORA = 3600000;
const DIA = 24 * HORA;
/* Com menos que isto livre a Sala não recebe mais nenhuma imagem útil. */
const QUASE_CHEIO = 0.975;

const numero = (v) => (v == null || !Number.isFinite(Number(v)) ? null : Number(v));
const instante = (v) => { const n = typeof v === "number" ? v : Date.parse(v ?? ""); return Number.isFinite(n) ? n : null; };

/** "18,4 MB". O que ocupa menos de um décimo aparece como "0,1 MB", para não parecer vazio. */
export function emMb(bytes) {
  const n = Math.max(0, Number(bytes) || 0) / MB;
  const arredondado = n > 0 ? Math.max(0.1, Math.round(n * 10) / 10) : 0;
  return `${arredondado.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB`;
}

export const cheio = (usado, limite) => usado != null && limite > 0 && usado >= limite * QUASE_CHEIO;

/** A fatia da barra, de 0 a 100. O que existe aparece com pelo menos 1%. */
export const fatia = (parte, limite) => (!(parte > 0) || !(limite > 0) ? 0 : Math.min(100, Math.max(1, (parte / limite) * 100)));

/** "Fecha em 5 h sem Atividade". Sem a data, `null`. */
export function fechaEmTexto(fechaEm, agora) {
  const fim = instante(fechaEm);
  if (fim == null) return null;
  const falta = Math.max(0, fim - agora);
  if (falta >= 2 * DIA) return `Fecha em ${Math.round(falta / DIA)} Dias sem Atividade`;
  if (falta >= HORA) return `Fecha em ${Math.round(falta / HORA)} h sem Atividade`;
  return `Fecha em ${Math.max(1, Math.round(falta / 60000))} min sem Atividade`;
}

/** "Some em 9 Dias (06/01)". Sem a data, `null`. */
export function someEmTexto(apagaEm, agora) {
  const fim = instante(apagaEm);
  if (fim == null) return null;
  const dias = Math.ceil((fim - agora) / DIA);
  if (dias < 1) return "Some Hoje";
  const data = new Date(fim).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  return `Some em ${dias} ${dias === 1 ? "Dia" : "Dias"} (${data})`;
}

const maisNova = (campo) => (a, b) => (instante(b[campo]) ?? 0) - (instante(a[campo]) ?? 0);

/**
 * `salas` e `detalhes` vêm como o banco manda. `acharEncontro(salaId, grupo)` devolve `{ encontro, grupo }` deste aparelho, ou null.
 * Devolve `{ abertas, fechadas, jogo, conta, limiteAbertas, limite }`, com `limite` verdadeiro quando não cabe mais nenhuma Sala.
 */
export function montarSalas({ salas = [], detalhes = [], uso = null, lutas = {}, conta = null, acharEncontro = () => null }) {
  const doUso = new Map((uso?.salas ?? []).map((s) => [s.salaId, s]));
  const doBanco = new Map(detalhes.map((d) => [d.id, d]));
  const membro = new Map(salas.map((s) => [s.sala_id, s]));
  const abertas = [];
  const fechadas = [];
  const jogo = [];

  for (const id of new Set([...membro.keys(), ...doUso.keys()])) {
    const s = membro.get(id) ?? null;
    const u = doUso.get(id) ?? null;
    const d = doBanco.get(id) ?? null;
    const minha = u ? true : d ? d.dono === conta : !uso && s?.papel === "mestre";
    const aberta = (u?.status ?? s?.status) === "aberta";
    const sala = {
      id,
      codigo: u?.codigo ?? s?.codigo ?? "",
      nome: u?.nome || s?.nome || "Sala",
      grupo: u?.grupo ?? s?.grupo ?? null,
      papel: s?.papel ?? "mestre",
      modelo: Number(u?.modelo ?? d?.modelo ?? 1),
      criadaEm: u?.criadaEm ?? s?.criada_em ?? null,
      fechadaEm: u?.fechadaEm ?? s?.fechada_em ?? null,
      usado: numero(u?.usadoBytes),
      limite: numero(u?.limiteBytes),
      fechaEm: u?.fechaEm ?? null,
      apagaEm: u?.apagaEm ?? null,
      apagando: !!u?.apagando,
      recuperadaEm: u?.recuperadaEm ?? d?.recuperada_em ?? null,
    };
    if (!minha) {
      if (aberta) jogo.push(sala);
      continue;
    }
    const local = acharEncontro(id, sala.grupo);
    Object.assign(sala, { encontro: local?.encontro ?? null, encontroGrupo: local?.grupo ?? null, luta: sala.modelo === MODELO_COM_MAPA ? lutas[id] ?? null : null });
    if (aberta) { abertas.push(sala); continue; }
    sala.recuperavel = sala.modelo === MODELO_COM_MAPA && !sala.recuperadaEm && !sala.apagando;
    if (sala.recuperavel || sala.usado > 0) fechadas.push(sala);
  }
  abertas.sort(maisNova("criadaEm"));
  fechadas.sort(maisNova("fechadaEm"));
  jogo.sort(maisNova("criadaEm"));

  const limiteAbertas = numero(uso?.conta?.limiteAbertas);
  return { abertas, fechadas, jogo, conta: contaDoUso(uso, abertas), limiteAbertas, limite: limiteAbertas != null && abertas.length >= limiteAbertas };
}

/* O total é o da conta, e não a soma da lista: a Sala que já sumiu ainda pesa até a faxina passar. Ela entra em Fechadas. */
function contaDoUso(uso, abertas) {
  const usado = numero(uso?.conta?.usadoBytes);
  const limite = numero(uso?.conta?.limiteBytes);
  if (usado == null || !(limite > 0)) return null;
  const emAbertas = Math.min(usado, abertas.reduce((n, s) => n + (s.usado ?? 0), 0));
  return { usado, limite, emAbertas, emFechadas: usado - emAbertas };
}

/** O Encontro desta Sala neste aparelho: a lista do grupo dela primeiro, depois as outras. `listas` é `{ grupo: encontros }`. */
export function encontroDaSala(listas, salaId, grupo) {
  const ordem = [grupo, ...Object.keys(listas).filter((g) => g !== grupo)];
  for (const g of ordem) {
    const encontro = (listas[g] ?? []).find((e) => e?.sala?.id === salaId);
    if (encontro) return { encontro, grupo: g };
  }
  return null;
}

/**
 * Os Encontros que ficam em Encontros sem Sala: todos, menos os que já aparecem no cartão da Sala aberta deles. Sem conta, sem rede
 * ou com a Sala já fechada, `abertas` não os traz, e eles seguem na lista: nenhum Encontro some da tela.
 */
export function encontrosSemSala(encontros, abertas) {
  const nosCartoes = new Set(abertas.map((s) => s.encontro?.id).filter(Boolean));
  return encontros.filter((e) => !nosCartoes.has(e.id));
}

/**
 * A frase da confirmação de apagar UM Encontro. `sala` só vem do cartão da Sala aberta.
 * Na Sala com mapa o Encontro de verdade é o do banco: apagar tira a cópia do aparelho, e a contagem dela, parada e muitas vezes
 * vazia, não diz nada. A frase só promete que os combatentes ficam quando o banco os mostrou (`sala.luta`).
 */
export function textoDeApagar(encontro, sala = null) {
  const doEncontro = encontro.sala?.modelo === MODELO_COM_MAPA;
  const comMapa = sala ? doEncontro || sala.modelo === MODELO_COM_MAPA : doEncontro && !encontro.sala.fechadaEm;
  const aberta = sala ? " A Sala continua aberta." : "";
  if (!comMapa) {
    const n = encontro.combatentes.length;
    return `${n} ${n === 1 ? "Combatente" : "Combatentes"} e o Registro somem.${aberta}`;
  }
  if (sala?.luta?.combatentes?.length) return "O Encontro some da sua lista. A Sala continua aberta, com os Combatentes e o Registro.";
  return `O Encontro some da sua lista.${aberta}`;
}

/** Quantos combatentes de cada lado, na ordem da tela: `[["jogador", 4], ["inimigo", 3]]`. */
export function ladosDoEncontro(encontro) {
  const n = {};
  for (const c of encontro?.combatentes ?? []) { const lado = c?.flags?.lado ?? "inimigo"; n[lado] = (n[lado] ?? 0) + 1; }
  return ["jogador", "aliado", "inimigo"].filter((l) => n[l]).map((l) => [l, n[l]]);
}
