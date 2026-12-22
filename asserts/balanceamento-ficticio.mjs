/* AMOSTRA FICTÍCIA do painel de balanceamento 2. Gera linhas `{ recebidoEm, resumo }` como a RPC `balanceamento_amostra`
   devolve, com semente fixa, sem tocar em banco nenhum. Toda linha passa pelo `resumoValido` da versão dela antes de
   sair, e a gravada recebe o `versao` que o servidor acrescenta (a do resumo 1 antiga sai sem ele, como antes do
   deploy). Não é um assert (o lançador só roda `t-*.mjs`): o `t-balanceamento-painel.mjs` e o roteiro de tela importam.
   Quem importa precisa carregar `server/balanceamento.js` antes, que prepara a resolução dos módulos no Node. */
import {
  ATRIBUTOS as ROTULOS_ATRIBUTOS, AUTOMATICAS, CATEGORIAS, HABILIDADE_ESPECIALIZACAO, LISTAS_FECHADAS, TIPO_DO_ENCANTAMENTO_ID,
  resumoValido,
} from "../src/systems/afty/balanceamento/resumo.js";

const DIA = 24 * 60 * 60 * 1000;
const ATRIBUTOS = Object.keys(ROTULOS_ATRIBUTOS);

export function semente(n) {
  let a = n >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export function gerarAmostra({ total = 900, agora = Date.parse("2026-12-16T12:00:00.000Z"), seed = 7, fracaoV1 = 0.15 } = {}) {
  const rng = semente(seed);
  const um = (lista) => lista[Math.floor(rng() * lista.length)];
  const alguns = (lista, p) => lista.filter(() => rng() < p);
  // Popularidade fixa por opção: umas quase todos pegam, outras quase ninguém.
  const gosto = {};
  const popular = (chave) => (gosto[chave] ??= (() => { const r = rng(); return r < 0.12 ? 0.02 : r > 0.9 ? 0.95 : 0.15 + r * 0.6; })());
  const ids = (cat) => Object.keys(CATEGORIAS[cat]);
  const especs = ids("especializacoes");
  const atributosV1 = ATRIBUTOS.slice(0, -1);

  const linhas = [];
  for (let i = 0; i < total; i += 1) {
    const nivel = 1 + Math.floor(rng() ** 1.4 * 34);
    const principal = um(especs);
    const multi = nivel > 4 && rng() < 0.3;
    const segunda = multi ? um(especs.filter((e) => e !== principal)) : null;
    const nSegunda = segunda ? 1 + Math.floor(rng() * Math.min(10, nivel - 1)) : 0;
    const especializacoes = { [principal]: nivel - nSegunda, ...(segunda ? { [segunda]: nSegunda } : {}) };
    const origem = um(ids("origens"));
    const recebidoEm = new Date(agora - Math.floor(rng() ** 0.8 * 90 * DIA)).toISOString();
    const pericias = Object.fromEntries(alguns(ids("pericias"), 0.3).map((p) => [p, rng() < 0.2 ? 2 : 1]));
    const base = Object.fromEntries(ATRIBUTOS.map((a) => [a, 8 + Math.floor(rng() * 8)]));
    const pontos = Object.fromEntries(ATRIBUTOS.map((a) => [a, Math.floor(rng() * (nivel / 4))]));
    const bonus = Object.fromEntries(ATRIBUTOS.map((a) => [a, rng() < 0.3 ? 2 : 0]));
    const habilidadesPossiveis = ids("habilidades").filter((h) => {
      const meta = HABILIDADE_ESPECIALIZACAO[h];
      return meta && (especializacoes[meta.especializacao] ?? 0) >= meta.nivel;
    });

    if (rng() < fracaoV1) {
      // Uma linha do resumo 1 (aba antiga ou gravada antes do deploy).
      const resumo = {
        nivel, addons: rng() < 0.2,
        escolhas: {
          origens: { [origem]: 1 }, clas: {}, especializacoes, metodos: { [um(ids("metodos"))]: 1 }, pericias,
          talentos: Object.fromEntries(alguns(ids("talentos"), 0.08).map((t) => [t, 1])),
          habilidades: Object.fromEntries([...alguns(habilidadesPossiveis, 0.25), ...alguns(ids("gerais"), 0.2)].map((h) => [h, 1])),
          aptidoes: {}, trilhas: {}, treinamentos: {}, treinosEspeciais: {}, feiticos: {},
        },
        atributos: {
          base: Object.fromEntries(atributosV1.map((a) => [a, base[a]])),
          nivel: Object.fromEntries(atributosV1.map((a) => [a, pontos[a]])),
          origem: Object.fromEntries(atributosV1.map((a) => [a, bonus[a]])),
        },
      };
      if (!resumoValido(resumo, 1)) throw new Error(`resumo 1 fictício inválido na linha ${i}`);
      linhas.push({ recebidoEm, resumo: rng() < 0.5 ? resumo : { ...resumo, versao: 1 } });
      continue;
    }

    const escolher = (cat, possiveis, peso = 1) => {
      const pegas = possiveis.filter((id) => rng() < popular(`${cat}:${id}`) * peso);
      return { pegas, elegiveis: possiveis.filter((id) => !pegas.includes(id)) };
    };
    const hab = escolher("habilidades", habilidadesPossiveis);
    const tal = escolher("talentos", alguns(ids("talentos"), 0.7), 0.3);
    const apt = escolher("aptidoes", alguns(ids("aptidoes"), 0.4), 0.3);
    const ger = escolher("gerais", ids("gerais"), 0.6);
    const alto = nivel > 20;
    const mel = alto ? escolher("melhorias", ids("melhorias"), 0.4) : { pegas: [], elegiveis: [] };
    const len = alto ? escolher("lendarias", alguns(ids("lendarias"), 0.6), 0.3) : { pegas: [], elegiveis: [] };
    const internas = (cat, pais) => Object.fromEntries(pais.flatMap((pai) => {
      const opcoes = ids(cat).filter((k) => k.startsWith(`${pai}>`));
      return opcoes.length ? [[um(opcoes), 1]] : [];
    }));
    const automaticas = Object.keys(AUTOMATICAS).filter((h) => {
      const meta = HABILIDADE_ESPECIALIZACAO[h];
      return meta && (especializacoes[meta.especializacao] ?? 0) >= meta.nivel;
    });
    const tipoFerramenta = rng() < 0.45 ? um(["arma", "escudo", "uniforme"]) : null;
    const encantamentos = tipoFerramenta
      ? alguns(ids("encantamentos").filter((e) => TIPO_DO_ENCANTAMENTO_ID[e] === tipoFerramenta), 0.12) : [];
    const tem = (lista) => Object.fromEntries(lista.map((id) => [id, 1]));
    const pv = Math.floor(20 + nivel * (principal === "lutador" ? 14 : principal === "suporte" ? 9 : 11) * (0.85 + rng() * 0.3));
    const fora = rng() < 0.01 ? 6 : 1;
    const resumo = {
      nivel, addons: rng() < 0.2,
      escolhas: {
        origens: { [origem]: 1 }, clas: rng() < 0.35 ? { [um(ids("clas"))]: 1 } : {}, especializacoes,
        metodos: { [um(ids("metodos"))]: 1 }, pericias, resistencias: { [um(ids("resistencias"))]: 1 },
        talentos: tem(tal.pegas), habilidades: tem(hab.pegas), gerais: tem(ger.pegas), aptidoes: tem(apt.pegas),
        trilhas: rng() < 0.4 ? { [um(ids("trilhas"))]: 1 + Math.floor(rng() * 5) } : {},
        treinamentos: rng() < 0.5 ? { [um(ids("treinamentos"))]: 1 + Math.floor(rng() * 4) } : {},
        alvosTreinamento: {}, treinosEspeciais: rng() < 0.2 ? { [um(ids("treinosEspeciais"))]: 1 } : {},
        feiticos: rng() < 0.6 ? { [um(ids("feiticos"))]: 1 + Math.floor(rng() * 4) } : {},
        internasHabilidades: internas("internasHabilidades", [...hab.pegas, ...automaticas]),
        internasTalentos: internas("internasTalentos", tal.pegas), internasAptidoes: internas("internasAptidoes", apt.pegas),
        internasOrigem: {}, internasAltoNivel: internas("internasAltoNivel", [...mel.pegas, ...len.pegas]),
        melhorias: tem(mel.pegas), lendarias: len.pegas.length ? { [len.pegas[0]]: 1 } : {}, apice: {}, catarse: {},
        itens: tem(alguns(ids("itens"), 0.03)),
        grausFerramenta: tipoFerramenta ? { [um(ids("grausFerramenta").filter((g) => g.startsWith(`${tipoFerramenta}:`)))]: 1 } : {},
        encantamentos: tem(encantamentos),
      },
      concedidas: {
        habilidades: {}, talentos: rng() < 0.1 ? { [um(ids("talentos"))]: 1 } : {}, aptidoes: {},
        pericias: rng() < 0.5 ? { [um(ids("pericias"))]: 1 } : {}, resistencias: {}, trilhas: {},
      },
      automaticas: { habilidades: tem(automaticas) },
      elegiveis: {
        habilidades: hab.elegiveis, talentos: tal.elegiveis, aptidoes: apt.elegiveis, gerais: ger.elegiveis,
        melhorias: mel.elegiveis, lendarias: len.elegiveis, apice: [],
      },
      criados: {
        feiticos: Array.from({ length: Math.floor(rng() * 4) }, () => ({
          tipo: um(LISTAS_FECHADAS.tipoFeitico), nivel: um(LISTAS_FECHADAS.nivelFeitico), acao: um([...LISTAS_FECHADAS.acao, null]),
          trocas: { dados: Math.floor(rng() * 3), acerto: 0, cd: 0, alcance: 0, area: 0 },
        })),
        armas: rng() < 0.2 ? [{ classe: um(LISTAS_FECHADAS.classeArma), categoria: um(LISTAS_FECHADAS.categoriaArma),
          grupo: um(LISTAS_FECHADAS.grupoArma), custo: 2 + Math.floor(rng() * 10), critico: 18 + Math.floor(rng() * 3), espacos: 1,
          propriedades: [] }] : [],
        habilidadesUnicas: rng() < 0.1 ? 1 : 0,
        forjas: [], dominios: rng() < 0.1 ? [{ versao: um(LISTAS_FECHADAS.versaoDominio), efeitos: 2 }] : [],
        votos: { contratuais: rng() < 0.1 ? 1 : 0, mecanicos: 0 },
        invocacoes: rng() < 0.15 ? [{ grau: um(LISTAS_FECHADAS.grauInvocacao), nivel: 1 + Math.floor(rng() * 10) }] : [],
        outros: { pacto: rng() < 0.05 ? 1 : 0, modificacoes: 0, tita: 0, oficios: rng() < 0.2 ? 1 : 0 },
      },
      numeros: {
        pv: pv * fora, pe: Math.floor(10 + nivel * 5 * (0.8 + rng() * 0.4)), defesa: 10 + Math.floor(nivel / 2 + rng() * 6),
        cd: 10 + Math.floor(nivel / 2 + rng() * 5), rdGeral: Math.floor(rng() * nivel / 3), rdEspecifico: 0, rdFisica: 0, rdAlma: 0,
        deslocamento: 9, voo: 0, atencao: 10 + Math.floor(nivel / 2), iniciativa: Math.floor(rng() * 8), bt: 2 + Math.floor(nivel / 4),
        acerto: 2 + Math.floor(nivel / 2 + rng() * 4), danoMedio: Math.floor(nivel * (2 + rng() * 2)), margemCritico: 20,
        periciaMaior: 3 + Math.floor(nivel / 2), preparo: 0, focos: 0,
        tr: { fortitude: Math.floor(nivel / 3), reflexos: Math.floor(nivel / 3), vontade: Math.floor(nivel / 3), astucia: 0, integridade: 0 },
      },
      marcas: { ajusteManual: fora > 1 ? ["pv"] : [], orcamentoEstourado: rng() < 0.03 ? ["habilidades"] : [] },
      atributos: {
        base, nivel: pontos, origem: bonus,
        final: Object.fromEntries(ATRIBUTOS.map((a) => [a, base[a] + pontos[a] + bonus[a]])),
        permanente: Object.fromEntries(ATRIBUTOS.map((a) => [a, base[a] + pontos[a] + bonus[a]])),
      },
    };
    if (!resumoValido(resumo, 2)) throw new Error(`resumo 2 fictício inválido na linha ${i}`);
    // A gravada antes do deploy da etapa 3 não tem `versao`, a de depois tem.
    linhas.push({ recebidoEm, resumo: rng() < 0.2 ? resumo : { ...resumo, versao: 2 } });
  }
  return linhas.sort((a, b) => a.recebidoEm.localeCompare(b.recebidoEm));
}
