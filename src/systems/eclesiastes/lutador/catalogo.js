import dados from "./catalogo.json" with { type: "json" };
import { ehFichaEclesiastes } from "../regras";

export const ID_LUTADOR_ECL = "ecl_lut_";
const id = (chave) => ID_LUTADOR_ECL + chave;
export const ELEMENTOS_FURIA = { acido: "Ácido", chocante: "Eletricidade", queimante: "Fogo", congelante: "Frio" };

const DISTINCOES_LUTADOR = {
  dojo: "Campeão do Dojo",
  bebado: "Mestre Bêbado",
  mahou: "Mestre do Mahou Jutsu",
};

const ENTRADAS_DISTINCAO = {
  dojo: "golpe_concentrado",
  bebado: "felicidade_engarrafada",
  mahou: "palma_mistica",
};

export const PERFIS_LUTADOR = {
  desarmado: "Desarmado",
  combinacoes: "Combinações",
  defesa: "Defesa Corporal",
  ...DISTINCOES_LUTADOR,
  barbaro: "Bárbaro",
};

const atributo = (attr, valor) => ({ tipo: "atributo", attr, valor });
const pericia = (nome) => ({ tipo: "pericia", pericia: nome });
const tr = (nome) => ({ tipo: "resistencia", resistencia: nome });
const hab = (chave) => ({ tipo: "habilidade", id: id(chave) });
const qualquer = (label, ...opcoes) => ({ tipo: "lutadorQualquer", label, opcoes });
const combinacoes = (quantidade) => ({ tipo: "lutadorCombinacoes", quantidade });
const couro = ["bracos_calejados", "corpo_calejado", "sentidos_do_tigre"];
const brigaOuEstilo = qualquer("Briga ou Estilo Desarmado", hab("briga"),
  { tipo: "escolha", habId: "cmb_repertorio_do_especialista", opcaoId: "desarmado", label: "Estilo Desarmado" });

const requisitos = {
  jogo_de_pernas: [atributo("destreza", 14)],
  lingua_dos_becos: [atributo("forca", 12), pericia("intimidacao")],
  sarado: [atributo("forca", 18)],
  combinacao_chute_circular: [combinacoes(1)],
  combinacao_um_dois: [hab("jogo_de_pernas")],
  danca_marcial: [pericia("acrobacia"), pericia("performance")],
  golpe_concentrado: [atributo("sabedoria", 14), hab("briga")],
  logica_alcoolica: [tr("fortitude"), pericia("luta"), brigaOuEstilo],
  alma_de_bronze: [hab("furia")],
  furia_da_savana: [hab("furia")],
  furia_raivosa: [hab("furia")],
  chave: [atributo("inteligencia", 12), hab("lutador_de_chao")],
  mestre_das_combinacoes: [combinacoes(2)],
  caminho_da_mao_armada: [hab("golpe_concentrado")],
  bafo_de_troll: [hab("logica_alcoolica")],
  mahou_jutsu: [pericia("feiticaria"), brigaOuEstilo],
  arremesso_violento: [hab("furia_da_savana")],
  golpear_brecha: [hab("aparar_ataque")],
  imobilizacao: [hab("chave")],
  gingado_elusivo: [hab("danca_marcial")],
  caminhar_do_dragao: [hab("golpe_concentrado"), pericia("atletismo")],
  bafo_de_dragao: [atributo("constituicao", 16), hab("bafo_de_troll")],
  bebida_revigorante: [hab("logica_alcoolica")],
  determinacao_da_dor: [atributo("constituicao", 12), hab("mahou_jutsu")],
  punho_dos_feiticos: [hab("mahou_jutsu")],
  espirito_inquebravel: [hab("alma_de_bronze")],
  furia_bestial: [hab("furia")],
  furia_elemental: [hab("furia")],
  furia_fria: [hab("furia_raivosa"), pericia("atletismo"), pericia("sobrevivencia"), tr("vontade")],
  sede_sanguinaria: [hab("furia"), hab("alma_de_bronze")],
  impacto_demolidor: [hab("potencia_superior")],
  potencia_superior: [hab("lutador_de_chao")],
  trincado: [atributo("constituicao", 18), hab("sarado")],
  controlar_a_respiracao: [hab("golpe_concentrado")],
  luta_ridicula: [pericia("enganacao"), hab("logica_alcoolica")],
  esplendor_vitorioso_inigualavel: [{ tipo: "lutadorBt", minimo: 4 }, hab("punho_dos_feiticos")],
  regeneracao_sobrenatural: [atributo("constituicao", 20), hab("vigor_primal"), hab("furia")],
  revide: [hab("furia"), hab("espirito_inquebravel")],
  rigidez_selvagem: [hab("furia")],
  duro_na_queda: [tr("vontade")],
  invencivel: [hab("confianca_dos_ringues")],
  sentidos_do_tigre: [hab("golpe_concentrado")],
  furia_titanica: [hab("furia")],
  maestria_do_punho: [hab("caminho_da_mao_vazia")],
  ritmo_ininterrupto: [hab("mestre_das_combinacoes")],
  corpo_inabalavel: [qualquer("Corpo Calejado ou Braços Calejados", hab("corpo_calejado"), hab("bracos_calejados"))],
  harmonia_do_dojo: [hab("controlar_a_respiracao")],
  embriaguez_perfeita: [hab("logica_alcoolica")],
  confluencia_marcial: [hab("punho_dos_feiticos")],
  furia_implacavel: [hab("alma_de_bronze")],
  dominio_do_clinche_controle_duplo: [hab("dominio_do_clinche")],
  punhos_da_ruina: [hab("punhos_de_demolicao")],
  o_corpo_e_a_arma: [hab("maestria_do_punho")],
  sequencia_perfeita: [hab("ritmo_ininterrupto")],
  fortaleza_viva: [hab("corpo_inabalavel")],
  o_ultimo_ensinamento: [hab("harmonia_do_dojo")],
  brinde_ao_impossivel: [hab("embriaguez_perfeita")],
  unidade_entre_punho_e_feitico: [hab("confluencia_marcial")],
  furia_indomavel: [hab("furia_implacavel")],
};

const efeitos = {
  briga: ["basico", "prop:marcial"].map((alvo) => ({ canal: "finezaAtaque", alvo, expr: "1" })),
  desenvolvimento_corporal: [{
    canal: "hp", expr: "min(nivel_lutador, 5) + 2 * max(0, min(nivel_lutador, 13) - 5) + 3 * max(0, min(nivel_lutador, 26) - 13)",
  }],
  reflexo_evasivo: [{ canal: "rdGeral", expr: "piso(nivel_lutador / 2) + max(0, nivel_lutador - 13)" }],
  gosto_pela_luta: [
    {
      canal: "danoBonus", alvo: "basico|prop:marcial|arma:mao_armada",
      expr: "1 + (nivel_lutador >= 9) + (nivel_lutador >= 13) + (nivel_lutador >= 17) + (nivel_lutador >= 21) + (nivel_lutador >= 26)",
    },
    { canal: "bonusTR", alvo: "fortitude", expr: "1 + (nivel_lutador >= 9) + (nivel_lutador >= 13) + (nivel_lutador >= 17) + (nivel_lutador >= 21) + (nivel_lutador >= 26)" },
    { canal: "acertoArma", alvo: "basico|prop:marcial|arma:mao_armada", quando: "nivel_lutador >= 6 e mod_tecnica >= 2",
      expr: "1 + (nivel_lutador >= 10) + (nivel_lutador >= 14) + (nivel_lutador >= 18) + (nivel_lutador >= 26)" },
  ],
  golpe_cruel: [{ canal: "margemCritico", alvo: "basico|arma:mao_armada", expr: "1" }],
  lutador_de_chao: ["agarrar", "derrubar"].map((alvo) => ({
    canal: "bonusManobra", alvo, expr: "2", quando: "nivel_lutador >= 6",
  })),
  enigma_do_aco: [
    { canal: "acertoArma", alvo: "arma:mundana", expr: "3" },
    { canal: "dadosNomeados", alvo: "d8", escopoLinha: "arma:mundana", expr: "2" },
  ],
  quebrando_tudo: [{ canal: "dadosNomeados", alvo: "d6", escopoLinha: "arma:improvisada", expr: "1", duracao: "temporaria" }],
  sarado: [
    { canal: "hp", quando: "forca >= 18", expr: "max(0, min(mod_forca, 5 - 3 * ecl_lut_alma))" },
    { canal: "bonusTR", alvo: "fortitude", quando: "forca >= 18", expr: "max(0, min(mod_forca, 5 - 3 * ecl_lut_alma))" },
  ],
  caminho_da_mao_vazia: [
    { canal: "danoBonus", alvo: "basico", quando: "desarmado ou ecl_lut_alma", expr: "4 - 2 * ecl_lut_alma" },
    { canal: "acertoArma", alvo: "basico", quando: "nivel_lutador >= 6 e desarmado", expr: "2" },
  ],
  bracos_calejados: [{ canal: "defesa", quando: "nivel_lutador >= 6 e nao armadura_equipada", expr: "max(0, min(5, mod_forca))" }],
  corpo_calejado: [
    { canal: "hp", expr: "20" },
    { canal: "defesa", expr: "max(0, piso(mod_constituicao / 2))" },
  ],
  trincado: [{ canal: "danoBonus", alvo: "basico", quando: "constituicao >= 18 e forca >= 18",
    expr: "max(0, min(mod_constituicao, 6))" }],
  seja_agua: [{ canal: "movimento", expr: "3" }],
  potencia_superior: [{ canal: "distanciaEmpurrao", expr: "3" }],
  convencido: [{ canal: "rdTipo", alvo: "psiquico", expr: "5" }],
  caminhar_do_dragao: [{ canal: "bonusPericia", alvo: "atletismo", expr: "5" }],
  sentidos_do_tigre: [
    { canal: "defesa", quando: "ecl_lut_movimento_livre", expr: "max(0, min(5, mod_sabedoria))" },
    { canal: "bonusTR", alvo: "reflexos", quando: "ecl_lut_movimento_livre", expr: "max(0, min(5, mod_sabedoria))" },
  ],
  corpo_supremo: [
    { canal: "movimento", expr: "3" },
    { canal: "rdFisico", expr: "10" },
    { canal: "defesa", expr: "3" },
  ],
  furia: [
    { canal: "danoBonus", alvo: "basico|atq:corpo", expr: "ecl_lut_furia * (1 + ecl_lut_furia_titanica)", duracao: "temporaria" },
    { canal: "acertoArma", alvo: "basico|atq:corpo", expr: "ecl_lut_furia_acerto", duracao: "temporaria" },
    { canal: "danoBonus", alvo: "cat:arremesso", quando: "ecl_lut_furia_arremesso", expr: "ecl_lut_furia * (1 + ecl_lut_furia_titanica)", duracao: "temporaria" },
    { canal: "acertoArma", alvo: "cat:arremesso", quando: "ecl_lut_furia_arremesso", expr: "ecl_lut_furia_acerto", duracao: "temporaria" },
  ],
  furia_da_savana: [{ canal: "movimento", expr: "3" }],
  furia_fria: [{ canal: "margemCritico", quando: "ecl_lut_furia > 0", expr: "1", duracao: "temporaria" }],
  furia_bestial: [{ canal: "dadosNomeados", alvo: "d8", escopoLinha: "arma:natural", quando: "ecl_lut_furia > 0", expr: "2", duracao: "temporaria" }],
  furia_indomavel: [
    { canal: "danoBonus", alvo: "basico|atq:corpo", quando: "ecl_lut_furia e ecl_lut_furia_indomavel", expr: "10", duracao: "temporaria" },
    { canal: "danoBonus", alvo: "cat:arremesso", quando: "ecl_lut_furia e ecl_lut_furia_indomavel e ecl_lut_furia_arremesso", expr: "10", duracao: "temporaria" },
  ],
  arremesso_violento: [{ canal: "dadosNomeados", alvo: "d8", escopoLinha: "cat:arremesso", quando: "ecl_lut_furia", expr: "1", duracao: "temporaria" }],
  rigidez_selvagem: [
    { canal: "defesa", expr: "ecl_lut_furia", duracao: "temporaria" },
    { canal: "bonusTR", alvo: "fortitude", expr: "ecl_lut_furia", duracao: "temporaria" },
    { canal: "rdGeral", expr: "ecl_lut_furia", duracao: "temporaria" },
  ],
  aquecimento: [{ canal: "acertoArma", alvo: "basico|arma:mao_armada", expr: "3 * ecl_lut_aquecimento", duracao: "temporaria" }],
  logica_alcoolica: [
    { canal: "bonusAcerto", expr: "ecl_lut_logica_acerto", duracao: "temporaria" },
    { canal: "danoBonus", expr: "ecl_lut_logica_dano", duracao: "temporaria" },
    { canal: "movimento", expr: "ecl_lut_logica_movimento", duracao: "temporaria" },
    { canal: "defesa", expr: "ecl_lut_logica_defesa", duracao: "temporaria" },
    { canal: "margemCritico", alvo: "basico", expr: "ecl_lut_logica_critico", duracao: "temporaria" },
    { canal: "bonusTR", expr: "ecl_lut_logica_tr", duracao: "temporaria" },
  ],
  danca_marcial: [
    { canal: "bonusPericia", alvo: "acrobacia", expr: "ecl_lut_danca", duracao: "temporaria" },
    { canal: "bonusManobra", alvo: "fintar", expr: "ecl_lut_danca", duracao: "temporaria" },
    { canal: "defesa", expr: "ecl_lut_danca * (nivel_lutador >= 6)", duracao: "temporaria" },
  ],
};

const aptidoes = {
  id: "ecl_lut_escolha_aptidao",
  label: "Aptidão",
  repetivel: true,
  opcoes: [["au", "Aura"], ["cl", "Controle e Leitura"]].map(([alvo, nome]) => ({
    id: id("aptidao_" + alvo), nome, efeitos: [{ canal: "nivelAptidao", alvo, expr: "1", grupoNaoAcumula: `ecl_aptidao_marcial_${alvo}` }],
  })),
};

const perfilPorNome = new Map(Object.entries(PERFIS_LUTADOR).map(([chave, nome]) => [nome, chave]));

export const HABILIDADES_LUTADOR_ECL = dados.map((entrada) => {
  const chave = entrada.id.slice(ID_LUTADOR_ECL.length);
  const trilha = entrada.grupo?.split(" - ")[0];
  const perfil = perfilPorNome.get(entrada.nome.split(" - ")[1]);
  const distincao = Object.keys(DISTINCOES_LUTADOR).find((valor) => DISTINCOES_LUTADOR[valor] === trilha)
    ?? (Object.hasOwn(DISTINCOES_LUTADOR, perfil) ? perfil : undefined);
  const poderDeEntrada = ENTRADAS_DISTINCAO[distincao];
  const requisitosDoPoder = requisitos[chave] ?? [];
  return {
    ...entrada,
    ...(entrada.nivel > 17 && entrada.tipo === "nivel" ? { nivel: 17, nivelMin: entrada.nivel } : {}),
    especializacaoId: "lutador",
    automatica: entrada.tipo === "base",
    distincao,
    perfil,
    requisitos: [
      ...requisitosDoPoder,
      ...(poderDeEntrada && poderDeEntrada !== chave && !requisitosDoPoder.some((r) => r.id === id(poderDeEntrada))
        ? [hab(poderDeEntrada)] : []),
      ...(couro.includes(chave) ? [{ tipo: "lutadorCouro", ids: couro.filter((outro) => outro !== chave).map(id) }] : []),
    ],
    efeitos: efeitos[chave] ?? [],
    ...(chave === "aptidoes_de_luta" ? { escolha: aptidoes } : {}),
    ...(chave === "furia_elemental" ? { escolha: {
      id: id("elemento_da_furia"), label: "Elemento", permanente: true,
      opcoes: Object.entries(ELEMENTOS_FURIA).map(([tipo, nome]) => ({ id: id("elemento_" + tipo), nome })),
    } } : {}),
  };
});

export const LUTADOR_ECL_POR_ID = Object.fromEntries(HABILIDADES_LUTADOR_ECL.map((entrada) => [entrada.id, entrada]));
const NIVEIS_DE_BASE = [...new Set(dados.filter((entrada) => entrada.tipo === "base").map((entrada) => entrada.nivel))];
export const vagasDasBasesDeLutador = (nivel) => NIVEIS_DE_BASE.filter((marco) => nivel >= marco).length;

export const habilidadeLutadorEcl = (chave) => LUTADOR_ECL_POR_ID[chave] ?? null;
export const ehHabilidadeLutadorEcl = (chave) => typeof chave === "string" && chave.startsWith(ID_LUTADOR_ECL);
export const ehHabilidadeLutadorAntiga = (chave) => typeof chave === "string" && chave.startsWith("lut_");

export function perfilLutadorEcl(ficha) {
  const perfil = ficha?.especializacaoConfig?.lutadorPerfil;
  return Object.hasOwn(PERFIS_LUTADOR, perfil) ? perfil : null;
}

const equivalentesAntigos = {
  lut_manobras_finalizadoras: "manobra_finalizadora",
  lut_redirecionar_forca: "redirecionamento_de_forca",
};
const basesAntigas = new Set([
  "lut_corpo_treinado", "lut_empolgacao", "lut_reflexo_evasivo", "lut_implemento_marcial",
  "lut_gosto_pela_luta", "lut_empolgacao_maxima", "lut_lutador_superior", "lut_ataque_extra",
]);

export function migrarLutadorEcl(ficha) {
  if (!ehFichaEclesiastes(ficha) || !Array.isArray(ficha.habilidades) || !ficha.habilidades.some(ehHabilidadeLutadorAntiga)) return ficha;
  const habilidades = new Set(ficha.habilidades.filter((chave) => !ehHabilidadeLutadorAntiga(chave)));
  const semEquivalente = new Set(ficha.especializacaoConfig?.lutadorPoderesAnteriores ?? []);
  const escolhasHabilidade = { ...ficha.escolhasHabilidade };
  for (const antiga of ficha.habilidades.filter(ehHabilidadeLutadorAntiga)) {
    const nova = id(equivalentesAntigos[antiga] ?? antiga.slice(4));
    if (LUTADOR_ECL_POR_ID[nova]?.tipo === "nivel") {
      habilidades.add(nova);
      if (antiga === "lut_aptidoes_de_luta" && escolhasHabilidade[antiga]) {
        const opcoes = escolhasHabilidade[antiga].map((opcao) => ({
          lut_aptidao_aura: id("aptidao_au"),
          lut_aptidao_controle_leitura: id("aptidao_cl"),
        })[opcao]).filter(Boolean);
        escolhasHabilidade[nova] = [...new Set([...(escolhasHabilidade[nova] ?? []), ...opcoes])];
      }
    } else if (!basesAntigas.has(antiga)) {
      semEquivalente.add(antiga);
    }
    delete escolhasHabilidade[antiga];
  }
  return {
    ...ficha, habilidades: [...habilidades], escolhasHabilidade,
    especializacaoConfig: {
      ...ficha.especializacaoConfig,
      lutadorPoderesAnteriores: [...semEquivalente],
    },
  };
}
