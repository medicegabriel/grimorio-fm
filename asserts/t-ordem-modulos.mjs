/* A ORDEM DE AVALIAÇÃO DOS MÓDULOS, que quebrou o app em 2026-09-02.

   ⚠ ESTE ARQUIVO NÃO MEDE REGRA NENHUMA DO LIVRO. Ele mede o GRAFO DE IMPORTS,
   e existe porque o app inteiro ficou em tela branca com

       Uncaught ReferenceError: Cannot access 'ARMA_GRUPOS' before initialization

   e nenhum dos 2547 asserts pegou. A razão de não pegarem é o próprio arnês: os
   asserts importam `afty-derive.js` na primeira linha, e o afty-derive puxa o
   `afty-habilidades` ANTES do `afty-equipamentos`, que é justamente a ordem que
   funciona. O navegador entra por outra porta.

   ------------------------------------------------------------
   O CICLO, QUE É ANTIGO E NÃO É DE NINGUÉM EM PARTICULAR
   ------------------------------------------------------------
     afty-equipamentos -> afty-efeitos -> afty-combate -> afty-habilidades
                       -> afty-equipamentos   (ARMA_GRUPOS, linha 50)

   Ele nunca estourou porque `afty-habilidades` SEMPRE entrava primeiro: aí o
   `afty-equipamentos` termina de avaliar antes do corpo do habilidades rodar.
   Invertida a ordem, o corpo do habilidades roda com o equipamentos no meio da
   avaliação, e `ARMA_GRUPOS` ainda está na zona morta do `const`.

   Quem inverteu foi a aba de Defesas: o `AftyCreatureBuilder.jsx` a importa lá
   no topo, e ela importava o `afty-equipamentos`.

   ------------------------------------------------------------
   O QUE ESTE ARQUIVO GARANTE
   ------------------------------------------------------------
   Que os módulos FOLHA continuam folha. Cada um deles é carregado PRIMEIRO, num
   processo em que mais nada foi importado, que é a única forma de reproduzir a
   entrada do navegador.

   ⚠ Um import novo num destes arquivos derruba este assert, e é para derrubar
   mesmo: o custo de descobrir isso aqui é um teste vermelho, e o de descobrir
   no navegador é o app inteiro em branco. */
import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const R = new URL("../src/systems/afty/", import.meta.url).href;

let ok = 0;
const bad = [];
const t = (nome, real, esp) => {
  if (JSON.stringify(real) === JSON.stringify(esp)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};

/* Os módulos que SÃO folha, e a razão de cada um. Acrescentar um aqui é de
   graça; tirar um daqui pede saber por que ele deixou de precisar ser. */
const FOLHAS = [
  ["afty-conteudo-regras.js", "CX3: tabela de críticos compartilhada pela derivação e pelas ações"],
  ["afty-conteudo-auras.js", "CX3: números de Aura compartilhados pelo dano e pelos clientes da sessão"],
  ["afty-conteudo-antidominio.js", "CX3: cálculos de Punho Divergente e contra Domínios"],
  ["afty-defesas-dano.js", "a aba de Defesas entra cedo no AftyCreatureBuilder"],
  ["afty-catarse.js", "o painel da Loja de Catarse entra cedo no AftyCreatureBuilder"],
  /* ⚠ ELE TEM DOIS MOTIVOS, e o segundo nasceu em 2026-09-08. O primeiro é o de
     sempre: a aba da Carteira entra cedo no builder. O segundo é que o
     `afty-addons.js` passou a IMPORTÁ-LO, para o `nivelDaFicha` saber a tabela
     de progressão, e o afty-addons é importado por meio sistema. Um import novo
     aqui dentro deixaria de ser uma seta de mão única e viraria ciclo. */
  ["afty-carteira.js", "a aba entra cedo no builder E o afty-addons o importa"],
  /* ⚠ ENTROU EM 2026-09-30, pelos mesmos DOIS motivos da Carteira: o card do
     Espinho entra cedo no builder, e o `afty-addons.js` o importa para sanear o
     catálogo do pacote em `espinhoDaFicha`. */
  ["afty-espinho.js", "o card entra cedo no builder E o afty-addons o importa"],
  /* ⚠ ENTROU EM 2026-11-10: o `afty-addons.js` o importa para validar a pele e o
     derive o importa para a régua das órbitas do retrato. */
  ["afty-orbitas.js", "o afty-addons e o derive o importam, um import novo aqui fecharia ciclo"],
  /* ⚠ ENTROU EM 2026-09-09, quando a criação de armas passou a ler a escada de
     Níveis de Dano em vez de espelhá-la. Ele já era folha e agora é folha
     CARREGADA: o `afty-criacao-armas` depende dele e o `afty-equipamentos`
     depende do afty-criacao-armas, então um import novo aqui dentro viraria o
     ciclo do topo deste arquivo. */
  ["afty-niveis-dano.js", "a escada de dano e lida de dentro da criacao de armas"],
  /* ⚠ ENTROU EM 2026-09-14, com a Criação de Equipamentos. O `afty-equipamentos`
     o chama dentro do `catalogoDoTipo`, então um import de volta fecharia um
     ciclo com o módulo que mais gente importa. */
  ["afty-criacao-equipamentos.js", "o catalogoDoTipo de afty-equipamentos o chama"],
  ["afty-criacao-equipamentos-itens.js", "idem, para os Itens de Custo"],
  ["afty-talisma-apice.js", "o derive, a sessao e o equipamento o leem"],
  // Entrou em 2026-09-24: o montador do Golpe Especial, lido pela sessão e pelo painel.
  ["afty-golpe-especial.js", "a sessao e o painel do Golpe Especial o leem"],
  ["afty-criacao-equipamentos-encantamento.js", "o resolveFerramenta de afty-equipamentos o chama"],
  ["afty-pericias-catalogo.js", "os três catálogos de requisito o chamam"],
  // Entrou em 2026-09-30: as regras por tipo de invocação, lidas pelo afty-invocacoes.
  ["afty-invocacoes-tipos.js", "o afty-invocacoes o importa, e o criador importa o afty-invocacoes no topo"],
  // Entrou em 2026-09-30: o catálogo de Características de Invocação, lido pelo
  // afty-invocacoes, pelo afty-habilidades (família de addon) e pelo criador.
  ["afty-invocacoes-caracteristicas.js", "o afty-habilidades o importa, e ele está no ciclo"],
  // Entrou em 2026-10-04: o catálogo do Novo Estilo das Sombras (Expansão), lido
  // pelo afty-estilo-sombras, pelo derive e pelo criador.
  ["afty-estilo-sombras-catalogo.js", "o afty-estilo-sombras o importa, e o criador importa os dois no topo"],
  // Entrou em 2026-10-27: as tabelas e o cálculo da Técnica Marcial de Ataque, lidos
  // pelo afty-feiticos e pelo derive. A Condição chega por parâmetro, porque muda com Addon.
  ["afty-tecnicas-marciais.js", "o afty-feiticos o importa, e o criador importa o afty-feiticos no topo"],
  // Entrou em 2026-10-19: o formato e a biblioteca dos Pacotes para Aliados, lidos pela
  // ficha diária (a aba Buffs), pelo G2 e pelos asserts.
  ["ficha/pacotes-aliados.js", "a aba Buffs da ficha diaria o le, e ela entra cedo"],
  // Entrou em 2026-10-29 (CL1): o estado do motor de uso e combate. A sessao o importa, e as operacoes dele importam a sessao.
  ["ficha/ficha-uso-estado.js", "a sessao o importa, e as operacoes de uso e combate importam a sessao"],
  // Entrou em 2026-10-30 (CL2): o estado vital (saldo negativo, Portas da Morte, Ferimentos Complexos). A sessao e o Restringido o importam.
  ["ficha/ficha-vital.js", "a sessao e o Restringido o importam, e as operacoes de morte importam a sessao"],
  // Entrou em 2026-11-01 (CL3): as regras dos Votos de Restrição. O afty-votos as importa, e o derive importa o afty-votos.
  ["ficha/ficha-votos-regras.js", "o afty-votos o importa, e o derive importa o afty-votos"],
  // Entrou em 2026-11-01 (CL3): o estado das paredes e cortinas. A sessão o importa, e as operações de barreira importam a sessão.
  ["ficha/ficha-barreiras-estado.js", "a sessao o importa, e as operacoes de barreira importam a sessao"],
  // Entrou em 2026-11-17 (Encontro Unificado, etapa 3): a interface dos motores do Encontro.
  ["encontros/motores/interface.js", "os dois motores a leem, e o do Afty entra pela cadeia do derive"],
  /* ⚠ ENTROU EM 2026-11-21: o afty-combate monta o `POSTURA_OPCOES` com ele no escopo de módulo. A Ficha G2 entra no ciclo pelo
     afty-habilidades, o corpo do afty-combate roda antes do dele, e o array lido de lá estava na zona morta do `const`. */
  ["afty-posturas-catalogo.js", "o afty-combate o lê no escopo de módulo, e a Ficha G2 entra no ciclo pelo afty-habilidades"],
  ["afty-schema.js", "todo mundo cria ficha em branco"],
  ["afty-alma-regime.js", "o schema o importa para migrar a Alma das fichas antigas"],
  ["afty-alma-estados.js", "o derive e as telas leem a regra dos Estados da Alma"],
  ["afty-dsl.js", "o avaliador não pode depender de conteúdo"],
  ["afty-sistema.js", "regraDo() é lido de dentro dos catálogos"],
  // Entraram em 2026-11-23 (Feitiços de Eclesiastes): as tabelas e o formato salvo.
  // A aba nova entra pelo criador e o derive os lê, então não podem puxar o ciclo.
  ["../eclesiastes/feiticos/tabelas.js", "a aba de Feitiços de Eclesiastes entra cedo no criador"],
  ["../eclesiastes/feiticos/modelo.js", "o criador e o derive criam e normalizam o Feitiço por ele"],
  ["../eclesiastes/feiticos/classe.js", "o cálculo de Feitiços por pontos é lido pelo criador e pelo derive"],
  // Entrou em 2026-11-28 (Suporte do Eclesiastes): o afty-habilidades espalha o array
  // dentro do catálogo antes de congelar o HABILIDADES_BASE.
  ["../eclesiastes/suporte/catalogo.js", "o catálogo de Habilidades o espalha no escopo de módulo"],
  // Entrou em 2026-11-29 (Conjurador do Eclesiastes), pelo mesmo motivo do Suporte. Importa só o texto em JSON.
  ["../eclesiastes/conjurador/catalogo.js", "o catálogo de Habilidades o espalha no escopo de módulo"],
  ["../eradeouro/identidade-da-era-de-ouro.js", "o App lê a identidade da Guilda sem trazer as regras da mesa para a abertura"],
  // Entrou em 2026-11-28: o main.jsx o importa PRIMEIRO para interceptar o localStorage antes de todo mundo.
  ["../../armazem/armazem.js", "intercepta o localStorage antes de qualquer outro módulo avaliar"],
  // Entraram em 2026-12-02 (Fichas por Link, etapa 0): o contrato e a projeção, lidos pela página do visitante
  // (que não puxa o motor antes da ficha chegar), pelo diálogo do dono e pelos asserts.
  ["../../nuvem/link-contrato.js", "a página do visitante e o diálogo do dono o leem sem trazer o motor"],
  ["../../nuvem/link-projecao.js", "espelho do corte do banco, lido pela página do visitante e pelos asserts sem o motor"],
  // Entraram em 2026-12-07 (VTT, T-03): os contratos C-01 a C-21. Uma folha por grupo, sem importar nem as
  // irmãs, para qualquer módulo do VTT, do Encontro ou da Sala (e o projetor sem o motor) ler a forma.
  ["encontros/vtt/contrato-chave.js", "a chave do VTT e a trilha, lidas pelo gancho do Encontro, pela mesa e pela Sala"],
  ["encontros/vtt/contrato-cena.js", "a cena e seus elementos, lidos pela loja de cenas, pelo editor, pela importação e pelo projetor"],
  ["encontros/vtt/contrato-midia.js", "o registro da mídia, lido pelo depósito de imagens e pela importação"],
  ["encontros/vtt/contrato-espaco.js", "a forma do espaço que os adaptadores de motor devolvem"],
  ["encontros/vtt/contrato-limites.js", "os tetos da importação, lidos pela guarda antes de abrir o arquivo"],
  ["encontros/vtt/contrato-pacote.js", "o envelope do pacote de cena, lido na exportação e na reimportação"],
  ["encontros/vtt/contrato-delegacao.js", "o espelho da delegação, lido pela tela e pelos asserts da Sala"],
  ["encontros/vtt/contrato-macro.js", "macro, extensão e o id de evento, lidos pela mesa, pela Sala e pelo SQL"],
  ["encontros/vtt/contrato-sala.js", "os nomes das RPCs, as recusas e o lance, lidos pelo cliente da Sala"],
  ["encontros/vtt/contrato-vista.js", "a vista e o lote, lidos pelo projetor e pela tela do jogador sem o motor"],
  ["encontros/vtt/contrato-automacao.js", "o passo da automação, lido pelo catálogo, pela prévia e pelo Registro"],
  ["encontros/vtt/contrato-desenhista.js", "a interface do renderizador, lida pelo benchmark e pelo mapa"],
  ["encontros/vtt/telas/camera.js", "a câmera do mapa, lida pelos dois desenhistas e pela moldura"],
  ["encontros/vtt/telas/mapas.js", "blocos, níveis e colocação da imagem, que a importação e o depósito também vão ler"],
  ["encontros/vtt/telas/geometria.js", "anéis, grade e acerto do token, lidos pelos dois desenhistas e pelos gestos"],
  ["encontros/vtt/telas/medidas-do-token.js", "o aro, os anéis, a barra e o nome do token, lidos pelos desenhistas, pela moldura e pelas telas que leem a cor do lado"],
  ["encontros/vtt/telas/primitivas.js", "o que a cena manda desenhar por papel, lido pelos dois desenhistas"],
  ["encontros/vtt/telas/selecao.js", "a escolha do renderizador, que carrega os desenhistas só por import()"],
  ["encontros/vtt/telas/preferencia.js", "a preferência de aparelho e a chave dev_vtt, lidas antes de qualquer tela"],
  ["encontros/vtt/telas/lugar-das-portas.js", "a conta do botão na porta, lida pela tela da Sala e pela camada de botões"],
  ["encontros/vtt/telas/arranjo.js", "as contas da moldura flutuante, lidas pela moldura e pelas ilhas"],
  ["encontros/vtt/telas/encaixes.js", "o registro de painéis, ações e ferramentas, importado por quem se registra"],
  ["encontros/vtt/grade.js", "a medição da grade e da diagonal da mesa, lida pelo mapa, pelo movimento e pelos gabaritos"],
  ["encontros/vtt/ferramentas/gabaritos.js", "as células dos gabaritos de área, lidas pela ferramenta Área e pelo alvo em área (T-39)"],
  ["encontros/vtt/ferramentas/camadas.js", "as camadas do mapa e o que o aparelho esconde, lidas pelo painel e pelos desenhistas"],
  ["encontros/vtt/ferramentas/estado.js", "a escolha do momento das ferramentas, que o painel e as ferramentas dividem"],
  // Entrou em 2026-12-09 (VTT, T-33): o mesmo arquivo serve o aparelho e o Worker da Cloudflare, que o empacota sozinho.
  ["../../nuvem/sala-midia.js", "a mídia da Sala no R2, lida pelo cliente da Sala e pelo Worker sem trazer o site"],
  // Entrou em 2026-12-09 (VTT, T-13): o menu do token, lido pela tela e pelo encaixe de T-34 sem trazer o motor.
  ["encontros/vtt/menu/menu-do-token.js", "os itens do menu do token e o encaixe dos itens da Sala, sem o React nem o motor"],
];

/* 1. NENHUM IMPORT, lido do próprio texto do arquivo. É a garantia estrutural:
      um módulo sem import não tem como entrar num ciclo. */
for (const [arquivo, porque] of FOLHAS) {
  const texto = readFileSync(fileURLToPath(R + arquivo), "utf8");
  // O schema importa UMA folha (a migração da Alma), que por sua vez também é folha e é conferida abaixo.
  /* O catálogo do Conjurador do Eclesiastes importa só o próprio texto, um JSON, que não tem como importar nada. */
  const folhaPermitida = arquivo === "afty-schema.js" ? ["./afty-alma-regime"]
    : arquivo === "../eclesiastes/conjurador/catalogo.js" ? ["./catalogo.json"] : [];
  const imports = texto.split("\n")
    .map((l) => l.trim())
    .filter((l) => /^import\s/.test(l) || /^\}\s*from\s/.test(l))
    .filter((l) => !folhaPermitida.some((f) => l.includes(`"${f}"`)));
  t(`${arquivo} nao importa nada (${porque})`, imports, []);
}

/* 2. E CARREGA SOZINHO. O teste de cima é sintático; este é o comportamento.
      Um `import()` dinâmico dentro do módulo passaria pelo primeiro e morreria
      aqui. Cada folha entra num processo LIMPO, porque uma vez que qualquer
      outro módulo tenha sido importado a ordem já está resolvida e o teste
      deixaria de medir o que quer. */
const { execFileSync } = await import("node:child_process");
const shim = "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\\\".\\\")&&!s.endsWith(\\\".js\\\"))return n(s+\\\".js\\\",c);throw e}}";
for (const [arquivo] of FOLHAS) {
  const codigo = `import { register } from "node:module";`
    + `register("${shim}", import.meta.url);`
    + `await import(${JSON.stringify(R + arquivo)});`
    + `console.log("ok");`;
  let saida;
  try {
    saida = execFileSync(process.execPath, ["--input-type=module", "-e", codigo], { encoding: "utf8" }).trim();
  } catch (e) {
    saida = `QUEBROU: ${String(e.stderr ?? e.message).split("\n").find((l) => /Error/.test(l)) ?? "?"}`;
  }
  t(`${arquivo} carrega sozinho, sem mais nada importado`, saida, "ok");
}

/* 2.1 QUEM NÃO É FOLHA MAS PRECISA CARREGAR SOZINHO.

      O `afty-criacao-armas.js` era folha e deixou de ser em 2026-09-09: ele
      importa a escada de `afty-niveis-dano.js`, que é folha. A regra que sobra é
      mais fraca que a das FOLHAS e é a que importa aqui: ele entra pelo editor
      de arma do builder E pelo `afty-equipamentos.js`, então tem de carregar num
      processo limpo. Se alguém lhe der um import que chegue ao equipamentos, o
      ciclo do topo deste arquivo volta, e é este assert que acende. */
const codigoCriacao = `import { register } from "node:module";`
  + `register("${shim}", import.meta.url);`
  + `const m = await import(${JSON.stringify(R + "afty-criacao-armas.js")});`
  + `console.log(m.pcDoDado("1d12") === 5 ? "ok" : "escada errada");`;
let saidaCriacao;
try {
  saidaCriacao = execFileSync(process.execPath, ["--input-type=module", "-e", codigoCriacao],
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
} catch (e) {
  saidaCriacao = `QUEBROU: ${String(e.stderr ?? e.message).split("\n").find((l) => /Error/.test(l))?.trim() ?? "?"}`;
}
t("afty-criacao-armas.js carrega sozinho, e com a escada de pe", saidaCriacao, "ok");

/* 3. A CONTRAPROVA: o ciclo REALMENTE existe, e a folha é o que protege dele.
      Entrar pelo `afty-equipamentos` primeiro é a ordem ruim, e ela tem de
      continuar funcionando também (ninguém a proíbe, ela só não pode ser a
      única que funciona). Se um dia alguém desfizer o ciclo de verdade, este
      assert continua verde: ele não exige que o ciclo exista. */
const codigoEquip = `import { register } from "node:module";`
  + `register("${shim}", import.meta.url);`
  + `await import(${JSON.stringify(R + "afty-equipamentos.js")});`
  + `const m = await import(${JSON.stringify(R + "afty-habilidades.js")});`
  + `console.log(m.AFTY_HABILIDADES.length > 0 ? "ok" : "vazio");`;
let saidaEquip;
try {
  saidaEquip = execFileSync(process.execPath, ["--input-type=module", "-e", codigoEquip],
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
} catch (e) {
  saidaEquip = `QUEBROU: ${String(e.stderr ?? e.message).split("\n").find((l) => /Error/.test(l))?.trim() ?? "?"}`;
}
/* ⚠ AQUI A EXPECTATIVA É FROUXA DE PROPÓSITO, e aceita os DOIS desfechos.

   Entrar pelo `afty-equipamentos` ainda quebra hoje: o conserto de 2026-09-02
   foi tirar a aba de Defesas desse caminho, e NÃO desfazer o ciclo. Desfazê-lo
   exige mexer no `OPCAO_ESCOLHA_NOME`, um IIFE de escopo de módulo que varre
   todas as opções de escolha do catálogo.

   Um assert que EXIGISSE a quebra ficaria vermelho no dia em que alguém
   consertasse o ciclo, que é punir a melhoria. Então o que se cobra é outra
   coisa: ou carrega, ou quebra pelo motivo QUE JÁ CONHECEMOS. Uma quebra nova,
   com outra variável, é sintoma de um segundo ciclo e aí sim tem de acender. */
t("ou o afty-equipamentos carrega primeiro, ou quebra so pelo motivo conhecido",
  saidaEquip === "ok" || (saidaEquip.startsWith("QUEBROU") && saidaEquip.includes("ARMA_GRUPOS")), true);

/* 4. ENTRAR PELO `afty-habilidades` PRIMEIRO, que é a porta da Ficha G2 (por ui/armas-transformaveis, ficha-sessao e
      afty-concessao). Até 2026-11-21 ela quebrava com "Cannot access 'POSTURAS_DE_COMBATE' before initialization", e era
      latente porque a abertura do App entrava pelo derive. A E10 tirou o motor da abertura e a Ficha virou a primeira porta.
      Aqui a expectativa é estrita: essa ordem tem de carregar. As portas de cada tela estão em t-app-entradas.mjs. */
const codigoHab = `import { register } from "node:module";`
  + `register("${shim}", import.meta.url);`
  + `const m = await import(${JSON.stringify(R + "afty-habilidades.js")});`
  + `const c = await import(${JSON.stringify(R + "afty-combate.js")});`
  + `console.log(m.AFTY_HABILIDADES.length > 0 && c.COMBATE_ESTADOS.length > 0 ? "ok" : "vazio");`;
let saidaHab;
try {
  saidaHab = execFileSync(process.execPath, ["--input-type=module", "-e", codigoHab],
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
} catch (e) {
  saidaHab = `QUEBROU: ${String(e.stderr ?? e.message).split("\n").find((l) => /Error/.test(l))?.trim() ?? "?"}`;
}
t("o afty-habilidades carrega primeiro, e o afty-combate depois dele", saidaHab, "ok");

/* 2.2 OS MÓDULOS DO VTT QUE IMPORTAM IRMÃOS (T-07, 2026-12-09).

      Não são folha, mas só importam folhas do próprio VTT ou a cadeia do motor, e cada um tem de carregar num processo
      limpo: o mapa, a importação e a automação entram no Encontro por import() e nunca podem depender de quem veio antes.
      O desenhista-pixi.js fica de fora de propósito: ele importa o pixi.js e só se alcança por import() da moldura. */
const VTT_QUE_CARREGAM_SOZINHOS = [
  "encontros/vtt/automacao/catalogo.js", "encontros/vtt/automacao/registro.js", "encontros/vtt/automacao/itens.js",
  "encontros/vtt/ferramentas/itens.js", "encontros/vtt/importar/limites.js", "encontros/vtt/midia.js",
  "encontros/vtt/telas/blocos.js", "encontros/vtt/telas/desenho-comum.js", "encontros/vtt/telas/desenhista-canvas.js",
  "encontros/vtt/telas/paineis.js", "encontros/vtt/telas/usar-gestos.js", "encontros/vtt/telas/usar-ilhas.js",
  // T-13 (2026-12-09): os tokens ligados aos combatentes e o carregador dos itens do menu.
  "encontros/vtt/tokens.js", "encontros/vtt/menu/itens.js",
  "encontros/vtt/importar/uvtt.js", // T-20: entrada isolada do Worker de importação.
  "encontros/vtt/pacote.js", // T-25: o pacote .grimorio-cena (modelo.js só por import()).
  "encontros/vtt/importar/imagem.js", // T-24: a imagem calibrada.
  "encontros/vtt/telas/importacao-dados.js", // T-22: a conta da Prévia de Importação.
  "encontros/vtt/importar/foundry-da.js", // T-23: adaptador e entrada isolada do Worker Foundry do Dungeon Alchemist.
  "encontros/vtt/exportar/uvtt.js", // T-26: a exportação UVTT, que confere o arquivo pelo leitor de T-20.
  // T-17: o Worker de visão (entrada isolada), o cliente e a memória, a névoa e o item Revelar ao Ser Visto.
  "encontros/vtt/visao-worker.js", "encontros/vtt/ferramentas/visao.js", "encontros/vtt/ferramentas/nevoa.js",
  "encontros/vtt/ferramentas/revelar-ao-ser-visto.js",
  "encontros/vtt/automacao/area.js", // T-39: área em vários alvos e alvos pelo mapa.
  "encontros/vtt/automacao/alcance.js", // T-38: alcance e linha de visão.
  "encontros/vtt/automacao/reacoes.js", // T-42: reações pelo mapa (só o registro e o catálogo da automação).
  // T-54: a projeção pura da vista (importa a visão e os contratos) e o registro da Prévia de Jogador.
  "encontros/vtt/projecao.js", "encontros/vtt/telas/previa-de-jogador.js",
  "encontros/vtt/macros.js", // T-46: o intérprete das macros (o motor primeiro, depois as operações e os itens de T-39 e T-40).
  "encontros/vtt/extensoes.js", // T-47: as extensões e o ambiente isolado (só os contratos).
];
for (const arquivo of VTT_QUE_CARREGAM_SOZINHOS) {
  const codigo = `import { register } from "node:module";`
    + `register("${shim}", import.meta.url);`
    + `await import(${JSON.stringify(R + arquivo)});`
    + `console.log("ok");`;
  let saida;
  try {
    saida = execFileSync(process.execPath, ["--input-type=module", "-e", codigo], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  } catch (e) {
    saida = `QUEBROU: ${String(e.stderr ?? e.message).split("\n").find((l) => /Error/.test(l)) ?? "?"}`;
  }
  t(`${arquivo} carrega sozinho (VTT)`, saida, "ok");
}

if (bad.length) {
  console.log(`FALHAS (${bad.length}):`);
  for (const b of bad) console.log("  " + b);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);
