/* T-18, plano 3.4. O percurso passa pelo redutor e pela guarda da chave do VTT. */
import { register } from "node:module";

register("data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith('.')&&!s.endsWith('.js'))return n(s+'.js',c);throw e}}", import.meta.url);
await import("../src/systems/afty/afty-derive.js");

const encontros = "../src/systems/afty/encontros/";
const { normalizarCena } = await import(`${encontros}vtt/contrato-cena.js`);
const { chaveDoVtt, criarChaveVtt, normalizarToken } = await import(`${encontros}vtt/contrato-chave.js`);
const { AVISOS_DO_VTT, passoDoVtt } = await import(`${encontros}redutor.js`);
const { aplicarNoVtt, AVISOS_VTT_DO_ENCONTRO, gravarVttDoEncontro } = await import(`${encontros}usar-encontro.js`);
const {
  AVISOS_DOS_PISOS, localDaVez, localDoPiso, marcaNaOrdem, modoDasPassagens, modoEfetivoDasPassagens, passagemAoEntrar, passoDaPassagem,
  passoDaTrocaDeCena, pisosOrdenados, tokensNoPiso,
} = await import(`${encontros}vtt/pisos.js`);

let ok = 0;
const bad = [];
function t(nome, real, esperado) {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esperado)}`);
}

const castelo = "castelo";
const jardim = "jardim";
const terreo = "terreo";
const torre = "torre";
const pos = (cenaId, piso, x, y) => ({ cenaId, piso, x, y });
const retangulo = { tipo: "retangulo", pontos: [[20, 20], [10, 10]] };
const escada = { id: "escada", comportamento: "passagem", forma: retangulo, destino: pos(castelo, torre, 40, 50) };
const descida = { ...escada, id: "descida", destino: pos(castelo, terreo, 32, 36) };
const portao = { ...escada, id: "portao", destino: pos(jardim, null, 60, 70) };
const local = normalizarCena({ id: castelo, pisos: [
  { id: torre, ordem: 1, regioes: [descida, portao] },
  { id: terreo, ordem: 0, regioes: [escada] },
] });
const externa = normalizarCena({ id: jardim, pisos: [{ id: terreo }] });
const cenas = new Map([[castelo, local], [jardim, externa]]);
const lerCena = (id) => cenas.get(id);
const de = pos(castelo, null, 5, 15);
const token = { ...pos(castelo, null, 15, 15), versao: 4, elevacao: 2, tamanhoManual: "grande", extra: { guardado: true } };
const entrada = { cena: local, de, token, lerCena };
const sugestao = passagemAoEntrar(entrada);

t("pisos entram na ordem da cena", pisosOrdenados(local).map((p) => p.id), [terreo, torre]);
t("ordenar não muda o documento", local.pisos.map((p) => p.id), [torre, terreo]);
t("posição antiga de piso nulo usa o primeiro", localDoPiso(local), { cenaId: castelo, piso: terreo });
t("piso apagado não cai em outro recorte", localDoPiso(local, "apagado"), null);
t("cena vazia tem piso implícito", localDoPiso(normalizarCena({ id: "vazia" })), { cenaId: "vazia", piso: null });
t("a subida nasce como sugestão", [sugestao.modo, sugestao.rotulo, sugestao.destino], ["sugerir", "Subir", escada.destino]);
t("no automático a passagem fornece o mesmo destino", passagemAoEntrar({ ...entrada, modo: "automatico" }).destino, escada.destino);
t("desligado não sugere", passagemAoEntrar({ ...entrada, modo: "desligado" }), null);
t("ficar dentro não retrigera", passagemAoEntrar({ ...entrada, de: { ...de, x: 12 } }), null);
t("começar na borda e sair não retrigera", passagemAoEntrar({ ...entrada, de: { ...de, x: 10 }, token: { ...token, x: 5 } }), null);
t("mudar de piso não encadeia nova passagem", passagemAoEntrar({ ...entrada, de: { ...de, piso: torre } }), null);
t("salto sobre o retângulo detecta a entrada", passagemAoEntrar({ ...entrada, token: { ...token, x: 25 } }).regiaoId, "escada");
t("trecho fora da região não dispara", passagemAoEntrar({ ...entrada, de: { ...de, y: 5 }, token: { ...token, y: 5 } }), null);
t("ordem da cena define o rótulo de descida", passagemAoEntrar({
  ...entrada, de: { ...de, piso: torre }, token: { ...token, piso: torre },
}).rotulo, "Descer");

const comRegioes = (regioes) => normalizarCena({ ...local, pisos: [{ ...local.pisos[1], regioes }, local.pisos[0]] });
const passagemCom = (regioes, campos = {}) => passagemAoEntrar({ ...entrada, cena: comRegioes(regioes), ...campos });
const privada = { ...escada, visivelPara: "mestre" };
t("passagem privada não aparece para o jogador", passagemCom([privada]), null);
t("Mestre pode usar passagem privada", passagemCom([privada], { papel: "mestre" }).regiaoId, "escada");
t("cena apagada não recebe token", passagemCom([portao], { lerCena: () => null }), null);
t("cena de versão futura não recebe token", passagemCom([portao], { lerCena: () => ({ ...externa, versao: 2 }) }), null);
t("piso de destino apagado é recusado", passagemCom([{ ...escada, destino: { ...escada.destino, piso: "apagado" } }]), null);
t("passagem no próprio piso não é sugerida", passagemCom([{ ...escada, destino: { ...escada.destino, piso: terreo } }]), null);
t("passagem inválida não esconde a válida seguinte", passagemCom([{ ...escada, id: "invalida", destino: null }, escada]).regiaoId, "escada");
t("polígono detecta travessia", passagemCom([{ ...escada, forma: {
  tipo: "poligono", pontos: [[10, 10], [24, 15], [10, 20]],
} }], { token: { ...token, x: 30 } }).regiaoId, "escada");
t("círculo detecta travessia", passagemCom([{ ...escada, forma: {
  tipo: "circulo", pontos: [[15, 15], [20, 15]],
} }], { token: { ...token, x: 25 } }).regiaoId, "escada");
t("portão resolve piso implícito na segunda cena", passagemCom([portao]).destino, pos(jardim, terreo, 60, 70));
t("portão recebe o rótulo Atravessar", passagemCom([portao]).rotulo, "Atravessar");

const encontroId = "sessao";
const chave = {
  ...criarChaveVtt(encontroId), cenaAtiva: castelo, extra: "personalizado",
  tokens: { viajante: token, vigia: { ...pos(castelo, terreo, 1, 2), versao: 2 },
    sentinela: pos(castelo, torre, 1, 2), outro: pos(jardim, terreo, 1, 2) },
};
const texto = JSON.stringify(chave);
const aplicar = (passo, salvo = texto, contexto) => aplicarNoVtt(salvo, passo, { encontroId, contexto, agora: () => 123 });
const trilha = { opId: "subiu", caminho: [[token.x, token.y]], custoM: 0, autor: { papel: "mestre" }, em: 123 };
const subir = passoDaPassagem("viajante", sugestao, { lerCena, movimento: trilha });
const subiu = aplicar(subir);
const configurarPassagens = (modo) => passoDoVtt({ tipo: "CONFIGURAR_VTT", automacao: { itens: { passagens: modo } } });
const modoAutomatico = aplicar(configurarPassagens("automatico"));
const modoDesligado = aplicar(configurarPassagens("desligado"), modoAutomatico.texto);
const modoPausado = aplicar(passoDoVtt({ tipo: "CONFIGURAR_VTT", automacao: { pausada: true } }), modoAutomatico.texto);
const automatica = passagemAoEntrar({ ...entrada, modo: modoEfetivoDasPassagens(modoAutomatico.chave) });
const passoAutomatico = passoDaPassagem("viajante", automatica, { lerCena, movimento: trilha });
t("mesa antiga mantém Sugerir ao omitir a configuração", modoDasPassagens(chave), "sugerir");
t("modo inválido mantém Sugerir", modoDasPassagens({ automacao: { itens: { passagens: "voar" } } }), "sugerir");
t("configuração Automático é persistida no contrato C-01", JSON.parse(modoAutomatico.texto).automacao.itens.passagens, "automatico");
t("configuração Desligado é persistida no contrato C-01", modoDasPassagens(modoDesligado.chave), "desligado");
t("Pausa mostra a configuração original mas executa Sugerir",
  [modoDasPassagens(modoPausado.chave), modoEfetivoDasPassagens(modoPausado.chave)], ["automatico", "sugerir"]);
t("Automático atravessa pelo mesmo passo da sugestão", aplicar(passoAutomatico, modoAutomatico.texto).chave.tokens.viajante, subiu.chave.tokens.viajante);
t("Pausa superveniente impede travessia automática", aplicar(passoAutomatico, modoPausado.texto).erro, AVISOS_DOS_PISOS.PASSAGEM_MUDOU);
t("confirmação da sugestão durante a Pausa continua válida", aplicar(subir, modoPausado.texto).ok, true);
t("Desligado suprime entrada na passagem", passagemAoEntrar({ ...entrada, modo: modoEfetivoDasPassagens(modoDesligado.chave) }), null);
t("Desligado invalida sugestão antiga", aplicar(subir, modoDesligado.texto).erro, AVISOS_DOS_PISOS.PASSAGEM_MUDOU);
const noPiso = (k, cena, piso) => tokensNoPiso(Object.entries(k.tokens).map(([id, p]) => ({ id, ...p })), cena, piso).map((p) => p.id);
t("antes da passagem a fonte do viajante está no térreo", noPiso(chave, local, terreo), ["viajante", "vigia"]);
t("a passagem grava a nova posição e preserva os dados pessoais", subiu.chave.tokens.viajante,
  { ...normalizarToken(token), ...escada.destino, versao: 5 });
t("a passagem preserva o resto do encontro", [subiu.chave.cenaAtiva, subiu.chave.extra], [castelo, chave.extra]);
t("depois da passagem a visão do térreo perde a fonte do viajante", noPiso(subiu.chave, local, terreo), ["vigia"]);
t("a visão na torre não inclui fonte do térreo ou da outra cena", noPiso(subiu.chave, local, torre), ["viajante", "sentinela"]);
t("pisos com o mesmo id em outra cena ficam isolados", noPiso(subiu.chave, externa, terreo), ["outro"]);
t("só os tokens autorizados fornecidos entram na visão individual", tokensNoPiso([subiu.chave.tokens.viajante], local, torre).length, 1);
t("a câmera pode seguir o token na própria vez", localDaVez(subiu.chave.tokens.viajante, local), escada.destino);
t("a ordem marca outra localização", marcaNaOrdem(subiu.chave.tokens.viajante, local, localDoPiso(local)), "Em Outra Cena");
t("quem controla não recebe a marca", marcaNaOrdem(subiu.chave.tokens.viajante, local, localDoPiso(local), true), null);
t("a trilha registra origem e destino", [subiu.chave.trilha[0].de, subiu.chave.trilha[0].para], [pos(castelo, null, 15, 15), escada.destino]);
t("repetir o opId não atravessa de novo", aplicar(subir, subiu.texto).mudou, false);
const desfez = aplicar(passoDoVtt({ tipo: "DESFAZER_MOVIMENTO", opId: trilha.opId }), subiu.texto);
t("desfazer volta a visão ao piso anterior", noPiso(desfez.chave, local, terreo), ["viajante", "vigia"]);
t("confirmar depois de o token se mover é recusado", aplicar(passoDaPassagem("viajante", sugestao, { lerCena }), subiu.texto).erro,
  AVISOS_DO_VTT.MOVIDO_POR_OUTRA_PESSOA);
const propostaComExtras = { ...sugestao, destino: { ...sugestao.destino, tipo: "TIRAR_TOKEN", id: "vigia" } };
const comExtras = aplicar(passoDaPassagem("viajante", propostaComExtras, { lerCena }));
t("campos estranhos de uma proposta não mudam a ação", noPiso(comExtras.chave, local, torre), ["viajante", "sentinela"]);
t("alterar a passagem depois da sugestão invalida a confirmação", aplicar(passoDaPassagem("viajante", sugestao, {
  lerCena: () => comRegioes([{ ...escada, destino: { ...escada.destino, x: 42 } }]),
})).erro, AVISOS_DOS_PISOS.PASSAGEM_MUDOU);
const peloPortao = aplicar(passoDaPassagem("viajante", passagemCom([portao]), {
  lerCena: (id) => id === castelo ? comRegioes([portao]) : lerCena(id),
}));
t("passagem para outra cena tira o viajante do castelo", noPiso(peloPortao.chave, local, terreo), ["vigia"]);
t("passagem para outra cena não troca a cena ativa", peloPortao.chave.cenaAtiva, castelo);
t("passagem para outra cena mantém o grupo dividido", noPiso(peloPortao.chave, externa, terreo), ["viajante", "outro"]);

const trocar = (campos) => passoDaTrocaDeCena({ deCenaId: castelo, cenaId: jardim, lerCena, ...campos });
const selecionados = aplicar(trocar({ modo: "selecionados", ids: ["vigia", "outro"], chegada: portao.destino }));
t("selecionados chegam à segunda cena e os demais mantêm o lugar",
  [selecionados.chave.cenaAtiva, noPiso(selecionados.chave, externa, terreo), noPiso(selecionados.chave, local, torre)],
  [jardim, ["vigia", "outro"], ["sentinela"]]);
const todos = aplicar(trocar({ modo: "todos", chegada: portao.destino }));
t("todos inclui outros pisos da cena de saída", noPiso(todos.chave, externa, terreo), ["viajante", "vigia", "sentinela", "outro"]);
t("quem já estava na outra cena fica na mesma posição", [todos.chave.tokens.outro.x, todos.chave.tokens.outro.y], [1, 2]);
const bandeja = aplicar(trocar({ modo: "todos" }));
t("sem chegada, os tokens da cena de saída vão à bandeja", Object.keys(bandeja.chave.tokens), ["outro"]);
t("a saída para a bandeja é versionada pela guarda", bandeja.chave.removidos.viajante, { versao: 5, em: 123 });
t("destino incorreto é recusado antes de trocar a cena", aplicar(trocar({ modo: "todos", chegada: escada.destino })).erro,
  AVISOS_DOS_PISOS.DESTINO_INVALIDO);
t("cena ativa alterada por outro comando invalida a troca", aplicar(trocar({ deCenaId: "outra", modo: "todos" })).erro,
  AVISOS_DOS_PISOS.CENA_MUDOU);
t("Só Eu escolhe a câmera sem mudar a chave", [localDoPiso(externa, terreo), JSON.stringify(chave) === texto],
  [{ cenaId: jardim, piso: terreo }, true]);

const key = chaveDoVtt(encontroId);
const dados = new Map([[key, texto]]);
const escritas = [];
const armazem = {
  getItem: (k) => dados.get(k) ?? null,
  setItem: (k, v) => { escritas.push(k); dados.set(k, v); },
};
const gravar = (passo, contexto) => gravarVttDoEncontro(encontroId, passo, { armazem, contexto, agora: () => 123 });
t("sem dev_vtt a passagem não grava", [gravar(subir).erro, escritas.length], [AVISOS_VTT_DO_ENCONTRO.DESLIGADO, 0]);
dados.set("dev_vtt", "1");
const grupoIncompleto = { encontro: { combatentes: [{ id: "viajante" }] } };
const recusada = gravar(trocar({ modo: "todos", chegada: portao.destino }), grupoIncompleto);
t("se parte do grupo não existe, nenhuma posição nem a cena ativa são gravadas",
  [recusada.erro, escritas.length, dados.get(key) === texto], [AVISOS_DO_VTT.COMBATENTE_AUSENTE, 0, true]);
t("a troca da cena e do grupo usa uma única escrita protegida", [gravar(trocar({ modo: "todos" })).ok, escritas], [true, [key]]);
dados.set(key, JSON.stringify({ ...chave, versao: 2 }));
t("a guarda recusa chave de versão futura", [gravar(subir).erro, escritas.length], [AVISOS_VTT_DO_ENCONTRO.VERSAO_NOVA, 1]);

/* Outro Piso (revisão visual, etapa 8): a contagem no seletor e o piso de cada um na Ordem do Mestre. */
const { pisosDosCombatentes = () => null } = await import(`${encontros}vtt/tokens.js`);
const comNome = normalizarCena({ id: castelo, pisos: [{ id: torre, nome: "Torre", ordem: 1 }, { id: terreo, nome: "Térreo", ordem: 0 }] });
const presentes = { combatentes: ["rui", "vigia", "lia", "antigo", "longe", "perdido", "semToken"].map((id) => ({ id, nome: id })) };
const nosPisos = { ...criarChaveVtt(), tokens: Object.fromEntries(Object.entries({
  rui: pos(castelo, torre, 1, 1), vigia: pos(castelo, torre, 2, 2), lia: pos(castelo, terreo, 1, 1), antigo: pos(castelo, null, 3, 3),
  longe: pos(jardim, terreo, 1, 1), perdido: pos(castelo, "apagado", 1, 1), removido: pos(castelo, terreo, 9, 9),
}).map(([id, p]) => [id, normalizarToken(p)])) };
const espalhados = pisosDosCombatentes({ encontro: presentes, chave: nosPisos, cena: comNome });
t("quantos há em cada piso, sem quem está noutra cena, num piso apagado ou fora do Encontro", espalhados?.contagem, { [torre]: 2, [terreo]: 2 });
t("o piso de cada um, e quem está sem token não tem piso", espalhados?.de, {
  rui: { id: torre, nome: "Torre" }, vigia: { id: torre, nome: "Torre" }, lia: { id: terreo, nome: "Térreo" }, antigo: { id: terreo, nome: "Térreo" },
});
t("cena sem pisos não conta ninguém", pisosDosCombatentes({ encontro: presentes, chave: nosPisos, cena: normalizarCena({ id: castelo }) }), { contagem: {}, de: {} });
const { readFileSync } = await import("node:fs");
const fonteDe = (arquivo) => readFileSync(new URL(`../src/${arquivo}`, import.meta.url), "utf8");
const telaDoMestre = fonteDe("systems/afty/encontros/telas/EncontroTela.jsx");
t("na Prévia de Jogador não há piso de ninguém, e escolher o cartão troca o piso e pede a câmera", [
  /pisosDeCadaUm = previaVisao \? null : pisosDosCombatentes/.test(telaDoMestre), /trocarPiso\(dele\.id\);\s+setMostrar\(\{ id \}\)/.test(telaDoMestre),
], [true, true]);
t("a Ordem do jogador não diz o piso de ninguém", ["systems/afty/encontros/telas/FaixaDaLuta.jsx", "nuvem/sala-ui/TelaDoJogador.jsx", "nuvem/sala-ui/MapaDoJogador.jsx"]
  .filter((n) => /pisosDosCombatentes|outroPiso/.test(fonteDe(n))), []);

for (const falha of bad) console.error(falha);
if (!bad.length) console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);
process.exitCode = bad.length ? 1 : 0;
