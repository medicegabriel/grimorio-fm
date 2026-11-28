import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);

const A = new URL("../src/systems/afty/", import.meta.url).href;
const { deriveAfty } = await import(A + "afty-derive.js");
const { createBlankAfty } = await import(A + "afty-schema.js");
const S = await import(A + "ficha/ficha-sessao.js");
const { sessaoEmBranco, registraRolagem } = S;
const M = await import(A + "encontros/modelo.js");
const O = await import(A + "encontros/operacoes.js");
const { motorAfty } = await import(A + "encontros/motores/afty.js");
const { mundoDe } = await import(A + "encontros/redutor.js");
const { reaplicarSobre, resultadoDoUsoEmAliado } = await import(A + "encontros/usar-encontro.js");
const U = await import(A + "ficha/ficha-conteudo-uso.js");
const { aplicarEfeitoEmAliado, aplicarEfeitosEmAliado } = await import(A + "ficha/efeito-em-aliado.js");
const { rerrolaTesteDeClasse } = await import(A + "ficha/ficha-conteudo-testes.js");
const { usaMobilidadeAvancada } = await import(A + "ficha/ficha-conteudo-manobras.js");
const { rolarTeste } = await import(A + "ficha/ficha-rolagem.js");
const { opcoesDeriveDaSessao } = await import(A + "ficha/ficha-opcoes-derive.js");
const { envolvidosDe, versaoPublica } = await import("../src/nuvem/sala-projecao.js");
const { readFileSync } = await import("node:fs");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esperado)}`);
};

const ficha = { ...createBlankAfty(), id: "ficha", name: "Cura", rulesVersion: "afty" };
const derived = deriveAfty(ficha);
const origem = M.criarCriatura(ficha, { id: "origem", derived });
const alvo = M.criarPersonagem({ ...ficha, id: "aliado", name: "Aliado" }, { id: "alvo", derived });
const anterior = { id: "anterior", ts: 10, tipo: "dano", rotulo: "Cura", total: 4 };
const recente = { id: "recente", ts: 20, tipo: "info", rotulo: "Cura Aplicada" };
const marcada = { ...anterior, consequenciasAplicadas: true };
const inicial = registraRolagem(sessaoEmBranco(derived), anterior);
const mundo = mundoDe({ combatentes: [{ ...origem, sessao: inicial }, alvo] }, { aliado: inicial });
const autor = { papel: "mestre" };
const ctx = { derivados: { origem: derived, alvo: derived } };
const sessao = (m, id) => M.estadoDoCombatente(M.combatenteDe(m.encontro, id), m.sessoes);

const comMarca = (s) => ({ ...s, log: [marcada] });
const comMarcaENova = (s) => registraRolagem(comMarca(s), recente);
const grupo = O.operarComGrupo(mundo, { origem: "origem", alvos: ["alvo"], autor,
  fn: (s) => ({ aplicado: true, sessao: comMarca(s), sessoesAlvo: { alvo: registraRolagem(inicial, recente) } }),
}, ctx);
t("grupo mantém a edição na origem quando a mudança é só no log", sessao(grupo.mundo, "origem").log, [marcada]);
t("grupo aplica ao alvo que só recebeu uma linha", sessao(grupo.mundo, "alvo").log, [recente, anterior]);

const dupla = O.operarComAlvo(mundo, { origem: "origem", alvo: "alvo", autor,
  fn: (s, _d, sa) => ({ aplicado: true, sessao: { ...comMarcaENova(s), hpAtual: s.hpAtual - 1 }, sessaoAlvo: comMarca(sa) }),
}, ctx);
t("dupla preserva edição e linha nova junto de outra mudança", sessao(dupla.mundo, "origem").log, [recente, marcada]);
t("dupla aplica ao alvo que só editou uma linha", sessao(dupla.mundo, "alvo").log, [marcada]);

const proprio = O.operar(mundo, { tipo: "sessao", alvo: "origem", autor, passo: comMarcaENova }, ctx);
t("sessão individual preserva edição e linha nova", sessao(proprio.mundo, "origem").log, [recente, marcada]);
const concorrente = { id: "concorrente", ts: 30, tipo: "info", rotulo: "Outra Linha" };
t("gravação em sessão ligada preserva a edição e a linha de outra aba",
  reaplicarSobre(registraRolagem(inicial, concorrente), inicial, comMarcaENova(inicial)).log, [recente, concorrente, marcada]);

const opAlvo = dupla.operacoes.find((op) => op.alvo === "alvo");
t("operação do alvo carimba a origem", opAlvo.entrada.aplicadorId, "origem");
const linhaSala = { especie: "operacao", dados: opAlvo };
const naSala = (id) => ({ origem, alvo })[id];
t("origem Oculta participa da operação", envolvidosDe(linhaSala.especie, linhaSala.dados), ["alvo", "origem"]);
t("origem Oculta suprime a linha pública", versaoPublica(linhaSala, { combatente: naSala }), null);
t("controle: a mesma operação é pública com origem Aberta", !!versaoPublica(linhaSala, {
  combatente: (id) => id === origem.id ? { ...origem, visao: "aberta" } : naSala(id),
}), true);
const sql = readFileSync(new URL("../supabase/salas.sql", import.meta.url), "utf8");
const politica = sql.match(/create policy "quem ve todos le a operacao"[\s\S]*?;/)?.[0] ?? "";
t("linha completa de operação exige leitura de todos os envolvidos", politica.includes("pode_ler_todos(sala_id, envolvidos)")
  && !/especie\s*(=\s*'operacao'|in\s*\([^)]*'operacao')/.test(politica)
  && sql.includes("bool_and(sala_interno.pode_ler_ficha(p_sala, c))"), true);
const donoDoAlvoLe = (id) => id === alvo.id || naSala(id)?.visao === "aberta";
t("dono do alvo não pode ler a linha completa", envolvidosDe(linhaSala.especie, linhaSala.dados).every(donoDoAlvoLe), false);

const desfaz = O.desfazer(dupla.mundo, { alvo: "alvo", operacaoId: opAlvo.id }, autor, ctx);
t("Desfazer pelo alvo reverte as duas operações", [desfaz.ok, desfaz.operacoes?.length, sessao(desfaz.mundo, "origem").hpAtual,
  sessao(desfaz.mundo, "origem").log, sessao(desfaz.mundo, "alvo").log], [true, 2, inicial.hpAtual, [recente, anterior], [anterior]]);
t("Desfazer mantém a origem Oculta na projeção da Sala", desfaz.operacoes.map((op) => op.entrada.aplicadorId), ["origem", "origem"]);
const conflito = O.operar(dupla.mundo, { tipo: "sessao", alvo: "origem", autor, passo: (s) => ({ ...s, log: [recente, { ...marcada, total: 40 }] }) }, ctx);
const desfazConflito = O.desfazer(conflito.mundo, { alvo: alvo.id, operacaoId: opAlvo.id }, autor, ctx);
t("Desfazer com conflito em uma metade preserva as duas", [desfazConflito.erro, desfazConflito.mundo === conflito.mundo], ["Não Fecha", true]);

const janelaReacao = { id: "reacao" };
t("desembrulha sucesso e preserva o custo exibido", resultadoDoUsoEmAliado({ ok: true, resultado: { aplicado: true, custo: 3 } }),
  { aplicado: true, custo: 3, erro: null, janelaReacao: null });
t("desembrulha a janela de reação", resultadoDoUsoEmAliado({ ok: false, resultado: { aplicado: false, janelaReacao } }),
  { aplicado: false, erro: null, janelaReacao });
t("recusa por conflito prevalece sobre aplicado na simulação", resultadoDoUsoEmAliado({ ok: false, resultado: { aplicado: true, janelaReacao } }),
  { aplicado: false, erro: "Não Fecha", janelaReacao: null });
t("desembrulha erro da operação", resultadoDoUsoEmAliado({ ok: false, erro: "Sem Permissão" }).erro, "Sem Permissão");

const fComLado = (c, lado) => ({ ...c, flags: { ...c.flags, lado } });
const fonteAliada = fComLado(origem, "aliado");
const copia = (id, lado = "aliado") => fComLado({ ...origem, id }, lado);
const outroTime = copia("inimigo", "inimigo");
const misto = mundoDe({ combatentes: [fonteAliada, alvo, copia("bom"), copia("erro"), copia("sem-derived"),
  { ...alvo, id: "sem-sessao", fichaRef: { ...alvo.fichaRef, id: "ausente" } }, { ...copia("252"), motor: "252" }, outroTime, copia("outro-inimigo", "inimigo")],
}, mundo.sessoes);
const calculos = { derivados: { ...ctx.derivados, bom: derived, erro: derived, "sem-sessao": derived, "252": derived,
  inimigo: derived, "outro-inimigo": derived }, erros: { erro: "Ficha Inválida" } };
t("lista alia Jogador e Aliado, exclui origem, erros, 2.5.2, sem sessão e sem derivado",
  O.aliadosDisponiveis(misto, fonteAliada, calculos).map(({ c }) => c.id), ["alvo", "bom"]);
t("criaturas inimigas são aliadas entre si", O.aliadosDisponiveis(misto, outroTime, calculos).map(({ c }) => c.id), ["outro-inimigo"]);
t("seletor obsoleto não aplica em inimigo", O.operarComAlvo(misto, { origem: "origem", alvo: "inimigo", soAliados: true, autor }, calculos).erro,
  "Alvo Indisponível");
t("grupo obsoleto recusa todos ao encontrar um alvo com erro", O.operarComGrupo(misto, { origem: "origem", alvos: ["bom", "erro"], soAliados: true, autor }, calculos).erro,
  "Destinatários Indisponíveis");

const cssEncontro = readFileSync(new URL(A + "encontros/encontro-g2.css"), "utf8");
const cssFicha = readFileSync(new URL(A + "ficha/ficha.css"), "utf8");
const camadaConsulta = cssEncontro.match(/\.ec-g2 \.e-ficha-g2\[data-afty-embutida\] \.afty-ficha-corpo:has\(\.e-consulta\)\s*\{\s*z-index:\s*(\d+)/)?.[1];
const camadaCabecalho = cssFicha.match(/\.afty-cabecalho\s*\{[^}]*z-index:\s*(\d+)/)?.[1];
t("consulta da ficha embutida fica acima do cabeçalho que recebe cliques", Number(camadaConsulta) > Number(camadaCabecalho), true);

const json = (dado) => JSON.parse(JSON.stringify(dado));
const condicao = { id: "tirar", nome: "Abalado" };
const ferida = S.defineCondicoes({ ...inicial, hpAtual: 1 }, [condicao, { ...condicao, id: "manter" }]);
const buff = { tipo: "buff", instancia: { id: "apoio", origemNome: "Apoio", aplicadoPor: "Suporte", rodadas: 2,
  beneficios: [{ canal: "defesa", valor: 2 }, { canal: "bonusTR", alvo: "fortitude", valor: 1 }] } };
const efeitos = [buff, { tipo: "pvTemporario", fonte: "Apoio", valor: 8 }, { tipo: "peTemporario", fonte: "Apoio", valor: 3 },
  { tipo: "cura", valor: 4 }, { tipo: "condicao", removerId: "tirar" }, { tipo: "registro", linha: recente }];
const ctxBuff = { aplicadorId: "origem", turnoEmCurso: { id: "origem" } };
const afetada = aplicarEfeitosEmAliado(ferida, derived, json(efeitos), ctxBuff);
t("buff serializado mantém linhas, duração, fonte e aplicador", afetada.buffs[0], {
  tipoFonte: "outro", somaPresumida: true, terminaNoDescanso: true, ...buff.instancia, rec: true, aplicadorId: "origem", aguardaFimDoTurno: true,
});
t("buff serializado entra no derivado", motorAfty.derivar(ficha, { ...afetada, condicoes: ferida.condicoes }).defesa
  - motorAfty.derivar(ficha, ferida).defesa, 2);
t("PV temporário serializado usa a fonte", afetada.pvTempFontes, { Apoio: 8 });
t("PE temporário serializado usa a fonte", afetada.peTempFontes, { Apoio: 3 });
t("aplicar saldo menor da mesma fonte preserva as reservas", aplicarEfeitosEmAliado(afetada, derived, json(efeitos.slice(1, 3).map((e) => ({ ...e, valor: 1 })))) === afetada, true);
t("cura serializada aplica ao PV atual", afetada.hpAtual, Math.min(derived.hp, 5));
t("cura reversa serializada conserva a restrição do destinatário", aplicarEfeitoEmAliado(ferida,
  { ...derived, origemEstruturalId: "maldicao" }, json({ tipo: "cura", valor: 4, reversa: true })) === ferida, true);
t("remoção de condição serializada usa a instância, não o nome", afetada.condicoes.map((c) => c.id), ["manter"]);
t("registro serializado vai para o log", afetada.log, [recente, anterior]);
t("efeito não altera a sessão de entrada", [ferida.hpAtual, ferida.log, ferida.buffs, ferida.condicoes.length], [1, [anterior], [], 2]);

const suporte = {
  ...ficha, id: "suporte", rulesVersion: "player", attrMethod: "fixos",
  core: { ...ficha.core, nd: 20, origem: { id: "inato", bonusAtributos: { sabedoria: 2, destreza: 1 } } },
  attributes: { forca: 14, destreza: 12, constituicao: 13, inteligencia: 10, sabedoria: 15, presenca: 8 },
  attrNivel: { ...ficha.attrNivel, sabedoria: 3 },
  especializacoes: [{ id: "suporte", nivel: 20 }], pericias: { medicina: "treinado", feiticaria: "treinado" },
  aptidoes: { cl: 3, er: 4, au: 0, dom: 0, bar: 0 },
  aptidoesAmaldicoadas: ["energia_reversa", "liberacao_de_energia_reversa", "cura_em_grupo"],
  habilidades: ["sup_suporte_em_combate", "sup_intervencao", "sup_incitar_vigor", "sup_sintonizacao_vital",
    "sup_conceder_outra_chance", "sup_mobilidade_avancada", "sup_medicina_infalivel"],
};
const dS = deriveAfty(suporte);
const inicia = () => ({ ...S.iniciaTurnoFicha(S.iniciaCombate(S.sessaoEmBranco(dS), dS), dS), rodada: 1 });
const sS = inicia(), sA = { ...inicia(), hpAtual: 1 };
const personagens = ["suporte", "primeiro", "segundo"].map((id) => M.criarPersonagem({ ...suporte, id }, { id, derived: dS }));
const luta = (primeiro = sA) => mundoDe({ combatentes: personagens, ativoId: "suporte", rodada: 1, status: "ativo" },
  { suporte: sS, primeiro, segundo: sA });
const contexto = (outro = dS) => ({ derivados: { suporte: dS, primeiro: outro, segundo: dS } });
const pedido = (opId) => ({ opId, registraAcao: true });
const usar = (m, fn, alvo = "primeiro", ctxUso = contexto()) => O.operarComAlvo(m, { origem: "suporte", alvo, autor, fn, soAliados: true }, ctxUso);
const curaInicial = (opId, extra = {}) => (s, d, sa, da, mesa) => U.conteudoComAlvo(s, d, sa, da, {
  id: "cura_suporte_em_combate", operacao: "cura", aliado: true, alvoId: "primeiro", turnoEmCurso: mesa.turnoEmCurso, rng: () => 0.5, ...extra,
}, pedido(opId));
const curou = usar(luta(), curaInicial("cura-direta"));
t("Cura com alvo aplica e cobra pela operação do Encontro", [curou.ok, sessao(curou.mundo, "primeiro").hpAtual > 1,
  sessao(curou.mundo, "suporte").uso.acoes.gastas.bonus], [true, true, 1]);
t("Cura com alvo pode reaplicar a metade serializada", aplicarEfeitosEmAliado(sA, dS, json(curou.resultado?.efeitosAlvo ?? [])), curou.resultado?.sessaoAlvo);
const originalCura = curou.resultado?.rolagem;
const sintonizou = usar(curou.mundo, (s, d, sa, da, mesa) => U.usaSintonizacaoVital(s, d,
  { curaId: originalCura?.id, alvoId: "segundo", emAlcance: true, descontarPE: true, turnoEmCurso: mesa.turnoEmCurso }, pedido("sintonia"),
  { sessao: sa, derived: da }), "segundo");
t("Sintonização Vital cura o segundo aliado e edita a linha original", [sintonizou.ok,
  sessao(sintonizou.mundo, "segundo").hpAtual > 1,
  sessao(sintonizou.mundo, "suporte").log.find((r) => r.id === originalCura?.id)?.sintonizacaoVital?.alvoId], [true, true, "segundo"]);

const aguardou = usar(luta(), curaInicial("medicina-pendente", { aguardarMedicina: true }));
t("Cura com Medicina deixa o alvo intacto até concluir", [aguardou.ok, sessao(aguardou.mundo, "primeiro").hpAtual], [true, 1]);
const aplicouMedicina = usar(aguardou.mundo, (s, d, sa, da, mesa) => U.conteudoComAlvo(s, d, sa, da, { operacao: "concluiCuraMedicina",
  curaId: aguardou.resultado?.rolagem?.id, alvoId: "primeiro", turnoEmCurso: mesa.turnoEmCurso, indices: [0] }, pedido("medicina-aplicada")));
t("Medicina Infalível no aliado entrega cura e registro serializáveis", [aplicouMedicina.ok,
  aplicouMedicina.resultado?.efeitosAlvo?.map((e) => e.tipo)], [true, ["cura", "registro"]]);

const usarGrupo = (m, fn) => O.operarComGrupo(m, { origem: "suporte", alvos: ["suporte", "primeiro"], soAliados: true, autor, fn }, contexto());
const rolou = usarGrupo(luta(), (s, d, alvos, mesa) => U.rolaCuraEmGrupo(s, d, alvos, { voceId: "suporte", alvoIds: alvos.map((a) => a.id),
  turnoEmCurso: mesa.turnoEmCurso, blocos: 1, todosEmAlcance: true, rng: () => 0.5 }, pedido("grupo-rola")));
const rolagemGrupo = rolou.resultado?.rolagem;
const distribuiu = usarGrupo(rolou.mundo, (s, _d, alvos, mesa) => U.aplicaCuraEmGrupo(s, alvos, {
  curaId: rolagemGrupo?.id, voceId: "suporte", turnoEmCurso: mesa.turnoEmCurso, parcelas: { suporte: 0, primeiro: rolagemGrupo?.total },
}, pedido("grupo-cura")));
t("Cura em Grupo inclui a origem, guarda o recibo e cura o aliado", [rolou.ok, distribuiu.ok,
  sessao(distribuiu.mundo, "primeiro").hpAtual > 1,
  sessao(distribuiu.mundo, "suporte").log.find((r) => r.id === rolagemGrupo?.id)?.consequenciasAplicadas,
  Object.keys(distribuiu.resultado?.efeitosAlvo ?? {})], [true, true, true, true, ["primeiro"]]);
t("Cura em Grupo não devolve erro na rolagem nem na distribuição", [rolou.erro ?? rolou.resultado?.erro ?? null,
  distribuiu.erro ?? distribuiu.resultado?.erro ?? null], [null, null]);

const desfazerCura = (m, op) => O.desfazer(m, { alvo: op.alvo, operacaoId: op.id }, autor, contexto());
const custoGrupo = rolou.operacoes[0];
const parcelaGrupo = distribuiu.operacoes.find((op) => op.alvo === "primeiro");
const persistido = json(distribuiu.mundo);
for (const linha of [parcelaGrupo, custoGrupo]) {
  const volta = desfazerCura(persistido, linha);
  const s = sessao(volta.mundo, "suporte");
  t(`Desfazer Cura em Grupo pelo histórico de ${linha.alvo} reverte a parcela, a ação e o PE`,
    [volta.ok, volta.operacoes?.length, sessao(volta.mundo, "primeiro").hpAtual, s.peAtual, s.uso],
    [true, 3, sA.hpAtual, sS.peAtual, sS.uso]);
  t(`Desfazer pela linha de ${linha.alvo} preserva a rolagem e encerra a pendência`,
    [s.log.find((r) => r.id === rolagemGrupo.id)?.id, U.curasEmGrupoPendentes(s, O.turnoEmCursoDe(volta.mundo)),
      s.historico.find((op) => op.id === custoGrupo.id)?.desfeita != null], [rolagemGrupo.id, [], true]);
}
const custoConflitante = O.operar(distribuiu.mundo, { tipo: "sessao", alvo: "suporte", autor,
  passo: (s) => ({ ...s, peAtual: dS.pe }) }, contexto());
const desfeitaComConflito = desfazerCura(custoConflitante.mundo, parcelaGrupo);
t("conflito no estorno da Cura em Grupo também preserva a distribuição", [desfeitaComConflito.ok,
  desfeitaComConflito.mundo === custoConflitante.mundo], [false, true]);

const comCondicao = S.defineCondicoes(sA, [condicao]);
const dCondicao = deriveAfty(suporte, opcoesDeriveDaSessao(comCondicao));
const interveio = usar(luta(comCondicao), (s, d, sa, da) => U.usaIntervencaoConteudo(s, d, sa, da,
  { condicaoId: "tirar", aliadoEmToque: true, descontarPE: true, alvoId: "primeiro" }, pedido("intervencao")), "primeiro", contexto(dCondicao));
t("Intervenção remove a condição da sessão do aliado", [interveio.ok, sessao(interveio.mundo, "primeiro").condicoes], [true, []]);

const vigor = usar(luta(), (s, d, sa, da) => U.usaIncitarVigor(s, d, { classeId: "suporte", quantidade: 1, emToque: true, descontarPE: true,
  alvoId: "primeiro", rng: () => 0.99 }, pedido("incitar"), { sessao: sa, derived: da }));
t("Incitar Vigor gasta dado real do aliado no caminho direto", [vigor.ok, vigor.resultado?.soDireto,
  sessao(vigor.mundo, "primeiro").dadosVida.gastos.suporte, sessao(vigor.mundo, "primeiro").hpAtual > 1], [true, true, 1, true]);

const teste = rolarTeste({ rotulo: "Fortitude", bonus: 3, cd: 99 }, () => 0);
const outraChance = usar(luta(registraRolagem(sA, teste)), (s, d, sa, da) => rerrolaTesteDeClasse(s, d, { id: teste.id, antesConsequencias: true,
  aliadoVisivelAte6m: true, descontarPE: true, rng: () => 0.99 }, pedido("outra-chance"), { sessao: sa, derived: da }));
const repetida = sessao(outraChance.mundo, "primeiro").log[0];
t("Conceder Outra Chance troca a entrada existente do aliado", [outraChance.ok, outraChance.resultado?.soDireto, repetida.id,
  repetida.total > teste.total], [true, true, teste.id, true]);

const queda = { id: "queda", ts: 20, tipo: "info", rotulo: "Ataque Confirmado", abateu: true, ataque: { alvo: { id: "primeiro" } },
  estadoVitalAlvo: "morrendo", rodada: 1, eventosAlvo: [{ abateu: true }] };
const caido = registraRolagem({ ...sA, hpAtual: 0, vital: { ...sA.vital, estado: "morrendo" } }, queda);
const mobilidade = usar(luta(caido), (s, d, sa, da) => usaMobilidadeAvancada(s, d, sa, da,
  { quedaId: queda.id, alvoId: "primeiro", aliadoEmDirecao: true }, pedido("mobilidade")));
t("Mobilidade Avançada registra a reação na origem, mantendo a sessão do aliado", [mobilidade.ok, mobilidade.resultado?.soDireto,
  mobilidade.operacoes?.length, sessao(mobilidade.mundo, "primeiro") === caido], [true, true, 1, true]);
t("Mobilidade Avançada não devolve erro no caminho direto", mobilidade.erro ?? mobilidade.resultado?.erro ?? null, null);

console.log(bad.length ? bad.join("\n") : `TODOS OS ${ok} ASSERTS PASSARAM`);
process.exitCode = bad.length ? 1 : 0;
