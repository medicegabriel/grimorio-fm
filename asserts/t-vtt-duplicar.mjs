/* T-05, C-01/C-22: cópia do modelo e gravação pela guarda real, em armazém de memória. */
import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);

const AFTY = new URL("../src/systems/afty/", import.meta.url).href;
const ENC = AFTY + "encontros/";
await import(AFTY + "afty-derive.js");
const { criarEncontro, criarMarcador, duplicarEncontro, normalizarEncontro, remapearVttDaCopia } = await import(ENC + "modelo.js");
const { AVISOS_VTT_DO_ENCONTRO, gravarVttDoEncontro, lerVttDoEncontro } = await import(ENC + "usar-encontro.js");
const { CHAVE_LISTA, gravarLista } = await import(ENC + "listas.js");
const { chaveDoVtt, tokensDoEncontro } = await import(ENC + "vtt/contrato-chave.js");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(nome + ": " + JSON.stringify(real) + " != " + JSON.stringify(esperado));
};

const agora = () => 100;
const original = criarEncontro({ id: "original", grupo: "site", nome: "Arena", agora });
const marcador = (id) => criarMarcador({ id, nome: id, mod: 3 });
const camposVtt = { vtt: {}, tokens: {}, cenaId: "arena", piso: "mezanino", x: 50, y: 20 };
const fonte = normalizarEncontro({
  ...original,
  config: { aceitarSozinho: true, ...camposVtt },
  combatentes: ["guardiao", "constructor", "reserva", "retirado"].map((id) => ({ ...marcador(id), ...camposVtt })),
});
const antesDaCopia = JSON.stringify(fonte);
let n = 0;
const gerarId = (prefixo) => prefixo + "_" + n++;
const { encontro: copia, mapaIds } = duplicarEncontro(fonte, { gerarId, agora, comMapaIds: true });
const novosIds = copia.combatentes.map((c) => c.id);

t("cada id antigo aponta para o id novo efetivamente usado", [...mapaIds],
  [["guardiao", "cmb_1"], ["constructor", "cmb_2"], ["reserva", "cmb_3"], ["retirado", "cmb_4"]]);
t("o id do Encontro também é novo", copia.id, "enc_0");
t("o retorno sem mapa continua sendo um Encontro", duplicarEncontro(fonte, { gerarId, agora }).nome, "Arena (cópia)");
t("o original em memória fica igual", JSON.stringify(fonte), antesDaCopia);

const token = (x, cenaId = "arena") => ({ cenaId, piso: "mezanino", x, y: 20, versao: 7 });
const posicao = { cenaId: "arena", x: 10, y: 20 };
const textoOriginal = JSON.stringify({
  versao: 1, encontroId: fonte.id, cenaAtiva: "arena",
  tokens: { guardiao: token(50), constructor: token(60, "patio"), orfao: token(70), retirado: token(80) },
  avulsos: [{ id: "estatua", ...posicao }],
  movimento: { diagonal: "euclidiana", excecoes: { guardiao: "livre", orfao: "naVez" } },
  automacao: { excecoes: { constructor: { estocada: "sugerir" }, orfao: { estocada: "sugerir" } } },
  visao: { compartilhadaEntreJogadores: false },
  trilha: [{ opId: "mov_1", tokenId: "guardiao", de: posicao, para: { ...posicao, x: 50 } }],
  removidos: { retirado: { versao: 8, em: 10 } },
  extraPessoal: JSON.parse('{"campo":{"__proto__":{"indevido":true},"valor":3}}'),
});
const chaveOriginal = chaveDoVtt(fonte.id);
const chaveNova = chaveDoVtt(copia.id);
const chaveCena = "afty_cena_v1:arena";
const textoCena = '{"id":"arena","nome":"Arena"}';
const itens = new Map([["dev_vtt", "1"], [chaveOriginal, textoOriginal], [chaveCena, textoCena]]);
const escritas = [];
const armazem = {
  getItem: (id) => itens.get(id) ?? null,
  setItem: (id, texto) => {
    escritas.push(id);
    itens.set(id, texto);
  },
};

const lida = lerVttDoEncontro(fonte.id, armazem).chave;
t("a chave lida tem o órfão e a trilha para testar seus descartes", [Object.hasOwn(lida.tokens, "orfao"), lida.trilha.length], [true, 1]);
const proposta = remapearVttDaCopia(lida, copia.id, mapaIds);
t("a preparação não escreve no armazém", escritas, []);
const r = gravarVttDoEncontro(copia.id, () => proposta, { armazem, idsDosCombatentes: novosIds, agora });
t("a guarda grava somente a chave da cópia", [r.ok, escritas], [true, [chaveNova]]);
const guardada = lerVttDoEncontro(copia.id, armazem).chave;
t("a chave guardada usa o id da cópia", guardada.encontroId, copia.id);
t("todo token aponta para combatente da cópia, sem órfão nem removido", Object.keys(guardada.tokens), ["cmb_1", "cmb_2"]);
t("as posições ficam nas mesmas cenas e pisos, com versões novas", Object.values(guardada.tokens).map(
  ({ cenaId, piso, x, y, versao }) => [cenaId, piso, x, y, versao],
), [["arena", "mezanino", 50, 20, 1], ["patio", "mezanino", 60, 20, 1]]);
t("o combatente sem token fica na bandeja", tokensDoEncontro(guardada, novosIds).bandeja, ["cmb_3", "cmb_4"]);
t("a cena ativa e o avulso seguem as mesmas referências", [guardada.cenaAtiva, guardada.avulsos[0].cenaId], ["arena", "arena"]);
t("a chave da cena é a mesma", armazem.getItem(chaveCena), textoCena);
t("o texto da chave original fica byte a byte igual", armazem.getItem(chaveOriginal), textoOriginal);
t("as exceções seguem os ids novos", [guardada.movimento.excecoes, guardada.automacao.excecoes],
  [{ cmb_1: "livre" }, { cmb_2: { estocada: "sugerir" } }]);
t("a cópia conserva as configurações da mesa", [guardada.movimento.diagonal, guardada.visao.compartilhadaEntreJogadores],
  ["euclidiana", false]);
t("a luta nova não herda trilha nem registros de remoção", [guardada.trilha, Object.hasOwn(guardada, "removidos")], [[], false]);
t("campo pessoal desconhecido fica, sem __proto__ aninhado", guardada.extraPessoal, { campo: { valor: 3 } });

t("a lista do Encontro é gravada", gravarLista("site", [fonte, copia], armazem).ok, true);
const [, item] = JSON.parse(armazem.getItem(CHAVE_LISTA.site));
t("a lista recebe o Encontro sem o mapa ou a chave do VTT", Object.keys(item).sort(), Object.keys(original).sort());
t("config gravado tem apenas aceitarSozinho", item.config, { aceitarSozinho: true });
t("o combatente gravado tem apenas os campos do modelo", item.combatentes.map((c) => Object.keys(c).sort()),
  novosIds.map(() => ["dono", "flags", "id", "iniciativa", "motor", "nome", "tipo", "visao"]));

t("Encontro sem chave não gera proposta", remapearVttDaCopia(null, copia.id, mapaIds), null);
t("chave de versão futura não gera proposta", remapearVttDaCopia({ versao: 2 }, copia.id, mapaIds), null);
itens.set("dev_vtt", "");
const desligado = "copia_sem_vtt";
t("dev_vtt desligado impede a cópia da chave", gravarVttDoEncontro(
  desligado, () => proposta, { armazem, idsDosCombatentes: novosIds, agora },
).erro, AVISOS_VTT_DO_ENCONTRO.DESLIGADO);
t("a recusa deixa o destino sem chave", armazem.getItem(chaveDoVtt(desligado)), null);

if (bad.length) console.error(bad.join("\n"));
console.log("TODOS OS " + ok + " ASSERTS PASSARAM");
process.exitCode = bad.length ? 1 : 0;
