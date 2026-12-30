/* Os cortes da Sala online (Encontro Unificado, etapa 7a, 2026-11-17).

   Esconder é papel do BANCO (supabase/salas.sql). O src/nuvem/sala-projecao.js
   é o espelho em JavaScript, e a regra mora nos dois lugares. Este assert prende
   os dois juntos de três jeitos:
   1. os casos de asserts/sala-projecao-casos.json (os mesmos que provam o SQL)
      contra o JavaScript;
   2. as constantes do JavaScript (faixas, tipos, eventos, limites, a visão de
      encontros/modelo.js) contra o texto do SQL;
   3. a forma do SQL: idempotente, RLS em toda tabela, search_path fixo em toda
      função, nenhum grant de escrita, senha_hash fora do grant, a tabela salas
      fora da publicação, nada de replica identity full, nada em fichas e chaves. */

import { readFileSync } from "node:fs";

const P = await import(new URL("../src/nuvem/sala-projecao.js", import.meta.url).href);
const ler = (caminho) => readFileSync(new URL(caminho, import.meta.url), "utf8");
const casos = JSON.parse(ler("./sala-projecao-casos.json"));
const sqlBruto = ler("../supabase/salas.sql");
const jsTexto = ler("../src/nuvem/sala-projecao.js");
const modeloTexto = ler("../src/systems/afty/encontros/modelo.js");

let ok = 0;
const bad = [];
const ordenar = (v) => (Array.isArray(v) ? v.map(ordenar)
  : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordenar(v[k])])) : v);
const t = (nome, real, esp) => {
  if (JSON.stringify(ordenar(real)) === JSON.stringify(ordenar(esp))) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};

/* ---------------------------------------------------------------- 1. os casos */

for (const [pv, max, esp] of casos.faixas) t(`faixa ${pv}/${max}`, P.faixaDeVida(pv, max), esp);

for (const c of casos.saneados) t(`saneado: ${c.nome}`, P.resumoSaneado(c.entrada), c.esperado);

for (const c of casos.resumos) {
  const completo = c.completo == null ? null : P.resumoSaneado(c.completo);
  t(`resumo: ${c.nome}`, P.resumoPorVisao(completo, { tipo: c.tipo, visao: c.visao }), c.inteiro ? completo : c.esperado);
}

for (const c of casos.envolvidos) t(`envolvidos: ${JSON.stringify(c.dados)}`, P.envolvidosDe(c.especie, c.dados), c.esperado);

const porId = new Map(casos.combatentes.map((c) => [c.id, { ...c, completo: c.completo == null ? null : P.resumoSaneado(c.completo) }]));
const contexto = {
  combatente: (id) => porId.get(id) ?? null,
  publicaDe: (id) => casos.publicasConhecidas[id] ?? null,
};
const comAutor = (v) => JSON.parse(JSON.stringify(v).replaceAll('"$autor"', JSON.stringify(casos.autor)));
for (const c of casos.publicas) {
  const registro = comAutor(c.registro);
  t(`publica: ${c.nome}`, P.versaoPublica(registro, contexto), comAutor(c.esperado));
}

const naSala = casos.combatentes.map((c) => ({ combatente: c.id, tipo: c.tipo, visao: c.visao }));
for (const c of casos.ordens) t(`ordem: ${c.nome}`, P.ordemVistaPeloJogador(c.ordem, c.vez, naSala), c.esperado);

/* ---------------------------------------------------------------- casos só do JavaScript */

{
  const pedido = comAutor(casos.publicas.find((c) => c.registro.especie === "pedido").registro);
  const op = { ...pedido, especie: "operacao" };
  t("a resposta leva o id público do pedido", P.versaoPublica(op, { ...contexto, responde: "u-1" }).responde, "u-1");
  t("sem resposta, sem o campo", "responde" in P.versaoPublica(op, contexto), false);
  const longo = "a".repeat(1005);
  t("chat corta em 1000", P.versaoPublica({ especie: "chat", dados: { texto: longo } }, contexto).texto.length, 1000);
  t("chat que não é texto vira vazio", P.versaoPublica({ especie: "chat", dados: { texto: 5 } }, contexto).texto, "");
  t("sem contexto, alvo ausente conta como Oculto",
    P.versaoPublica({ especie: "operacao", dados: { alvo: "x", tipo: "dano", delta: [] } }), null);
  t("inteiro -0 vira 0", Object.is(P.inteiroDoJson(-0.4), 0), true);
  t("inteiro de NaN", P.inteiroDoJson(Number.NaN), 0);
  t("nomes de um objeto solto", P.nomesDoJson({ nome: "Cego" }, 40, 80), ["Cego"]);
  t("rótulo de cada faixa", Object.keys(P.FAIXA_ROTULO), Object.values(P.FAIXA));
  t("fração de cada faixa", Object.keys(P.FAIXA_FRACAO), Object.values(P.FAIXA));
  t("rótulos sem ponto e vírgula", Object.values(P.FAIXA_ROTULO).some((r) => r.includes(";")), false);
  t("marcador sem visão não é visível", P.ordemVistaPeloJogador(["m"], "m", [{ combatente: "m", tipo: "marcador" }]), []);
}

/* ---------------------------------------------------------------- casos do modelo 2 (T-30) */

{
  const cheio = P.resumoSaneado({ pv: 7, pvMax: 10, pe: 3, peMax: 5 });
  t("marcador Aberta: a Vida inteira", P.resumoPorVisaoVtt(cheio, { tipo: "marcador", visao: "aberta" }), cheio);
  t("marcador Barra: só a faixa", P.resumoPorVisaoVtt(cheio, { tipo: "marcador", visao: "barra" }), { faixa: "acima_da_metade" });
  t("marcador Só Nome: nada", P.resumoPorVisaoVtt(cheio, { tipo: "marcador", visao: "nome" }), {});
  t("marcador Oculta: nada", P.resumoPorVisaoVtt(cheio, { tipo: "marcador", visao: "oculta" }), {});
  t("marcador sem Vida: nada", P.resumoPorVisaoVtt(null, { tipo: "marcador", visao: "aberta" }), {});
  t("o modelo 1 segue sem Vida de marcador", P.resumoPorVisao(cheio, { tipo: "marcador", visao: "aberta" }), {});
  for (const tipo of ["personagem", "criatura"]) {
    for (const visao of Object.values(P.VISAO)) {
      t(`${tipo} ${visao} igual ao do modelo 1`, P.resumoPorVisaoVtt(cheio, { tipo, visao }), P.resumoPorVisao(cheio, { tipo, visao }));
    }
  }
  t("escopo: moverEAgir cobre mover", P.escopoCobre("moverEAgir", "mover"), true);
  t("escopo: moverEAgir cobre agir", P.escopoCobre("moverEAgir", "agir"), true);
  t("escopo: mover cobre mover", P.escopoCobre("mover", "mover"), true);
  t("escopo: mover não cobre agir", P.escopoCobre("mover", "agir"), false);
  t("escopo: nulo não cobre", P.escopoCobre(null, "mover"), false);
  const oculta = { tipo: "criatura", visao: "oculta" };
  t("Mestre vê Oculta", P.visivelNoModelo2(oculta, { papel: "mestre" }), true);
  t("jogador não vê Oculta", P.visivelNoModelo2(oculta, { papel: "jogador" }), false);
  t("delegado vê a Oculta delegada (D-12)", P.visivelNoModelo2(oculta, { papel: "jogador", delegado: true }), true);
  t("espectador não herda delegação antiga", P.visivelNoModelo2(oculta, { papel: "espectador", delegado: true }), false);
  t("espectador não vê Oculta", P.visivelNoModelo2(oculta, { papel: "espectador" }), false);
  t("jogador vê Só Nome", P.visivelNoModelo2({ tipo: "criatura", visao: "nome" }, { papel: "espectador" }), true);
  t("jogador vê personagem", P.visivelNoModelo2({ tipo: "personagem" }, { papel: "jogador" }), true);
  t("ausente não é visível nem ao Mestre", P.visivelNoModelo2(null, { papel: "mestre" }), false);
  t("visão do documento: personagem sem visão própria", P.visaoDoDocumento({ tipo: "personagem", visao: "aberta" }), null);
  t("visão do documento: escrita vale", P.visaoDoDocumento({ tipo: "criatura", visao: "barra" }), "barra");
  t("visão do documento: criatura nasce Oculta", P.visaoDoDocumento({ tipo: "criatura", flags: { lado: "aliado" } }), "oculta");
  t("visão do documento: marcador aliado em Só Nome", P.visaoDoDocumento({ tipo: "marcador", flags: { lado: "aliado" } }), "nome");
  t("visão do documento: marcador jogador em Só Nome", P.visaoDoDocumento({ tipo: "marcador", flags: { lado: "jogador" } }), "nome");
  t("visão do documento: marcador inimigo Oculto", P.visaoDoDocumento({ tipo: "marcador", flags: { lado: "inimigo" } }), "oculta");
  t("visão do documento: marcador sem lado Oculto", P.visaoDoDocumento({ tipo: "marcador" }), "oculta");
  t("visão inválida cai no padrão", P.visaoDoDocumento({ tipo: "marcador", visao: "tudo", flags: { lado: "aliado" } }), "nome");
  t("vida do marcador: cheia sem pv", P.vidaDoMarcador({ pvMax: 10 }), { pv: 10, pvMax: 10 });
  t("vida do marcador: pv nulo é cheio", P.vidaDoMarcador({ pvMax: 10, pv: null }), { pv: 10, pvMax: 10 });
  t("vida do marcador: pv preso ao máximo", P.vidaDoMarcador({ pvMax: 10, pv: 99 }), { pv: 10, pvMax: 10 });
  t("vida do marcador: pv negativo vira 0", P.vidaDoMarcador({ pvMax: 10, pv: -3 }), { pv: 0, pvMax: 10 });
  t("vida do marcador: pv texto vira 0", P.vidaDoMarcador({ pvMax: 10, pv: "7" }), { pv: 0, pvMax: 10 });
  t("vida do marcador: pvMax 0 sem Vida", P.vidaDoMarcador({ pvMax: 0, pv: 0 }), null);
  t("vida do marcador: pvMax texto sem Vida", P.vidaDoMarcador({ pvMax: "10" }), null);
  t("vida do marcador: sem objeto", P.vidaDoMarcador(null), null);
  t("nome do documento: cortado em 120", P.combatenteDoDocumento({ id: "a", tipo: "criatura", nome: "x".repeat(130) }).nome.length, 120);
  t("nome do documento: só espaços vira Combatente", P.combatenteDoDocumento({ id: "a", tipo: "criatura", nome: "   " }).nome, "Combatente");
  t("nome do documento: tira o espaço das pontas", P.combatenteDoDocumento({ id: "a", tipo: "criatura", nome: "  Orc " }).nome, "Orc");
  t("lado do documento: personagem é jogador", P.combatenteDoDocumento({ id: "a", tipo: "personagem" }).lado, "jogador");
  t("lado do documento: criatura é inimigo", P.combatenteDoDocumento({ id: "a", tipo: "criatura" }).lado, "inimigo");
  t("lado do documento: o escrito vale", P.combatenteDoDocumento({ id: "a", tipo: "criatura", flags: { lado: "aliado" } }).lado, "aliado");
  t("lado do documento: lado inválido cai no padrão", P.combatenteDoDocumento({ id: "a", tipo: "personagem", flags: { lado: "x" } }).lado, "jogador");
  t("iniciativa do documento", [P.combatenteDoDocumento({ id: "a", iniciativa: { total: 12.9, mod: "2" } })].map((c) => [c.total, c.modif])[0], [12, 0]);
  t("ordem: total, depois modificador, depois id", P.ordemDoDocumento([
    { id: "b", iniciativa: { total: 10, mod: 1 } }, { id: "a", iniciativa: { total: 10, mod: 1 } },
    { id: "c", iniciativa: { total: 10, mod: 3 } }, { id: "d", iniciativa: { total: 15, mod: 0 } },
  ]), ["d", "c", "a", "b"]);
  t("ordem: maiúscula antes de minúscula (collate C)", P.ordemDoDocumento([{ id: "a" }, { id: "B" }, { id: "_" }, { id: "Z" }]), ["B", "Z", "_", "a"]);
  t("ordem: ponto de código, não unidade de 16 bits", P.ordemDoDocumento([{ id: "\u{1F600}" }, { id: "\uFF21" }]), ["\uFF21", "\u{1F600}"]);
  t("ordem: prefixo vem antes", P.ordemDoDocumento([{ id: "ab" }, { id: "a" }]), ["a", "ab"]);
  t("ordem: sem id fica de fora", P.ordemDoDocumento([{ tipo: "criatura" }, { id: "x" }]), ["x"]);
  t("ordem: sem lista, vazia", P.ordemDoDocumento(null), []);
}

/* ---------------------------------------------------------------- 2. as constantes dos dois lados */

// O SQL sem comentários: nenhuma string dele contém "--".
const sql = sqlBruto.replace(/--[^\n]*/g, "");
const lista = (texto) => [...texto.matchAll(/'([^']*)'/g)].map((m) => m[1]);
// Todos os blocos que casam (o modelo 2 repete a lista de RPCs e a de tabelas publicadas), na ordem em que aparecem.
const trechos = (reSemG, nome) => {
  const todos = [...sql.matchAll(new RegExp(reSemG.source, "g"))].map((m) => m[1]);
  if (!todos.length) bad.push(`trecho do SQL ausente: ${nome}`);
  return todos;
};
const unicos = (v) => [...new Set(v)];
const trecho = (re, nome) => {
  const m = sql.match(re);
  if (!m) bad.push(`trecho do SQL ausente: ${nome}`);
  return m?.[1] ?? "";
};

const visaoDoModelo = modeloTexto.match(/export const VISAO = \{([^}]*)\}/)?.[1] ?? "";
t("VISAO igual à de encontros/modelo.js", [...visaoDoModelo.matchAll(/"([a-z]+)"/g)].map((m) => m[1]), Object.values(P.VISAO));
t("visões do check de sala_resumos", lista(trecho(/visao in \(([^)]*)\)\)\)/, "check da visão")), Object.values(P.VISAO));
const papelDoModelo = modeloTexto.match(/export const PAPEL = \{([^}]*)\}/)?.[1] ?? "";
t("papéis de membro saem de PAPEL do modelo", lista(trecho(/sala_membros_papel check \(papel in \(([^)]*)\)/, "papéis")),
  [...papelDoModelo.matchAll(/"([a-z]+)"/g)].map((m) => m[1]).filter((p) => p !== "sistema"));

const faixaSql = trecho(/function sala_interno\.faixa_de_vida[\s\S]*?\$\$([\s\S]*?)\$\$/, "faixa_de_vida");
t("faixas do SQL na mesma ordem", [...faixaSql.matchAll(/then '([a-z_]+)'|else '([a-z_]+)'/g)].map((m) => m[1] ?? m[2]),
  [P.FAIXA.CAIDA, P.FAIXA.ATE_UM_QUARTO, P.FAIXA.ATE_A_METADE, P.FAIXA.ACIMA_DA_METADE, P.FAIXA.INTEIRA]);
t("cortes da faixa em inteiro", ["p_pv <= 0", "p_pv * 4 <= p_max", "p_pv * 2 <= p_max", "p_pv < p_max"].every((s) => faixaSql.includes(s)), true);
t("a faixa do JS tem os mesmos cortes", ["pv <= 0", "pv * 4 <= max", "pv * 2 <= max", "pv < max"].every((s) => jsTexto.includes(s)), true);

t("especies", lista(trecho(/sala_operacoes_especie check \(especie in \(([^)]*)\)/, "espécies")), P.ESPECIES);
t("tipos de operação aceitos", lista(trecho(/coalesce\(v_dados ->> 'tipo', ''\) not in \(([^)]*)\)/, "tipos")), P.TIPOS_DE_OPERACAO);
t("tipo desfeito sem o próprio desfazer",
  lista(trecho(/v_entrada ->> 'tipoDesfeito' in \(([^)]*)\)/, "tipo desfeito")), P.TIPOS_DE_OPERACAO.filter((x) => x !== "desfazer"));
t("eventos do sistema", lista(trecho(/coalesce\(v_dados ->> 'evento', ''\) not in \(([^)]*)\)/, "eventos")), P.EVENTOS_DO_SISTEMA);
t("valor em toda visão", lista(trecho(/v_tipo in \(('dano', [^)]*)\)\s+or \(v_nivel/, "valor em toda visão")), P.VALOR_EM_TODA_VISAO);
t("valor só em Aberta", lista(trecho(/v_nivel >= 3 and v_tipo in \(([^)]*)\)\)\) then/, "valor só em Aberta")), P.VALOR_SO_ABERTA);
t("tipos de rolagem", lista(trecho(/v_r ->> 'tipo' in \(([^)]*)\)/, "tipos de rolagem")), P.TIPOS_DE_ROLAGEM);
t("modos da Alma", lista(trecho(/v_entrada ->> 'modo' in \(('dano'[^)]*)\)/, "modos da Alma")), P.MODOS_DA_ALMA);
t("modos da condição", lista(trecho(/v_entrada ->> 'modo' in \(('adicionar'[^)]*)\)/, "modos da condição")), P.MODOS_DA_CONDICAO);
t("caminhos da Vida", [...trecho(/d -> 'caminho' in \(([^)]*)\)/, "caminhos da Vida").matchAll(/\["([a-zA-Z]+)"\]/g)].map((m) => m[1]),
  P.CAMINHOS_DA_VIDA);
// Cada trecho é montado com a constante do JavaScript: mudou um lado só, o SQL não casa mais.
const L = P.LIMITE;
for (const trechoDoLimite of [`'texto', ${L.chat})`, `'rotulo', ${L.rotulo})`, `'formula', ${L.formula})`, `'d20', ${L.d20})`,
  `'dados', ${L.dados})`, `'evento', ${L.evento})`, `'condicoes', ${L.itens}, ${L.nome})`, `'efeitos', ${L.itens}, ${L.nome})`,
  `end, ${L.itens}, ${L.nome}))`]) {
  t(`limite ${trechoDoLimite}`, sql.includes(trechoDoLimite), true);
}
// Modelo 2 (T-30): o que combatentes_do_documento, escopo_cobre e a ordem do lance escrevem no SQL.
const docSql = trecho(/function sala_interno\.combatentes_do_documento[\s\S]*?\$\$([\s\S]*?)\$\$/, "combatentes_do_documento");
t("tipos de combatente do SQL", lista(trecho(/coalesce\(v_c ->> 'tipo', ''\) not in \(([^)]*)\)/, "tipos de combatente")), P.TIPOS_DE_COMBATENTE);
t("tipos de combatente do check de sala_resumos", lista(trecho(/sala_resumos_tipo check \(tipo in \(([^)]*)\)\)/, "check do tipo")), P.TIPOS_DE_COMBATENTE);
t("visões do documento no SQL", lista(docSql.match(/'visao' in \(([^)]*)\)/)?.[1] ?? ""), Object.values(P.VISAO));
t("lados do documento no SQL", lista(docSql.match(/'\{flags,lado\}' in \(('inimigo'[^)]*)\)/)?.[1] ?? ""), P.LADOS);
t("lados que nascem em Só Nome no SQL", lista(docSql.match(/'\{flags,lado\}', ''\) in \(([^)]*)\)/)?.[1] ?? ""), P.LADOS_QUE_NASCEM_EM_NOME);
t("nome do combatente no SQL", docSql.includes(`'nome', ${P.LIMITE.nomeDoCombatente}`) && docSql.includes(`'${P.NOME_PADRAO_DO_COMBATENTE}'`), true);
t("o marcador nasce Oculto, a criatura também", docSql.includes("when x.c ->> 'tipo' = 'criatura' then 'oculta'"), true);
t("personagem sem visão própria no SQL", docSql.includes("when x.c ->> 'tipo' = 'personagem' then null"), true);
t("lado padrão no SQL", docSql.includes("when x.c ->> 'tipo' = 'personagem' then 'jogador' else 'inimigo' end"), true);
t("vida do marcador no SQL: pvMax de 1 para cima, pv entre 0 e pvMax",
  docSql.includes(">= 1 then") && docSql.includes("least(sala_interno.inteiro(x.c #> '{vida,pvMax}'), greatest(0, sala_interno.inteiro(x.c #> '{vida,pv}')))"), true);
t("escopos da delegação", lista(trecho(/sala_delegacoes_escopo check \(escopo in \(([^)]*)\)\)/, "escopos")), P.ESCOPOS_DA_DELEGACAO);
t("escopo_cobre no SQL", sql.includes("p_tem = 'moverEAgir' or (p_tem = 'mover' and p_pede = 'mover')"), true);
t("o marcador conta como criatura no corte do modelo 2", sql.includes("when p_tipo = 'marcador' then sala_interno.resumo_por_visao(p_completo, 'criatura', p_visao)"), true);
t("a Oculta delegada aparece só a quem tem Mover",
  sql.includes("or sala_interno.delegado_de(p_sala, p_combatente, 'mover'))"), true);
t("a ordem do lance no SQL: total, modificador e id em collate C",
  sql.includes("order by d.total desc, d.modif desc, d.combatente collate \"C\""), true);
t("teto do inteiro", sql.includes(`least(${P.LIMITE.inteiro}::numeric`), true);

/* ---------------------------------------------------------------- 3. a forma do SQL */

t("tudo numa transação", /^\s*begin;/m.test(sql) && /commit;\s*$/.test(sql), true);
const tabelas = [...sql.matchAll(/create table if not exists ([a-z_]+\.[a-z0-9_]+)/g)].map((m) => m[1]);
t("toda tabela é if not exists", (sql.match(/create table /g) ?? []).length, tabelas.length);
t("nenhuma tabela criada duas vezes", unicos(tabelas).length, tabelas.length);
// 13 do modelo 1 (as nove do plano e as quatro internas) e 27 do modelo 2 (25 da T-28, a vez da delegação, da T-32, e a memória explorada, de 2026-12-22).
// Mais sala_vitais, a Vida, o PE e a Alma escondidos (2026-12-23), que serve aos dois modelos, as quatro das travas de custo
// e de volume (2026-12-23): registro_uso, midia_no_r2, midia_uso e midia_envios, e as seis dos apoiadores (2026-12-24):
// apoio_faixas, apoiadores, sala_apoio, apoio_vinculos, apoio_pagamentos e apoio_consultas.
t("as 13 do modelo 1, as 27 do modelo 2, sala_vitais, as 4 das travas e as 6 dos apoiadores", tabelas.length, 51);
t("RLS em toda tabela", tabelas.filter((x) => !sql.includes(`alter table ${x} enable row level security;`)), []);

const politicas = [...sql.matchAll(/create policy ("[^"]+") on ([a-z_.]+)/g)];
t("há políticas", politicas.length >= 11, true);
t("toda política é derrubada antes", politicas.filter(([, n, tab]) => !sql.includes(`drop policy if exists ${n} on ${tab}`)).map((m) => m[1]), []);
t("nenhuma política de escrita nas tabelas", /create policy "[^"]+" on public\.[a-z_]+ for (insert|update|delete|all)/.test(sql), false);
const gatilhos = [...sql.matchAll(/create trigger ([a-z_]+) /g)].map((m) => m[1]);
t("todo gatilho é derrubado antes", gatilhos.filter((g) => !sql.includes(`drop trigger if exists ${g} `)), []);

const funcoes = [...sql.matchAll(/create or replace function ([a-z_]+\.[a-z_]+)\(([\s\S]*?)\$\$/g)];
t("nenhuma função do modelo 2 sem search_path", funcoes.length >= 134, true);
t("toda função tem search_path vazio", funcoes.filter((m) => !m[2].includes("set search_path = ''")).map((m) => m[1]), []);
t("nenhuma função sem create or replace", (sql.match(/create function /g) ?? []).length, 0);
// O modelo 2 redefine RPCs do modelo 1: cada nome conta uma vez, e a lista do revoke junta todos os blocos.
const rpcs = unicos(funcoes.map((m) => m[1]).filter((n) => n.startsWith("public.")).map((n) => n.slice(7))).sort();
const naLista = unicos(trechos(/n\.nspname = 'public'\s+and p\.proname in \(([\s\S]*?)\)\s+loop/, "lista de RPCs").flatMap(lista)).sort();
// As do vínculo com a APOIA.se são só do servidor (chave secreta): fora da lista, com revoke e grant próprios.
const DO_SERVIDOR = ["apoio_para_renovar", "apoio_registrar", "apoio_reservar_consulta"];
t("toda RPC entra no revoke do anon e no grant do authenticated", naLista, rpcs.filter((r) => !DO_SERVIDOR.includes(r)));
t("as do servidor só para a service_role", DO_SERVIDOR.map((r) =>
  new RegExp(`revoke all on function[^;]*public\\.${r}\\([^;]*from public, anon, authenticated;`).test(sql)
  && new RegExp(`grant execute on function[^;]*public\\.${r}\\([^;]*to service_role;`).test(sql)), [true, true, true]);
t("as RPCs pedidas existem", ["ver_sala", "criar_sala", "entrar_na_sala", "trocar_senha", "trancar", "remover_membro",
  "promover_mestre", "fechar_sala", "gravar_operacao", "responder_pedido"].filter((r) => !rpcs.includes(r)), []);
t("toda RPC é security definer", funcoes.filter((m) => m[1].startsWith("public.") && !m[2].includes("security definer")).map((m) => m[1]), []);
t("revoke em todas as internas", sql.includes("revoke all on all functions in schema sala_interno from public, anon, authenticated;"), true);
// O revoke das tabelas só alcança as que já existem quando ele roda: o último vem depois da última tabela interna.
t("revoke em toda tabela interna", tabelas.filter((x) => x.startsWith("sala_interno.")
  && sql.lastIndexOf("revoke all on all tables in schema sala_interno from public, anon, authenticated;") < sql.indexOf(`create table if not exists ${x} (`)), []);

t("nenhum grant de escrita", /grant (all|insert|update|delete|truncate)/i.test(sql), false);
const colunasSalas = [...trecho(/create table if not exists public\.salas \(([\s\S]*?)constraint/, "colunas de salas")
  .matchAll(/^\s+([a-z_]+)\s+(?:uuid|text|boolean|timestamptz)/gm)].map((m) => m[1]);
const grantSalas = trecho(/grant select \(([^)]*)\)\s+on public\.salas to authenticated/, "grant de salas").split(",").map((s) => s.trim());
t("salas: grant de todas as colunas menos senha_hash", grantSalas, colunasSalas.filter((c) => c !== "senha_hash"));
t("salas: o revoke vem antes do grant por coluna", sql.indexOf("revoke all on table public.salas") < sql.indexOf("grant select (id, codigo"), true);
const publicadas = unicos(trechos(/foreach v_t in array array\[([\s\S]*?)\] loop/, "publicação").flatMap(lista));
t("salas fora da publicação", publicadas.includes("salas"), false);
// sala_memorias fica de fora: o projetor a relê pela época da conta, e o que é próprio de cada um não viaja a cada passo.
t("a memória explorada fora da publicação", publicadas.includes("sala_memorias"), false);
t("as outras tabelas da Sala na publicação", tabelas.filter((x) => x.startsWith("public.") && !["public.salas", "public.sala_memorias"].includes(x)).map((x) => x.slice(7)).sort(), [...publicadas].sort());
t("publicação sem DELETE", sql.includes("alter publication supabase_realtime set (publish = 'insert, update')"), true);
t("nada de replica identity full", /replica identity full/i.test(sql), false);
t("não toca em fichas nem em chaves", /public\.(fichas|chaves)\b/.test(sql), false);
t("pgcrypto no esquema extensions", sql.includes("create extension if not exists pgcrypto with schema extensions;"), true);
t("bcrypt qualificado", sql.includes("extensions.crypt(") && sql.includes("extensions.gen_salt('bf', 8)"), true);
t("crypt sem esquema não existe", /(?<!extensions\.)\bcrypt\(/.test(sql), false);
t("tetos do autor", sql.includes("values (true, 8, 5, 6, 14, 60, 10000, 10)"), true);
t("tetos preservados ao rodar de novo", /values \(true, 8, 5, 6, 14, 60, 10000, 10\)\s+on conflict \(id\) do nothing;/.test(sql), true);
t("código sem ambíguos", sql.includes("'ABCDEFGHJKMNPQRSTUVWXYZ23456789'") && sql.includes("^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$"), true);
t("código sem I, L, O, 0 e 1", /[ILO01]/.test("ABCDEFGHJKMNPQRSTUVWXYZ23456789"), false);
t("pg_cron protegido", sql.includes("create extension if not exists pg_cron with schema pg_catalog;")
  && /exception when others then\s+raise notice 'pg_cron/.test(sql), true);
t("a versão sobe por gatilho nas quatro mudanças sem evento", ["sala_resumos_visao", "sala_resumos_saiu",
  "sala_compartilhamentos_mudou", "sala_membros_mudou"].every((g) => gatilhos.includes(g)), true);
t("a cascata não sobe a versão", sql.includes("if pg_trigger_depth() > 1 then return null; end if;"), true);
// O dono nulo (combatente do Mestre) num "if not (x = y)" vira NULL e deixa passar: só "is not distinct from".
t("o dono do alvo lê o pedido do colega", sql.includes("(especie = 'pedido' and sala_interno.dono_de(sala_id, dados ->> 'alvo') is not distinct from (select auth.uid()))"), true);
// Oculto e id que não existe dão o mesmo erro: as RPCs que o jogador chama com um id buscam pelo resumo visível.
for (const rpc of ["remover_combatente", "publicar_resumo", "gravar_ficha", "gravar_operacao"]) {
  const corpo = sql.match(new RegExp(`function public\\.${rpc}\\([\\s\\S]*?end \\$\\$;`))?.[0] ?? "";
  t(`${rpc} busca pelo resumo visível`, corpo.includes("sala_interno.resumo_visivel(") && !corpo.includes("sala_interno.resumo_de("), true);
}
t("conferência de dono sem =",[...sql.matchAll(/(v_r\.dono|dono_de\([^)]*\))\s*(=|<>)\s*/g)].map((m) => m[0]), []);

/* ---------------------------------------------------------------- texto e folha */

for (const [nome, texto] of [["salas.sql", sqlBruto], ["sala-projecao.js", jsTexto], ["casos", ler("./sala-projecao-casos.json")]]) {
  t(`${nome} sem travessão`, texto.includes("\u2014"), false);
}
t("sala-projecao.js é FOLHA", /^\s*import\s/m.test(jsTexto), false);
t("mensagens de erro sem ponto e vírgula", [...sql.matchAll(/raise exception '([^']*)'/g)].some((m) => m[1].includes(";")), false);

if (bad.length) {
  console.error(bad.join("\n"));
  console.error(`${bad.length} FALHARAM, ${ok} passaram`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);
