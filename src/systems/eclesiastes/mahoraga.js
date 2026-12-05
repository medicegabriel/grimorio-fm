import lia from "../../../addons/ciclo-adaptacao-mahoraga.json" with { type: "json" };
import { criarFeiticoEcl } from "./feiticos/modelo";
import { habilidadeLutadorEcl } from "./lutador/catalogo";
import { ehFichaEclesiastes } from "./regras";

const origemAntiga = `${lia.id}:santa_do_vaticano`;
const claDaLia = `${lia.id}:cla_vaticano`;
const claAvulso = "herdado-vaticano:cla_vaticano";
const curaPerfeitaAvulsa = "herdado-vaticano:tal_cura_perfeita";
const curaPerfeitaLia = `${lia.id}:tal_cura_perfeita`;
const versaoLegada = /^1\.(?:[0-4]\.0|3\.1)$/;

export function ajustarLiaLegada(ficha) {
  if (!Array.isArray(ficha?.addons)) return ficha;
  const pacote = ficha.addons.find((p) => p?.id === lia.id && p.ativo !== false);
  if (!pacote) return ficha;

  const eclesiastes = ehFichaEclesiastes(ficha);
  let saida = ficha;
  if (eclesiastes && versaoLegada.test(pacote.versao ?? "1.0.0")) {
    saida = { ...saida, addons: ficha.addons.map((p) => p === pacote ? lia : p) };
  }

  const origem = ficha.core?.origem;
  const avulso = origem?.id === "herdado" && origem.cla === claAvulso;
  const herdadoSemCla = origem?.id === "herdado" && !origem.cla;
  const temClaDaLia = eclesiastes || pacote.acrescenta?.clas?.some((c) => c.id === "cla_vaticano");
  if (temClaDaLia && (origem?.id === origemAntiga || (eclesiastes && (avulso || herdadoSemCla)))) {
    const migrada = { ...origem, id: "herdado", cla: claDaLia };
    if (avulso) delete migrada.bonusAtributos;
    saida = { ...saida, core: { ...ficha.core, origem: migrada } };
    if (avulso && ficha.talentos?.includes(curaPerfeitaAvulsa)) {
      saida.talentos = [...new Set(ficha.talentos.map((id) => id === curaPerfeitaAvulsa ? curaPerfeitaLia : id))];
    }
  }

  if (!eclesiastes || ficha.liaMemoriasIniciais) return saida;
  const feiticos = Array.isArray(ficha.feiticosEcl) ? ficha.feiticosEcl : [];
  const iniciais = lia.adaptacoes.flatMap((ciclo) => {
    const chave = `${lia.id}:${ciclo.id}`;
    const guardadas = feiticos.map((f) => f?.adaptacaoDaRoda).filter((a) => a?.chave === chave);
    return ciclo.memorias.filter((m) => !guardadas.some((a) => a.id === m.id || (m.habilidadeId && a.habilidadeId === m.habilidadeId)))
      .map((m) => {
        const poder = habilidadeLutadorEcl(m.habilidadeId);
        return criarFeiticoEcl({
          id: `${chave}:memoria:${m.id}`, natureza: "passivo", nome: m.nome,
          descricao: poder?.descricao ?? m.descricao,
          adaptacaoDaRoda: { chave, id: m.id, habilidadeId: m.habilidadeId, nivel: poder?.nivelMin ?? m.nivel },
        });
      });
  });
  return { ...saida, liaMemoriasIniciais: true, feiticosEcl: [...feiticos, ...iniciais] };
}

export const FORCAR_GIRO = Object.freeze({
  id: "mahoraga:forcar-giro", nome: "Forçar Giro", nd: 12, pe: 12, acao: "bonus", recarga: 2,
  descricao: "Sem precisar cumprir o gatilho ou aguardar o intervalo normalmente necessário para a Adaptação, você força a Grande Roda a realizar um Giro, aumentando em 1 a quantidade de Giros de uma Adaptação à sua escolha. Aplique os benefícios correspondentes ao Giro de acordo com o Funcionamento Básico, respeitando seus limites.",
});

export function normalizaEstagiosMahoraga(estado) {
  const estagio = Math.min(3, Math.max(1, Math.trunc(Number(estado?.estagio) || 1)));
  const destruido = estagio === 3 && estado?.destruido === true;
  return { estagio, destruido, aguardaTurno: estagio > 1 && !destruido && estado?.aguardaTurno === true };
}

export const pvMaxEstagioMahoraga = (pvBase, estagio) => Math.floor(Math.max(0, pvBase) / 2 ** (estagio - 1));

export function resolverEstagioMahoraga(estado, { pvBase, pvAntes, dano, nd, bt, constituicao, adaptado, morteDireta }) {
  const atual = normalizaEstagiosMahoraga(estado);
  if (atual.destruido || atual.aguardaTurno || (!morteDireta && (dano <= 0 || dano < pvAntes))) return null;
  const excedente = Math.max(0, dano - pvAntes);
  const limiar = Math.min(Math.floor(pvMaxEstagioMahoraga(pvBase, atual.estagio) / 2), bt * nd);
  if (!adaptado && excedente >= limiar) {
    if (atual.estagio === 3) return { estado: { ...atual, destruido: true }, pv: 0, resultado: "destruido" };
    return { estado: { ...atual, estagio: atual.estagio + 1, aguardaTurno: true }, pv: 0, resultado: "avanco" };
  }
  const estagio = Math.max(1, atual.estagio - 1);
  return {
    estado: { ...atual, estagio }, resultado: "giro",
    pv: Math.min(pvMaxEstagioMahoraga(pvBase, estagio), Math.max(0, nd + constituicao)),
  };
}
