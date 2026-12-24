/* VOTOS NATIVOS: Contratuais ilimitados, Mecânicos limitados pelo BT e
   Benefício/Malefício ligados ao Motor. */
import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);

const R = new URL("../src/systems/afty/", import.meta.url).href;
const {
  createBlankVotoContratual,
  createBlankVotoMecanico,
  efeitosDeVotos,
  limiteVotosMecanicos,
  votoPadraoDeAddon,
  votosDaFicha,
} = await import(R + "afty-votos.js");
const { createBlankAfty, mesclaFichaAfty } = await import(R + "afty-schema.js");
const { deriveAfty } = await import(R + "afty-derive.js");
const { estadoDaTecnica } = await import(R + "afty-estilo-sombras.js");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esperado)}`);
};

const blank = createBlankAfty();
t("ficha nova traz Votos vazios", blank.votos, { contratuais: [], mecanicos: [] });
t("Voto Contratual nasce só com texto", Object.keys(createBlankVotoContratual()).sort(), ["id", "texto"]);
t("Voto Mecânico nasce com os dois lados", Object.keys(createBlankVotoMecanico()).sort(),
  ["beneficio", "id", "maleficio", "narrativa", "nome"]);

t("limite Mecânico é o BT", [limiteVotosMecanicos(0), limiteVotosMecanicos(4), limiteVotosMecanicos(8)], [0, 4, 8]);
t("limite saneia negativo e decimal", [limiteVotosMecanicos(-3), limiteVotosMecanicos(3.9)], [0, 3]);

const muitosContratuais = Array.from({ length: 50 }, (_, i) => ({ id: `c${i}`, texto: `Contrato ${i}` }));
t("Contratuais não são cortados", votosDaFicha({ votos: { contratuais: muitosContratuais, mecanicos: [] } }).contratuais.length, 50);

const mecanico = (id, valor) => ({
  id,
  nome: id,
  narrativa: "Narrativa",
  beneficio: { texto: "Benefício", efeitos: [{ canal: "rdGeral", expr: String(valor) }] },
  maleficio: { texto: "Malefício", efeitos: [{ canal: "movimento", expr: "-1" }] },
});
const comTres = { votos: { contratuais: muitosContratuais, mecanicos: [mecanico("a", 1), mecanico("b", 2), mecanico("c", 3)] } };
const efeitosDois = efeitosDeVotos(comTres, 2);
t("só BT Votos Mecânicos emitem efeitos", efeitosDois.length, 4);
t("o Voto acima do BT não emite", efeitosDois.some((efeito) => efeito.nome.includes("Voto c")), false);
t("Benefício e Malefício usam origem Voto", [...new Set(efeitosDois.map((efeito) => efeito.origem))], ["voto"]);
t("BT zero não emite efeito", efeitosDeVotos(comTres, 0), []);

const efeitoCompleto = efeitosDeVotos({
  votos: {
    contratuais: [],
    mecanicos: [{
      id: "completo",
      nome: "Completo",
      narrativa: "",
      beneficio: {
        texto: "",
        efeitos: [{
          canal: "bonusPericia", alvo: "atletismo", expr: "bt", quando: "nd >= 5", duracao: "temporaria",
        }],
      },
      maleficio: { texto: "", efeitos: [] },
    }],
  },
}, 1)[0];
t("Voto preserva alvo, condição e duração", {
  alvo: efeitoCompleto.alvo,
  quando: efeitoCompleto.quando,
  duracao: efeitoCompleto.duracao,
}, { alvo: "atletismo", quando: "nd >= 5", duracao: "temporaria" });

const legado = {
  pacto: {
    nome: "Receptáculo",
    descricao: "Voto legado",
    beneficios: [
      { texto: "Mais PE", efeitos: [{ canal: "pe", expr: "2 * nd" }] },
      { texto: "Mais Shikigamis", efeitos: [] },
    ],
    maleficios: [
      { texto: "Menos PV", efeitos: [{ canal: "hp", expr: "-6 * nd" }] },
      { texto: "Regra de mesa", efeitos: [] },
    ],
  },
};
const convertido = votosDaFicha(legado).mecanicos[0];
t("Pacto legado vira um Voto", convertido.nome, "Receptáculo");
t("descrição antiga vira narrativa", convertido.narrativa, "Voto legado");
t("Benefícios antigos são unidos", convertido.beneficio.texto, "Mais PE\n\nMais Shikigamis");
t("Malefícios antigos são unidos", convertido.maleficio.texto, "Menos PV\n\nRegra de mesa");
t("efeitos antigos são preservados", [convertido.beneficio.efeitos.length, convertido.maleficio.efeitos.length], [1, 1]);
t("merge grava a migração no formato novo", mesclaFichaAfty(legado).votos.mecanicos[0].nome, "Receptáculo");

const pacote = { id: "modelo", nome: "Modelo", pactoPadrao: legado.pacto };
const modelo = votoPadraoDeAddon({ addons: [pacote] });
t("addon antigo oferece um modelo de Voto", [modelo.addonNome, modelo.voto.nome], ["Modelo", "Receptáculo"]);
t("o modelo não depende de abrir aba por primitiva", votoPadraoDeAddon({ addons: [{ ...pacote, permite: [] }] }).voto.nome, "Receptáculo");

const criatura = createBlankAfty();
criatura.core.nd = 20;
const semVoto = deriveAfty(criatura);
criatura.votos.mecanicos = [{
  id: "motor",
  nome: "Teste do Motor",
  narrativa: "",
  beneficio: { texto: "", efeitos: [
    { canal: "rdGeral", expr: "5", quando: "bt > 0", duracao: "temporaria" },
    { canal: "bonusPericia", alvo: "atletismo", expr: "2" },
  ] },
  maleficio: { texto: "", efeitos: [] },
}];
const comVoto = deriveAfty(criatura);
t("efeito do Voto chega ao derivado", comVoto.rdGeral - semVoto.rdGeral, 5);
{
  const todos = createBlankAfty();
  todos.core.nd = 20;
  const antes = deriveAfty(todos).attrEff;
  todos.votos.mecanicos = [{ id: "todos", nome: "BT em Todos", narrativa: "", beneficio: { texto: "", efeitos: [{ canal: "atributo", expr: "bt" }] }, maleficio: { texto: "", efeitos: [] } }];
  const depois = deriveAfty(todos);
  t("Voto sem alvo soma o BT em todos os atributos", Object.keys(antes).map((a) => depois.attrEff[a] - antes[a]), Object.keys(antes).map(() => depois.maestria));
}
{
  const lim = createBlankAfty();
  lim.core.nd = 20;
  lim.votos.mecanicos = [{ id: "lim", nome: "Limite em Todos", narrativa: "", beneficio: { texto: "", efeitos: [{ canal: "limiteAtributo", expr: "8" }] }, maleficio: { texto: "", efeitos: [] } }];
  t("Voto sem alvo sobe o limite de todos os atributos", Object.values(deriveAfty(lim).attrLimiteEfetivo), [28, 28, 28, 28, 28, 28]);
}
t("a ficha expõe o BT usado como limite", comVoto.maestria > 0, true);
t("editor recebe valor, condição e duração resolvidos", {
  valor: comVoto.votosEfeitos.motor.beneficio[0].valor,
  ativo: comVoto.votosEfeitos.motor.beneficio[0].ativo,
  quando: comVoto.votosEfeitos.motor.beneficio[0].quando,
  duracao: comVoto.votosEfeitos.motor.beneficio[0].duracao,
}, { valor: 5, ativo: true, quando: "bt > 0", duracao: "temporaria" });
t("editor recebe o tipo de alvo do canal", {
  alvo: comVoto.votosEfeitos.motor.beneficio[1].alvo,
  alvoTipo: comVoto.votosEfeitos.motor.beneficio[1].alvoTipo,
}, { alvo: "atletismo", alvoTipo: "pericia" });

criatura.votos.mecanicos[0].beneficio.efeitos[0].quando = "0";
const condicaoFalsa = deriveAfty(criatura);
t("condição falsa desliga o efeito no motor", condicaoFalsa.rdGeral - semVoto.rdGeral, 0);
t("condição falsa aparece inativa no editor", condicaoFalsa.votosEfeitos.motor.beneficio[0].ativo, false);

/* A PRÉVIA DO EDITOR LÊ O MESMO ATRIBUTO QUE O MOTOR (2026-12-23). O canal `atributo`
   é avaliado com o atributo de antes dele, e a prévia usava o final. */
{
  const linhaAttr = (expr, extra = {}) => ({ canal: "atributo", alvo: "constituicao", expr, ...extra });
  const base = () => {
    const c = createBlankAfty();
    c.core.nd = 10;
    c.attributes = { ...c.attributes, constituicao: 8 };
    return c;
  };
  const voto = (...efeitos) => [{ id: "v", nome: "V", narrativa: "", beneficio: { texto: "", efeitos }, maleficio: { texto: "", efeitos: [] } }];
  const con = (d) => d.attrEff.constituicao;
  const partida = con(deriveAfty(base()));

  const c1 = base();
  c1.votos.mecanicos = voto(linhaAttr("constituicao + 3"), { canal: "hp", expr: "constituicao" });
  const d1 = deriveAfty(c1);
  t("Voto de constituicao + 3 sobre CON 8: a prévia dá 11 e a ficha 19", [partida, d1.votosEfeitos.v.beneficio[0].valor, con(d1)], [8, 11, 19]);
  t("canal que não é de atributo segue lendo o atributo final na prévia", d1.votosEfeitos.v.beneficio[1].valor, 19);

  // A condição também é lida com o atributo de antes.
  const c2 = base();
  c2.votos.mecanicos = voto(linhaAttr("4", { quando: "constituicao < 10" }));
  const d2 = deriveAfty(c2);
  t("a condição sobre o próprio atributo segue o Motor", [d2.votosEfeitos.v.beneficio[0].ativo, con(d2)], [true, 12]);

  // O temporário do Voto fica no montante (lê a base); o que lê a bancada desce (lê o permanente).
  for (const [nome, quando, combate, esperado] of [["sem bancada", undefined, false, 4], ["com bancada", "em_combate", true, 5]]) {
    const c = base();
    c.votos.mecanicos = voto(linhaAttr("2"), linhaAttr("constituicao / 2", { duracao: "temporaria", ...(quando ? { quando } : {}) }));
    c.combate = { ...c.combate, ativo: combate };
    const d = deriveAfty(c);
    t(`Voto temporário ${nome}: a prévia é a parcela da ficha`, [d.votosEfeitos.v.beneficio[1].valor, con(d) - 10], [esperado, esperado]);
  }

  // Funcionamento Básico (principal e adicional), Passivo e Catarse: a prévia de cada um, contra o Motor.
  const fontes = {
    "Funcionamento Básico": [(c, ef) => { c.core.tecnicaEfeitos = ef; }, (d) => d.tecnicaEfeitos],
    "Funcionamento adicional": [(c, ef) => { c.core.funcionamentosAdicionais = [{ id: "fb2", nome: "Outro", efeitos: ef }]; }, (d) => d.funcionamentoEfeitos.fb2],
    "Feitiço Passivo": [(c, ef) => { c.feiticos = [{ id: "p1", nome: "P", tipo: "passivo", efeitosPassivo: ef }]; }, (d) => d.passivosEfeitos.p1],
    Catarse: [(c, ef) => { c.catarse = { ...c.catarse, compras: [{ id: "k1", familia: "texto", nome: "K", custo: 0, quantidade: 1, efeitos: ef }] }; }, (d) => d.catarseEfeitos.k1],
  };
  for (const [nome, [escreve, le]] of Object.entries(fontes)) {
    const p = base();
    escreve(p, [linhaAttr("constituicao + 3")]);
    const dp = deriveAfty(p);
    t(`${nome} permanente: a prévia lê a base`, [le(dp)[0].valor, con(dp)], [11, 19]);
    // O +2 permanente vem do Voto: o temporário desta fonte já o enxerga.
    const q = base();
    q.votos.mecanicos = voto(linhaAttr("2"));
    escreve(q, [linhaAttr("constituicao / 2", { duracao: "temporaria" })]);
    const dq = deriveAfty(q);
    t(`${nome} temporário: a prévia lê o permanente`, [le(dq)[0].valor, con(dq)], [5, 15]);
  }

  // Técnica de Estilo Especial: sempre temporária no Motor, mesmo sem a linha dizer.
  const e = base();
  e.core.origem = { id: "sem_tecnica" };
  e.aptidoes = { ...e.aptidoes, dom: 4 };
  const semEstilo = con(deriveAfty(e));
  e.estilosSombra = [{ id: "est1", tipo: "especial", nome: "E", descricao: "", efeitos: [linhaAttr("constituicao / 2")] }];
  e.votos.mecanicos = voto(linhaAttr("2"));
  e.combate = { ...e.combate, ativo: true, estilo_ativo: true, [estadoDaTecnica("est1")]: 1 };
  const de = deriveAfty(e);
  t("Estilo Especial: a prévia lê o permanente", [de.estiloEfeitos.est1[0].valor, con(de) - semEstilo - 2], [5, 5]);
}

console.log(bad.length ? `FALHAS (${bad.length}):\n` + bad.join("\n") : `TODOS OS ${ok} ASSERTS PASSARAM`);
process.exitCode = bad.length ? 1 : 0;
