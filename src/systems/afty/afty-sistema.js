/**
 * ============================================================
 * SISTEMA — quem é a ficha, criatura do mestre ou personagem do jogador
 * ============================================================
 * O Grimório Afty e a Ficha de Player são o MESMO livro lido por dois lados.
 * Origens, Especializações, Aptidões, Habilidades, Feitiços, Equipamentos,
 * Interlúdios, o Motor de Automação e a DSL são os mesmos objetos, e é por isso
 * que o `/Player` não é uma cópia de `src/systems/afty/`: ele é a mesma pasta
 * com uma chave de sistema.
 *
 * Decisão do autor em 2026-08-30, ao pedir a rota. A alternativa era duplicar
 * 71 arquivos e 61.515 linhas, mais 36 arquivos de assert, e pagar todo conserto
 * duas vezes. O custo que sobra é o simétrico: mexer aqui mexe nos dois, e é
 * exatamente por isso que existe a lista de DIVERGENCIAS mais abaixo.
 *
 * ------------------------------------------------------------
 * ⚠ A REGRA QUE SEGURA TUDO: O SISTEMA VEM DA FICHA, NÃO DA ROTA
 * ------------------------------------------------------------
 * A rota decide só em que sistema uma ficha NOVA nasce. Daí em diante quem
 * responde "que sistema é este" é o campo `rulesVersion` da própria ficha.
 *
 * Isso não é preciosismo. O autor decidiu (2026-08-30) que os ENCONTROS são
 * COMPARTILHADOS entre as duas rotas, para o mestre pôr personagem e criatura na
 * mesma iniciativa. Um combatente do Afty guarda a ficha inteira e não um id
 * (ver `encontros/afty-encontro.js`), então a mesma tela renderiza fichas dos
 * DOIS sistemas ao mesmo tempo. Uma variável global de sistema, ou um contexto
 * de React preso à rota, daria a resposta errada para metade da lista, e daria
 * calada: os números sairiam plausíveis e trocados.
 *
 * Por isso `deriveAfty(creature)` NÃO ganhou parâmetro de sistema. Ele já
 * recebe a criatura, e a criatura já sabe quem é.
 *
 * ------------------------------------------------------------
 * O QUE DIVERGE, E O QUE NÃO
 * ------------------------------------------------------------
 * O LUGAR de cada divergência que o repositório conhece está tabelado em
 * DIVERGENCIAS, com a citação de onde ela está escrita. Uma entrada `ativa:
 * false` é divergência declarada e ainda não implementada, e os dois lados usam
 * o ramo `afty` enquanto ela estiver assim.
 *
 * ⚠ ESTE CABEÇALHO DIZIA "hoje NADA diverge, /Player é clone exato do /Afty" e
 * envelheceu calado, que é exatamente o defeito que a tabela abaixo existe para
 * evitar. Não escreva aqui um placar que precise de manutenção: quem conta é o
 * assert do clone em `asserts/t-sistema.mjs`, que lista as ligadas a partir da
 * própria tabela e falha no dia em que a lista muda.
 */

/* ============================================================ */
/* OS DOIS SISTEMAS                                              */
/* ============================================================ */

/**
 * ⚠ `id` é também o valor de `rulesVersion` gravado na ficha e o sufixo das
 * chaves de localStorage. Os três eram três strings soltas antes desta data, e
 * juntá-las é o que impede uma ficha de Player nascer com chave de Afty.
 *
 * `artigo` e `substantivo` existem porque a mesma tela fala de "criatura" num
 * lado e de "personagem" no outro, e frase montada com `if` espalhado pela UI
 * envelhece torta.
 *
 * ⚠ `selo` E `seloTitulo` SAÍRAM EM 2026-09-09 (autor: *"Remova isso. É meio
 * feio."*). Eram o texto da cápsula fixa que marcava o ambiente privado no
 * canto superior esquerdo, e o único leitor deles era o `src/App.jsx`. Dado de
 * catálogo sem leitor é o que o projeto chama de nota que envelhece calada, e
 * por isso eles não ficaram aqui "por via das dúvidas": o `validarSistemas`
 * abaixo deixou de cobrá-los na mesma edição.
 */
export const SISTEMAS = {
  afty: {
    id: "afty",
    label: "Grimório Afty",
    substantivo: "criatura",
    substantivoPlural: "criaturas",
    artigo: "a",
    rota: "/Afty",
  },
  player: {
    id: "player",
    label: "Ficha de Jogador",
    substantivo: "personagem",
    substantivoPlural: "personagens",
    artigo: "o",
    rota: "/Jogador",
  },
};

/** O sistema em que uma ficha sem marca nenhuma cai. */
export const SISTEMA_PADRAO = "afty";

export const SISTEMA_IDS = Object.keys(SISTEMAS);

/** Os textos da lista de fichas (o Dashboard) em bibliotecas de personagem e criatura. */
export function vocabularioDeFichas() {
  const quantos = (n) => `${n} ${n === 1 ? "ficha" : "fichas"}`;
  return {
    todas: "Todas as Fichas",
    contagem: quantos,
    itens: "fichas",
    nova: "Nova Ficha",
    criarNova: "Criar nova ficha",
    criar: "Criar ficha",
    exportarVista: "Exportar fichas da visualização atual",
    exportarTitulo: "Exportar Fichas",
    importarTitulo: "Importar Fichas",
    arquivo: "fichas_exportadas",
    selecionadas: (sel, total) => `${sel} de ${total} selecionada(s)`,
    importadas: (n) => `${quantos(n)} ${n === 1 ? "importada" : "importadas"} com sucesso.`,
    buscar: "Buscar fichas",
    nenhumaBusca: "Nenhuma ficha combina com sua busca.",
    removida: "será removida permanentemente.",
    removidas: (n) => `${quantos(n)} ${n === 1 ? "será removida" : "serão removidas"} permanentemente.`,
  };
}

/** Normaliza qualquer entrada suja para um id de sistema conhecido. */
export const normalizaSistema = (valor) =>
  (typeof valor === "string" && SISTEMAS[valor.toLowerCase()]) ? valor.toLowerCase() : SISTEMA_PADRAO;

/**
 * Quem é esta ficha. É a função que o resto do sistema chama, e ela lê a ficha,
 * nunca a rota.
 *
 * ⚠ Ficha da 2.5.2 (`rulesVersion: "2.5.2"`) nunca chega aqui, porque ela abre
 * no builder da 2.5.2 e não neste. Se chegar, cai no padrão em vez de quebrar,
 * que é a mesma escolha que `normalizaSistema` faz com lixo.
 */
export const sistemaDaFicha = (ficha) => normalizaSistema(ficha?.rulesVersion);

/**
 * De QUAL livro a ficha é, sem chutar: devolve "afty" ou "player" quando o
 * `rulesVersion` gravado é um dos daqui, e `null` quando não é (a ficha do
 * Grimório 2.5.2, que grava "2.5.2", e a que nem tem o campo).
 *
 * ⚠ É O CONTRÁRIO DO `sistemaDaFicha` ACIMA, E OS DOIS PRECISAM EXISTIR.
 * O `sistemaDaFicha` responde "com que régua eu derivo esta ficha", e por isso
 * cai no padrão em vez de quebrar: quem pergunta já sabe que a ficha é daqui.
 * Este responde "esta ficha é daqui?", que é pergunta de FRONTEIRA, e nela o
 * padrão seria a resposta errada: uma ficha da 2.5.2 voltaria "afty" e entraria
 * no motor errado calada.
 *
 * Nasceu em 2026-09-12, de um erro em produção. Uma ficha do Afty importada no
 * Grimório público abria no painel de combate da 2.5.2, que lê `treinamentos`
 * como LISTA enquanto aqui ele é MAPA, e estourava em
 * `collectAutomationEntities`. Desde 2026-10-03 a porta vale nas três rotas, e
 * o /Afty e o /Player também se recusam um ao outro. Ver o bloco "A FRONTEIRA
 * ENTRE OS DOIS LIVROS" em src/App.jsx.
 */
export const sistemaGravado = (ficha) =>
  SISTEMA_IDS.includes(ficha?.rulesVersion) ? ficha.rulesVersion : null;

/** O registro completo, e não só o id. */
export const getSistema = (valor) => SISTEMAS[normalizaSistema(valor)];

export const ehPlayer = (valor) => normalizaSistema(valor) === "player";

/**
 * Sufixo das chaves de localStorage daquele sistema.
 *
 * ⚠ O Afty devolve `_afty`, que é o pedaço que as chaves já gravadas desde
 * 2026-07-15 usam. Mudar o formato apagaria o grimório de quem já usa, então o
 * Player nasce seguindo o mesmo molde em vez de o molde mudar para os dois.
 */
export const sufixoDeChave = (valor) => `_${normalizaSistema(valor)}`;

/**
 * As palavras com que a tela fala da ficha, com a concordância certa.
 *
 * ⚠ "Personagem" é MASCULINO e "criatura" é feminino, então trocar só o
 * substantivo deixa a frase torta ("Esta personagem", "Nova Personagem"). Quem
 * escreve a frase passa as duas formas a `g(masculino, feminino)`, e o gênero
 * sai do `artigo` do registro acima, e não de um `if` por tela.
 *
 * Nasceu em 2026-09-10, quando o autor achou "Editar Criatura" no /Player e
 * pediu a varredura dos restos de criatura na Ficha de Player.
 */
export function palavrasDoSistema(valor) {
  /* "ficha" é a palavra neutra da lista que mistura os dois tipos (a rota
     /EraDeOuro). Não é um sistema: ninguém grava "ficha" em `rulesVersion`. */
  if (valor === "ficha") {
    return { nome: "ficha", Nome: "Ficha", plural: "fichas", Plural: "Fichas", g: (_masculino, femininoForma) => femininoForma };
  }
  const s = getSistema(valor);
  const feminino = s.artigo === "a";
  const maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  return {
    nome: s.substantivo,
    Nome: maiuscula(s.substantivo),
    plural: s.substantivoPlural,
    Plural: maiuscula(s.substantivoPlural),
    g: (masculino, femininoForma) => (feminino ? femininoForma : masculino),
  };
}

/**
 * Os textos da lista de fichas (o Dashboard da 2.5.2) na língua de um sistema.
 *
 * ⚠ O DASHBOARD É DA 2.5.2 e fica em `src/components/`. Ele ganhou uma prop
 * opcional `vocab` com o texto de sempre como padrão (autor, 2026-09-10: "Uma
 * prop opcional"), no molde do `titulo` e do `showSystemView` de 2026-09-09. O
 * texto do jogador mora AQUI, e não lá, para a 2.5.2 não saber que existe
 * "personagem": quem escolhe passá-lo é o `src/App.jsx`, que lê a rota.
 *
 * A contagem usa singular e plural de verdade ("1 personagem", "3
 * personagens"), porque "personagem(ns)" é o que o "(s)" viraria, e o molde da
 * 2.5.2 não tem por que ser copiado junto com a palavra.
 */
export function vocabularioDoDashboard(valor) {
  const p = palavrasDoSistema(valor);
  const quantos = (n) => `${n} ${n === 1 ? p.nome : p.plural}`;
  return {
    todas: `${p.g("Todos os", "Todas as")} ${p.Plural}`,
    contagem: quantos,
    itens: p.plural,
    nova: `${p.g("Novo", "Nova")} ${p.Nome}`,
    criarNova: `Criar ${p.g("novo", "nova")} ${p.nome}`,
    criar: `Criar ${p.nome}`,
    exportarVista: `Exportar ${p.plural} da visualização atual`,
    exportarTitulo: `Exportar ${p.Plural}`,
    importarTitulo: `Importar ${p.Plural}`,
    arquivo: `${p.plural}_${p.g("exportados", "exportadas")}`,
    selecionadas: (sel, total) => `${sel} de ${total} ${p.g("selecionado(s)", "selecionada(s)")}`,
    importadas: (n) => `${quantos(n)} ${n === 1 ? p.g("importado", "importada") : p.g("importados", "importadas")} com sucesso.`,
    buscar: `Buscar ${p.plural}`,
    nenhumaBusca: `${p.g("Nenhum", "Nenhuma")} ${p.nome} combina com sua busca.`,
    removida: `será ${p.g("removido", "removida")} permanentemente.`,
    removidas: (n) => `${quantos(n)} ${n === 1 ? "será" : "serão"} ${n === 1 ? p.g("removido", "removida") : p.g("removidos", "removidas")} permanentemente.`,
  };
}

/* ============================================================ */
/* DIVERGÊNCIAS CONHECIDAS                                       */
/* ============================================================ */

/**
 * Toda regra que o repositório JÁ SABE que muda entre criatura e jogador.
 *
 * ⚠ Isto é DADO, e não comentário, porque comentário envelhece calado. É o
 * mesmo problema que o requisito `nota` tem (ver `docs/afty-status.md`): a
 * anotação de "quando o sistema X nascer, revisar aqui" nunca avisa ninguém no
 * dia em que X nasce. Hoje X nasceu.
 *
 * Cada entrada carrega a CITAÇÃO de onde a divergência está escrita, porque
 * todas as quatro já estavam no código antes de existir rota de Player, e
 * nenhuma delas foi inventada aqui.
 *
 *   id       chave lida por `regraDo`
 *   tipo     "regra" muda NÚMERO, "tela" muda só layout
 *   onde     arquivo em que a divergência está anotada
 *   fonte    o texto que a declara, verbatim do comentário original
 *   afty     o que vale na ficha de criatura
 *   player   o que vale na ficha de jogador
 *   ativa    se o código JÁ desvia. Falso enquanto o autor não fechar a regra
 *
 * ⚠ `ativa: false` significa que os DOIS lados usam o ramo `afty`. É o que faz
 * o `/Player` ser hoje um clone exato, e é medido por assert.
 */
export const DIVERGENCIAS = [
  {
    /* A Guarda Inabalável é mecânica de PATAMAR, e o jogador não tem Patamar.
       Autor, 2026-08-30: "deixam de existir na ficha de jogador, sem aparecer
       nem como zero".

       ⚠ O "nem como zero" é a metade que muda código. A Guarda já vale 0 fora de
       Calamidade e Beyond, então bastaria o Patamar sumir para o número ficar
       certo. O que o autor pediu é que a LINHA suma: um zero sem dono na tela é
       ruído, e é a mesma regra da quarta célula do Domínio Simples.

       ⚠ ERA `guardaEresistenciaParcial` até 2026-09-21, quando a Resistência
       Parcial saiu do Afty nos dois sistemas. A citação do autor abaixo fica
       como foi dita. */
    id: "guardaInabalavel",
    tipo: "regra",
    onde: "afty-derive.js, bloco Guarda Inabalável",
    fonte: "E Guarda, Resistências Parcial e etc deixam de existir na ficha de jogador, sem aparecer nem como zero. (autor, 2026-08-30)",
    afty: "Guarda por Patamar",
    player: "não existe, e não aparece nem zerada, salvo com o interruptor Guarda Alta do Addon Ascendendo Além dos Céus",
    ativa: true,
  },
  {
    /* ⚠ ESTA ENTRADA EXISTE PORQUE O CAMPO SÓ TINHA SUMIDO DA TELA. O
       `pvPePorEspecializacao` tirou Tipo e Patamar do formulário em 2026-08-30,
       e o comentário do builder afirmava que "no jogador nada mais os consulta".
       Não era verdade: `core.patamar` continuava sendo lido por DOIS pontos que
       produzem número, sem passar por divergência nenhuma.

         contadorHabilidades(bt, patamar)   o contador da aba Habilidades
         resolveDano(..., { patamar })      o coeficiente e a face do dado

       Medido antes do conserto, num jogador de nível 20: o contador ia de 12
       para 18 só por haver `patamar: "beyond"` gravado no JSON. E o caminho para
       uma ficha assim existe, porque importar um JSON sem `rulesVersion` dentro
       do /Player grava `rulesVersion: "player"` e preserva o `core.patamar` que
       veio junto (useCreatureStorage.js, `c.rulesVersion ?? defaultRulesVersion`).

       ⚠ O CONSERTO É NA DEFINIÇÃO, e não em cada leitor. O `patamar` vira
       "comum" logo onde ele nasce no deriveAfty, então todo leitor presente e
       futuro pega o valor neutro sem precisar lembrar da regra. Guardar leitor
       por leitor é o que produziu este bug: dois dos cinco foram esquecidos.

       ⚠ "comum" e não `null`: ele é o valor NEUTRO das fórmulas (nenhum bônus de
       contador, multiplicador de PV 1, coeficiente de dano 2/1), e um `null`
       quebraria os leitores que indexam tabela por patamar. Quem o autor pediu
       para não aparecer "nem como zero" é a Guarda, e ela segue devolvendo
       `null` pela divergência dela. */
    id: "patamarDoJogador",
    tipo: "regra",
    onde: "afty-derive.js, a definição de `patamar`",
    fonte: "Não existe PATAMAR para Jogadores, isso é algo exclusivo de criaturas que será removido de Jogador. (autor, 2026-08-31)",
    afty: "Comum, Desafio, Calamidade ou Beyond, escolhido na ficha",
    player: "não existe, e toda fórmula lê o valor neutro",
    ativa: true,
  },
  {
    /* Autor, 2026-08-30: "Começa em 0. E é recebida por Itens, Especializações,
       Aptidões e outras fontes." Ou seja, o jogador não perde a RD: ele perde a
       BASE dela. Os canais `rdGeral`, `rdEspecifico` e o bônus de equipamento
       continuam somando normalmente, e é por isso que esta divergência mexe só
       na base e não no total. */
    /* ⚠ ELA SE MORDERIA NO JOGADOR, e é o que a torna divergência e não gosto.
       A tabela de grau do livro dele CONCEDE encantamentos ("Terceiro: Recebe um
       Encantamento"), então cobrar o grau por usar o que o grau deu tira com uma
       mão o que a outra entregou: um Escudo Pesado de Primeiro Grau, que o livro
       diz dar RD 4 e três encantamentos, ficava com RD 1 ao usar os três.

       Na criatura a regra fica, porque lá ela nasceu como PREÇO, com a
       justificativa escrita de que "encantamento não é recomendado para
       criatura". */
    id: "reducaoDeGrau",
    tipo: "regra",
    onde: "afty-equipamentos.js, resolveFerramenta, o rankCalculo",
    fonte: "A Redução de Grau por Encantamento não funciona igual para Player. Jogador não perde Bônus Numérico ou qualquer bônus por pegar Encantamentos. (autor, 2026-09-01)",
    afty: "cada encantamento comprado desce um degrau do grau de cálculo",
    player: "o grau de cálculo é o grau real, e encantamento não cobra nada",
    ativa: true,
  },
  {
    /* ⚠ O JOGADOR GANHA DANO FIXO PELO GRAU, e é escada própria: o rank, de 1 a
       5. A da criatura é outra (4, 8, 12, 16, 20, em DANO_ADICIONAL_ARMA), e o
       jogador não usava nenhuma das duas até 2026-09-01.

       O ACERTO segue em zero no jogador, e essa metade não mudou: o autor
       nomeou só o Dano Fixo. Ver `danoPorArma`, que é onde o Acerto cai. */
    id: "danoFixoPorGrau",
    tipo: "regra",
    onde: "afty-pericias.js, linhaDeDanoJogador",
    fonte: "Arma de Jogador recebe +1 de Dano Fixo por Grau. Grau Especial = +5 Dano Fixo. Quarto Grau = +1 Dano Fixo. (autor, 2026-09-01)",
    afty: "a tabela DANO_ADICIONAL_ARMA: 4, 8, 12, 16 e 20",
    player: "o rank do grau: 1, 2, 3, 4 e 5",
    ativa: true,
  },
  {
    id: "rdEscudoFisico",
    tipo: "regra",
    onde: "afty-equipamentos.js, o ramo de escudo do resolveEquipamentos, e o pseudo-canal rdEscudo",
    fonte: "1 e 2 no Livro de Jogador é RD Físico. 3. Volte o encantamento Isolante, somente para Jogador. (autor, 2026-08-31)",
    afty: "a RD do escudo, a do grau da Ferramenta e o Reforçado somam na RD Geral",
    player: "as três somam na RD Física, e o encantamento Isolante volta a existir",
    ativa: true,
  },
  {
    /* ⚠ AS TRÊS PARTES SÃO UMA COISA SÓ, e quem prova isso é o Isolante. O texto
       dele diz que "a redução de dano do escudo passa TAMBÉM a ser aplicado a um
       tipo de dano elemental à sua escolha", e foi exatamente por isso que ele
       foi REMOVIDO em 2026-08-01: com a RD do escudo virando Geral, que já cobre
       todo tipo menos alma, ele não tinha o que estender e virou letra morta.

       Pedir o Isolante de volta é, portanto, dizer que a RD do escudo no jogador
       NÃO é Geral. O autor citou nominalmente a tabela de grau e o Reforçado, e a
       RD base do escudo (a coluna 2/2/4/6) vem junto pelo mesmo raciocínio: se
       ela fosse Geral, o Isolante continuaria sem função no jogador e o pedido
       dele não faria sentido.

       Do lado da CRIATURA nada muda: a decisão de 2026-08-01 ("RD Geral, exceto
       Alma") segue valendo lá, e é por isso que isto é divergência e não
       correção. */
    id: "rdBase",
    tipo: "regra",
    onde: "afty-derive.js, blocos RD Geral e RD Específico",
    fonte: "Começa em 0. E é recebida por Itens, Especializações, Aptidões e outras fontes. (autor, 2026-08-30)",
    afty: "base por Tipo, mais equipamento e canais",
    player: "base zero, e todo o valor vem de equipamento, Especialização, Aptidão e canais",
    ativa: true,
  },
  {
    /* O campo Quantidade de PE não existe na ficha de jogador. Ele mexia em duas
       coisas, e as duas mudaram no mesmo dia: o ajuste de PE some com o campo, e
       o +1 Nível de Aptidão saiu dele em AMBOS os sistemas e virou efeito da
       Aptidão Raio Negro. Por isso esta divergência cobre só o ajuste de PE. */
    id: "quantidadeDePE",
    tipo: "regra",
    onde: "afty-derive.js, bloco PE",
    fonte: "Quantidade de PE fica só para criaturas, e só mexe em PE. (autor, 2026-08-30)",
    afty: "ajuste de −ND a +ND conforme a escolha",
    player: "não existe, e o PE fica só na base mais os canais",
    ativa: true,
  },
  {
    id: "raioNegroPeloKokusen",
    tipo: "regra",
    onde: "afty-efeitos.js, coletarEfeitosAptidao",
    fonte: "Após usar o kokusen pela primeira vez [...] (Livro p.192). Sem a Aptidão, metade do PE pela Regra Geral. (autor, 2026-11-27)",
    afty: "a Aptidão dá +ND de PE e 1 ponto de Nível de Aptidão assim que é pega",
    player: "só depois da marca Primeiro Kokusen: com a Aptidão +Nível de PE e +1 em Aura, sem ela metade do Nível de PE",
    ativa: true,
  },
  {
    /* LIGADA em 2026-08-30, com a tabela do livro em mão. Ela é a MAIOR das
       divergências, e carrega quatro coisas de uma vez:

         PV     base da classe inicial, mais `pvPorNivel` de cada nível
         PE     `pePorNivel` de cada nível, e o Mod. de Técnica UMA ÚNICA VEZ
         Alma   igual ao PV, e o canal `almaMax` soma em pontos e não em porcento
         Patamar  multiplicador de PV vira 1, porque o jogador não tem Patamar

       ⚠ A CLASSE INICIAL É A PRIMEIRA DA LISTA (autor, 2026-08-30, escolhendo
       entre marca explícita e maior nível). Só ela paga o `pvPrimeiro`. Reordenar
       a lista muda o PV, e o autor sabe: foi a opção que ele escolheu, contra
       uma marca própria na ficha.

       ⚠ A Alma entra AQUI e não em divergência própria, porque "Máximo de Alma
       igual ao PV" faz das duas uma conta só. Separá-las daria duas divergências
       que nunca podem estar em estados diferentes.

       ⚠ A METADE DA ALMA PODE SER DESFEITA POR ADDON (2026-10-12): o verbo
       `regrasAfty.almaComoAfty` devolve ao jogador a Alma da criatura, e o PV
       por Classe fica. Quem pergunta o regime lê `almaPilha` no derivado.

       ⚠ DESDE 2026-11-09 A CRIATURA TAMBÉM SEGUE O LIVRO: a Alma dela é igual ao PV, como a do
       jogador, e a porcentagem sobre 100 virou o Addon `alma-do-afty`. Toda ficha de criatura que
       já existia ganha o Addon JÁ LIGADO (`afty-alma-regime.js`), então o número dela não mudou. */
    id: "pvPePorEspecializacao",
    tipo: "regra",
    onde: "afty-derive.js, blocos HP, PE e Alma; ficha/ficha-sessao.js, os verbos da Alma",
    fonte: "PV e PE saem da Especialização. O valor de Integridade da Alma de um personagem é igual ao seu máximo de Pontos de Vida. Vida Máxima de Jogador é igual a Alma Atual, e Dano na Alma também é Dano na Vida. (autor e livro, 2026-08-30 e 2026-09-18)",
    afty: "base e por nível vêm do Tipo, com multiplicador de Patamar, e a Alma é igual ao PV (a porcentagem sobre 100 é o Addon Alma do Grimório Afty, já ligado nas fichas antigas)",
    player: "base da classe inicial mais o valor por nível de cada classe, a Alma é uma pilha do tamanho do PV, e o PV máximo segue a Alma corrente",
    ativa: true,
  },
  {
    /* Os quatro "valores adicionais" do livro do jogador, verbatim:

       "Defesa = 10 + Modificador de Destreza + Metade do seu Nível + Outros Bônus"
       "Iniciativa = Modificador de Destreza + Outros Bônus"
       "todo personagem inicia com 9 metros de Deslocamento de Caminhada"
       CD (de afty-schema.js, texto do livro já no repositório):
         "10 + metade do nível + mod de um atributo + BT + outros"

       ⚠ CADA UM PERDE UMA COISA DIFERENTE, e por isso são uma divergência só e
       não quatro: as quatro fórmulas trocam a escala por Tipo pela metade do
       nível, e o que sobra é a lista do que cada uma deixa cair.

         Defesa        perde a escala por Tipo E a Maestria
         CD            perde a escala por Tipo, e MANTÉM a Maestria (o BT)
         Iniciativa    perde o `metade da Maestria` que a criatura soma
         Deslocamento  perde o `maior(ModFor, ModDes) × 1,5` da criatura

       ⚠ A Atenção NÃO entra: "10 + bônus na perícia Percepção" é o que a
       criatura já faz, então ela é a única dos cinco que não diverge. */
    id: "valoresAdicionais",
    tipo: "regra",
    onde: "afty-derive.js, blocos Defesa, CD, Iniciativa e Movimento",
    fonte: "Defesa = 10 + Modificador de Destreza + Metade do seu Nível + Outros Bônus. Iniciativa = Modificador de Destreza + Outros Bônus. Por padrão, todo personagem inicia com 9 metros de Deslocamento de Caminhada. (livro, 2026-08-30)",
    afty: "escala por Tipo mais Maestria, e o Deslocamento soma o maior modificador físico",
    player: "metade do nível, e o Deslocamento é 9 puro",
    ativa: true,
  },
  {
    /* O REQUISITO DE ATRIBUTO DA MULTICLASSE (2026-10-07, achado P01). O livro do
       jogador manda atender o requisito da Especialização nova para entrar nela,
       e o catálogo sempre o declarou (`caracteristicas.multiclasse`) sem ninguém
       ler. Na criatura do mestre a multiclasse já segue outra régua (o ND, e a
       terceira classe só no 31), e se o requisito vale lá é pergunta ao autor em
       docs/a-fazer.md: até a resposta, o Afty continua como era. */
    id: "requisitoMulticlasse",
    tipo: "regra",
    onde: "afty-especializacoes.js, multiclassesSemRequisito e faltaRequisitoMulticlasse",
    fonte: "Livro de Regras 2.5.2, página 47: você deve atender os requisitos para Multiclasse especificados nas características da outra especialização",
    afty: "não cobrado (aguarda o autor)",
    player: "a Especialização nova só entra com o atributo do requisito no valor permanente, e a ficha que já a tem sem ele recebe aviso",
    ativa: true,
  },
  {
    /* ⚠ O AFTY É QUE DIVERGE DO LIVRO AQUI, e não o contrário. O cabeçalho de
       `afty-habilidades.js` diz isso desde sempre: "No livro as Bases são de
       graça; no Afty elas são escolhidas, igual às por Nível." A ficha de
       jogador só devolve a regra do livro.

       O mecanismo já existia inteiro: a marca `automatica: true` concede a Base
       ao alcançar o nível na Especialização, sem escolha e sem gastar orçamento,
       e o autor vinha liberando uma a uma desde 2026-08-10. São NOVE hoje. No
       jogador, todas as 37 passam a valer assim, então 28 mudam de
       comportamento.

       ⚠ O orçamento não muda de tamanho, muda de dono: as Bases deixam de comer
       vagas da Habilidade Geral Especialização, e sobra tudo para as por Nível e
       os Talentos, que dividem o mesmo caixa. */
    id: "basesAutomaticas",
    tipo: "regra",
    onde: "afty-habilidades.js, habilidadesConcedidasPelasEspecializacoes",
    fonte: "As Habilidades Base na Ficha de Jogador são recebidas automaticamente ao chegar no Nível da Especialização. (autor, 2026-08-30)",
    afty: "escolhidas e pagas com o orçamento, menos as nove marcadas automáticas",
    player: "as 37 concedidas ao alcançar o nível, sem escolha e sem gastar orçamento",
    ativa: true,
  },
  {
    /* ⚠ NO AFTY O ORÇAMENTO NÃO VEM DO NÍVEL, e no jogador vem. Desde 2026-07-27
       a única fonte de vaga de Habilidade de Especialização é a Habilidade Geral
       Especialização, e sem pegá-la o orçamento é zero em qualquer ND. Na ficha
       de jogador não existe Habilidade Geral nenhuma, então a fonte volta a ser
       o nível, como no livro.

       ⚠ 1 POR NÍVEL A PARTIR DO SEGUNDO DE CADA CLASSE, e o desconto é POR
       CLASSE. Lutador 2 com Conjurador 2 rende 2, e não 3: cada classe perde o
       primeiro nível dela. Foi o exemplo do autor.

       O canal `vagasHabilidade` continua somando por cima nos dois sistemas: ele
       é como outras fontes (Talento Natural, Addons) dão vaga, e nada disso
       depende da Geral. */
    id: "vagasPorNivelDeClasse",
    tipo: "regra",
    onde: "afty-derive.js, vagasHabilidade",
    fonte: "Especialização você recebe 1 por Nível a partir do Segundo Nível da Classe. Se eu fizer Multiclasse, o primeiro Nível da Multiclasse eu não recebo inclusive. (autor, 2026-08-30)",
    afty: "só a Habilidade Geral Especialização dá vaga, e o ND não dá nenhuma",
    player: "1 por nível a partir do segundo de cada Classe",
    ativa: true,
  },
  {
    /* ⚠ NÃO É SÓ A ABA QUE SOME. As cinco Habilidades Gerais concedem coisas
       (vaga de Especialização, vaga de Aptidão, Focos de Treinamento, e o
       destravamento das Melhorias Superiores e das Lendárias), então tirá-las do
       jogador tira tudo isso junto. A vaga de Especialização já tem substituto
       nomeado pelo autor (`vagasPorNivelDeClasse`), e as outras quatro são
       questão aberta anotada em docs/afty-status.md. */
    id: "habilidadesGerais",
    tipo: "regra",
    onde: "AftyCreatureBuilder.jsx (card das Gerais) e afty-derive.js (resolveGerais)",
    fonte: "não existe na Ficha de Jogador a aba \"Habilidades Gerais\" (autor, 2026-08-30)",
    afty: "cinco Gerais, com contador único dividido com os Feitiços",
    player: "não existem, e o contador fica só para os Feitiços",
    ativa: true,
  },
  {
    /* No Afty as duas trilhas de nível 21+ exigem a Habilidade Geral
       correspondente ALÉM do ND. Sem Gerais na ficha de jogador, sobra só o ND,
       que é o que o autor pediu: "libera automaticamente Nível 21 e 22, sem
       precisar do botão para ativar. Seguindo a mesma regra atual."

       ⚠ NÃO PRECISOU DE CÓDIGO NOVO no resolvedor: `avaliarAcessoAltoNivel` já
       trata `destravado` ausente como "os dois abertos". Basta o jogador não
       passar o objeto. O comentário lá dizia isso desde que a trava nasceu. */
    id: "altoNivelSemGeral",
    tipo: "regra",
    onde: "afty-derive.js, chamada de resolveAltoNivel",
    fonte: "Melhoria Superior e Habilidade Lendaria libera automaticamente Nível 21 e 22, sem precisar do botão para ativar. Seguindo a mesma regra atual. (autor, 2026-08-30)",
    afty: "ND 21 e 22 mais a Habilidade Geral correspondente",
    player: "só o ND 21 e 22",
    ativa: true,
  },
  {
    /* ⚠ O ORÇAMENTO DE FOCOS DEIXA DE SER FÓRMULA E VIRA CAMPO. Autor,
       2026-08-30: "para jogador o Número é LIVRE ao invés de uma caixa
       selecionável. É o mestre que decide quando um Personagem de Jogador ganha
       Focos de Interlúdios, e não algo mecânico."

       É a única divergência do sistema em que o jogador tem MENOS automação de
       propósito: o número passa a ser digitado, e nenhuma fórmula o calcula. O
       canal `focos` continua somando por cima, para um Addon ou uma habilidade
       ainda poder conceder Foco. */
    id: "focosLivres",
    tipo: "regra",
    onde: "afty-derive.js, focosTotais",
    fonte: "E Treinamentos, para jogador o Número é LIVRE ao invés de uma caixa selecionavel. (autor, 2026-08-30)",
    afty: "ND mais os canais",
    player: "número digitado na ficha, mais os canais",
    ativa: true,
  },
  {
    /* ⚠ NO JOGADOR OS TRÊS TESTES USAM A MESMA ESCALA, e é a metade do nível.
       Verbatim do livro, uma fórmula por tipo, e as três dizem a mesma coisa:

         "Bônus de Perícia = Modificador do Atributo Chave da Perícia + Metade do
          Nível do Personagem + Bônus de Treinamento (se treinado) + Outros"
         "Ataque Corpo a Corpo = d20 + modificador de Força (ou Destreza, caso
          tenha o traço Fineza) + metade do nível do personagem + bônus de
          treinamento (se treinado) + outros bônus – penalidades"
         "Teste de Resistência de Astúcia = d20 + modificador de Inteligência +
          metade do nível do personagem + bônus de treinamento (se treinado)"

       Na criatura são TRÊS escalas diferentes, e isso é a planilha do autor de
       2026-07-27: o TR usa a escala por Tipo (a mesma da CD e da Defesa), a
       Jogada de Ataque usa `INT(ND/1,5)` para todo Tipo, e só a Perícia já
       usava a metade do nível.

       ⚠ A PERÍCIA JÁ ESTAVA CERTA, e o comentário do `resolveTestes` dizia que
       isso era provisório: "Perícias seguem em metade do ND, que é a fórmula do
       JOGADOR no livro. PENDENTE: as outras duas tinham fórmula própria da
       criatura, então esta provavelmente também tem. Perguntado, sem resposta
       ainda." A resposta chegou pelo outro lado: a Perícia da criatura é que
       pode estar errada, e segue como está até o autor dizer. */
    id: "escalaDosTestes",
    tipo: "regra",
    onde: "afty-pericias.js, resolveTestes",
    fonte: "metade do nível do personagem (livro do jogador, nas três fórmulas: Perícia, Jogada de Ataque e Teste de Resistência)",
    afty: "TR pela escala do Tipo, Ataque por Nível ÷ 1,5, e Perícia por metade do nível",
    player: "os três por metade do nível",
    ativa: true,
  },
  {
    /* ⚠ O LIVRO É EXPLÍCITO, e em caixa alta: "TESTES DE RESISTÊNCIA NÃO PODEM
       SER ESCOLHIDOS DE FORMA LIVRE, SENDO RECEBIDO POR ESPECIALIZAÇÃO,
       TALENTOS E OUTRAS FONTES. TESTES DE RESISTÊNCIAS NÃO SÃO PERICIAS E NÃO
       RECEBEM BÔNUS QUE AFETAM PERICIAS. E não contam para o Limite de Pericias."

       São três regras numa frase, e as três divergem da criatura, onde "Perícias
       E Testes de Resistência gastam deste mesmo caixa" (autor, 2026-07-27).

       ⚠ UM ADDON DESFAZ A DIVERGÊNCIA (2026-10-25): o verbo
       `regrasAfty.trNoLimiteDePericias` põe o TR no caixa do jogador, e a ficha
       passa a se comportar como a da criatura. Quem pergunta é o
       `resolveTestes`, pelo `ctx.trNoLimite`. */
    id: "trForaDoOrcamento",
    tipo: "regra",
    onde: "afty-pericias.js, resolveTestes",
    fonte: "TESTES DE RESISTÊNCIA NÃO PODEM SER ESCOLHIDOS DE FORMA LIVRE [...] E não contam para o Limite de Pericias. (livro do jogador)",
    afty: "TR e Perícia gastam o mesmo orçamento, e o TR é escolhido na aba",
    player: "o TR não gasta orçamento e não é escolhido, vem da Especialização e de outras fontes",
    ativa: true,
  },
  {
    /* ⚠ A HABILIDADE SAIU DA CRIATURA E VOLTOU NO JOGADOR. O autor removeu
       "Teste de Resistência Mestre" das seis classes em 2026-07-27, antes de a
       Ficha de Player existir, e decidiu em 2026-09-23 que ela volta só no
       jogador, só para a Classe inicial (a única que concede TR, ver
       `pacoteDaClasseInicial`). Quem sabe qual TR sobe é o pacote, e por isso o
       dado mora em `caracteristicas.resistencias.mestre`, e não no catálogo de
       Habilidades. */
    id: "trMestreDoJogador",
    tipo: "regra",
    onde: "afty-especializacoes.js (resistenciasDaClasse) e afty-pericias.js (resolveTestes)",
    fonte: "No nível 9, você recebe a habilidade Teste de Resistência Mestre: Você se torna treinado em um segundo teste de resistência e mestre no concedido pela sua especialização. (livro do jogador; volta só no jogador, autor, 2026-09-23)",
    afty: "não existe: a habilidade foi removida das seis classes em 2026-07-27",
    player: "no nível 9 da Classe inicial, o TR dela vira Mestre e um segundo TR à escolha vira treinado (o Restringido fica Mestre nos dois, sem segundo)",
    ativa: true,
  },
  {
    /* O Grimório Afty prolonga os Níveis de Aptidão depois do ND 20. A Ficha de
       Player segue a tabela do livro: o último marco que concede pontos por
       nível é o 20. Bônus de Habilidades, Treinamentos e Addons continuam valendo
       nos dois sistemas, pois entram pelo canal `pontosAptidao`.

       Um Addon pode devolver a progressão ao jogador de duas maneiras: `aptidaoApos20`
       (1 a cada 2 níveis, a do Grimório Afty) ou `aptidaoPorAvancoDeBt` (1 por avanço
       de Bônus de Treinamento acima de 6, no 21, 26, 31...). A segunda vence. Nenhuma
       das duas muda a criatura, que já tem a dela. */
    id: "aptidaoApos20",
    tipo: "regra",
    onde: "afty-derive.js, orçamento e fontes de Níveis de Aptidão",
    fonte: "Nível 22, 24, 26, 28, 30... não dá ponto na Ficha de Player. Só dão ponto do 2 ao 20; a progressão posterior é exclusiva do Grimório do Afty. (autor, 2026-09-13)",
    afty: "+1 Nível de Aptidão a cada 2 ND depois do 20",
    player: "nenhum ponto por nível depois do 20",
    ativa: true,
  },
  {
    /* ⚠ O NÍVEL DO JOGADOR TRAVA EM 30. Autor, 2026-08-30: "Vai até +8 no Nível
       26. E os Leveis são TRAVADOS em 30. Player só vai até 30."

       ⚠ COM ISSO O BÔNUS DE TREINAMENTO NUNCA DIVERGE. A escada da Maestria é a
       mesma nos dois até o 30 (+2, e +1 nos níveis 5, 9, 13, 17, 21 e 26), e os
       dois degraus que existem só na criatura (9 no ND 31 e 10 no ND 36) ficam
       acima do teto do jogador. Não precisou de divergência de Maestria: o teto
       de nível já resolve.

       ⚠ E O PISO É 1, e não 3. O criador de criatura começa em 3, e o livro do
       jogador descreve o primeiro nível de cada Classe ("No primeiro nível seu
       máximo de vida é 12 + Modificador de Constituição"), então nível 1 tem de
       ser escolhível. */
    id: "tetoDeNivel",
    tipo: "regra",
    onde: "afty-derive.js (nd) e AftyCreatureBuilder.jsx (campo Nível)",
    fonte: "E os Leveis são TRAVADOS em 30. Player só vai até 30. (autor, 2026-08-30)",
    afty: "ND de 3 a infinito (de 1 na Guilda, desde 2026-11-23)",
    player: "Nível de 1 a 30",
    ativa: true,
  },
  {
    id: "terceiraClasse",
    tipo: "regra",
    onde: "afty-especializacoes.js (limite, normalização e níveis), AftyCreatureBuilder.jsx (seleção)",
    fonte: "Eu preciso que você habilite fazer Multiclasse com uma terceira classe na Ficha de Jogador, diferente da ficha de criatura (autor, 2026-09-14). No Grimorio do Afty libera a Terceira Multiclasse para Níveis 31+ (autor, 2026-10-04)",
    afty: "até 2 Especializações no ND 1 a 30, até 3 no ND 31+",
    player: "até 3 Especializações",
    ativa: true,
  },
  {
    /* ⚠ SÓ A CLASSE INICIAL DÁ O PACOTE (autor, 2026-08-30, escolhendo entre dar
       o pacote inteiro, só as livres, ou nada). A segunda Classe entra apenas
       pelos níveis dela, sem treinamento inicial nenhum.

       É a mesma régua de "primeira da lista" que o PV usa, e de propósito: duas
       definições de classe inicial na mesma ficha seriam duas coisas para o
       jogador manter em dia.

       ⚠ O ATRIBUTO DEIXOU DE DIVERGIR em 2026-08-31. O jogador escolhia INT ou
       SAB de forma definitiva e a criatura pegava o maior dos dois. O autor
       igualou os dois lados: *"a quantidade de perícias é o maior modificador
       de atributo entre Inteligência ou Sabedoria e não só Inteligência"*. O
       que ainda diverge nesta linha é só o PACOTE, que a criatura não tem. */
    id: "pacoteDaClasseInicial",
    tipo: "regra",
    onde: "afty-especializacoes.js, pacoteInicialDaFicha",
    fonte: "Nada (autor, 2026-08-30, sobre o que a segunda Classe da multiclasse concede de perícias e TR)",
    afty: "orçamento de 3 + maior mod entre INT e SAB + rank do Grau, e o TR gasta dele",
    player: "o pacote da Classe inicial, mais o maior mod entre INT e SAB",
    ativa: true,
  },
  {
    /* ⚠ A IRMÃ DO PACOTE, PARA EQUIPAMENTO (autor, 2026-09-23). O livro, nas regras
       de Multiclasse: "Ao obter uma nova especialização, você não recebe novos
       treinamentos em perícias nem equipamentos." O pacote de perícias e TR já
       seguia isso, e o treino de ARMA e ESCUDO juntava todas as classes: um
       Conjurador que multiclassava para Combatente ficava treinado em todas as
       armas. Na criatura o treino de ataque é uma marca por tipo, e o de escudo
       segue somando as classes, como sempre foi. */
    id: "treinoDaClasseInicial",
    tipo: "regra",
    onde: "afty-derive.js, o treino de armas e escudos (treinamentosDasEspecializacoes e resolveTreinoEscudo)",
    fonte: "Ao obter uma nova especialização, você não recebe novos treinamentos em perícias nem equipamentos. (livro do jogador, Multiclasse; autor, 2026-09-23)",
    afty: "toda Especialização da ficha treina as armas e os escudos do catálogo dela",
    player: "só a Classe inicial treina armas e escudos",
    ativa: true,
  },
  {
    /* ⚠ O TREINO É POR ARMA, e não por tipo de ataque. Autor, 2026-08-30:
       "Lutador tem Treinamento em Armas Simples. Logo, sempre que usando uma
       Arma Simples ele é considerado como Treinado em Jogadas de Ataque
       Corpo-a-Corpo com Armas Simples."

       Na criatura a ficha tem uma marca por TIPO (corpo, distância,
       amaldiçoado), e ela decide sozinha. No jogador a marca some e quem decide
       é a arma manejada contra o que a Classe treina. O Ataque Amaldiçoado
       continua sempre treinado, porque o livro escreve isso na fórmula dele:
       "bônus de treinamento (você é sempre treinado)".

       ⚠ ARMA FORA DO TREINO CONTINUA UTILIZÁVEL (autor): ela perde o Bônus de
       Treinamento e mais nada, que é o que "se treinado" significa na fórmula.
       Nem penalidade, nem bloqueio de equipar. */
    id: "proficienciaPorArma",
    tipo: "regra",
    onde: "afty-pericias.js, resolveTestes e resolveDano",
    fonte: "sempre que usando uma Arma Simples ele é considerado como Treinado em Jogadas de Ataque Corpo-a-Corpo com Armas Simples (autor, 2026-08-30)",
    afty: "uma marca de treinado por tipo de ataque, escolhida na ficha",
    player: "a arma manejada decide, contra as categorias que a Classe treina",
    ativa: true,
  },
  {
    /* ⚠ O CONTADOR ÚNICO NÃO ERA REGRA DO LIVRO, era consequência das
       Habilidades Gerais. Ele nasceu em 2026-07-26 para as Gerais e os Feitiços
       dividirem um caixa só, e ao nascer SUBSTITUIU a progressão por nível que o
       `totalFeiticos(nd)` implementava. Na ficha de jogador não existe Habilidade
       Geral nenhuma (ver `habilidadesGerais`), então o motivo do caixa único
       desapareceu e a progressão do livro volta.

       ⚠ ORÇAMENTO PRÓPRIO, e não uma parcela do contador (autor, 2026-08-31:
       "Volta para a progressão do livro a de Feitiços e Estilos. Que são
       separadas."). O Feitiço do jogador deixa de disputar caixa com qualquer
       outra coisa.

       ⚠ A CONJURAÇÃO APRIMORADA ENTRA NA FÓRMULA. A segunda metade do texto dela
       ("você passa a receber novos Feitiços em todo nível, ao invés de apenas nos
       níveis pares") estava transcrita em afty-habilidades.js desde sempre e não
       tinha onde cair, porque o contador único tinha apagado os níveis pares. Ela
       é `automatica`, então todo Conjurador a tem a partir do 1° nível.

       ⚠ O ESTILO DAS SOMBRAS TEM A DIVERGÊNCIA DELE, `progressaoDoEstilo` (2026-10-26).
       Até então a progressão própria das Técnicas da Expansão (DA-03, 2026-10-04) era
       igual nos dois sistemas. Hoje só o jogador a tem: ver `tecnicasDaProgressao` em
       afty-estilo-sombras-catalogo.js. A Técnica Marcial tem a sua em
       `progressaoDeTecnicasMarciais`. */
    id: "progressaoDeFeiticos",
    tipo: "regra",
    onde: "afty-feiticos.js, totalFeiticosJogador, e afty-derive.js, orcamentoHabilidades",
    fonte: "todo personagem usuário de energia amaldiçoada, por padrão, inicia com dois Feitiços. Um personagem também obtém novos Feitiços conforme sobe de nível, recebendo um novo Feitiço em todo nível par. Também se recebe um Feitiço adicional no nível 10 e outra no nível 20. (livro do jogador, 2026-08-31)",
    afty: "contador único da aba, dividido com as Habilidades Gerais e com o Estilo",
    player: "orçamento próprio: 2 no início, 1 por nível par, e mais 1 no 10 e no 20",
    ativa: true,
  },
  {
    /* ⚠ O GRAU NÃO SOMA DEFESA NO JOGADOR, e essa é a metade que não estava
       escrita em lugar nenhum. A tabela de grau do livro para UNIFORMES tem uma
       coluna só, "Recebe um Encantamento": ela não tem coluna numérica, ao
       contrário da de escudos ("RD FÍSICO") e da de armas ("Bônus de Arma"). O
       "+1 por grau" nasceu com a régua da criatura, em 2026-08-01, e fica lá.

       Ligar só a coluna e esquecer o grau daria um Robusto de Segundo Grau com
       6 + 3 = 9 de Defesa, e o livro dá 6. */
    id: "defesaUniforme",
    tipo: "regra",
    onde: "afty-equipamentos.js, defesaDaArmadura",
    fonte: "Você não modificou os Uniformes. Ainda está fornecendo +3 de Defesa o Robusto. (autor, 2026-08-31) MODIFICAÇÃO DE UNIFORME / BÔNUS NA DEFESA: Revestimento Leve +2, Revestimento Médio +4, Revestimento Robusto +6, Sob Medida +1. (livro do jogador)",
    afty: "custo da modificação, mais 1 por grau da Ferramenta",
    player: "a coluna Bônus na Defesa da tabela do livro, e o grau não soma nada",
    ativa: true,
  },
  {
    /* ⚠ CONTEÚDO QUE O LIVRO DO JOGADOR NÃO TEM, e que uma mesa devolve com um
       Addon. O autor pediu quatro entradas em sequência em 2026-09-01, e é por
       isso que esta é UMA divergência e não quatro: a regra é a mesma, e o que
       muda de uma para outra é só QUAL entrada. A granularidade mora no
       catálogo (`foraDoJogador: true` na entrada) e na liberação por id.

       ⚠ NENHUMA DELAS VIROU ADDON DE VERDADE, e a razão é medida no Gêmeos: ele
       tem NOVE ganchos no motor presos ao id CRU `"gemeos"` (o painel de Irmão
       Morto, o alcance do Restringido, as Verdadeiras Origens, o limite de pool,
       três variáveis do DSL). Um id de addon nasce com o namespace do pacote,
       viraria `pacote:gemeos` e os nove quebrariam CALADOS. Tirar da LISTA
       resolve o pedido sem tocar em id nenhum.

       ⚠ FICHA QUE JÁ TEM A ENTRADA CONTINUA INTEIRA (decisão do autor). Só o
       SELETOR deixa de oferecer. Sem isso a lista abriria sem a opção gravada e
       a próxima edição trocaria a escolha do personagem por acidente: tirar da
       lista é fechar a PORTA, e não confiscar o que já passou por ela. */
    id: "conteudoSoPorAddon",
    tipo: "regra",
    onde: "afty-addons.js, filtraForaDoJogador, e as quatro listas que o chamam",
    fonte: "Remova a origem Gêmeos da Ficha de Jogador, e deixe ela acessível somente por Addon. / Remova também o \"Treino de Atributo\" da Ficha de Player, deixando ele somente por Addon. / Remova também [2.0] Agilidade no Campo de Batalha da ficha de Player e deixe somente por Addon. / Remova também o Talento \"Alma Livre\" da Ficha de Player e deixe somente por Addon. (autor, 2026-09-01)",
    afty: "as entradas marcadas aparecem nas listas, como qualquer outra",
    player: "fora das listas, e só um Addon que as libere pelo id as reabre",
    ativa: true,
  },
  {
    /* ⚠ A IRMÃ QUE CONFISCA. A `conteudoSoPorAddon` fecha a porta e deixa quem já
       passou por ela ficar. Esta tira o poder de quem JÁ TEM, e por isso muda
       número: a entrada some da ficha resolvida, os efeitos dela somem, e a vaga
       que ela ocupava volta. A marca é `perdeNoJogador: true` na entrada, ao lado
       do `foraDoJogador`, e o Addon que libera pelo id ainda a devolve.

       A primeira é a Versatilidade Extrema (autor, 2026-09-17). */
    id: "perdidoNoJogador",
    tipo: "regra",
    onde: "afty-addons.js (perdidaNoJogador, filtraForaDoJogador) e afty-alto-nivel.js (resolveAltoNivel)",
    fonte: "E remova \"Versatilidade Extrema\" das Habilidades Lendarias de JOGADOR. Quem tinha isso, deve ser REMOVIDO. Isso não era para ter em JOGADOR, qlqr pessoa com isso, precisa PERDER esse poder. (autor, 2026-09-17)",
    afty: "a entrada marcada vale como qualquer outra",
    player: "a entrada marcada some da lista E da ficha que já a tinha, com os efeitos, salvo um Addon que a libere pelo id",
    ativa: true,
  },
  {
    /* As Melhorias Superiores do livro do jogador (autor, 2026-09-17: "Elas são
       diferentes de Jogador para Grimorio"). Sete são iguais, e quatro mudam:
       Classe de Armadura (a Melhoria de Defesa do Afty), Classe de Dificuldade e
       Energia voltam ao valor fixo com a segunda pega menor, e Movimento vira
       6 metros. O texto, o nome e as repetições moram no bloco `jogador` da
       entrada, e os números em `MELHORIA_EFEITOS_JOGADOR`. O id não muda, então
       a escolha gravada vale nos dois lados. */
    id: "melhoriasSuperioresDoJogador",
    tipo: "regra",
    onde: "afty-alto-nivel.js (bloco `jogador` e melhoriaNoSistema) e afty-efeitos-conteudo.js (MELHORIA_EFEITOS_JOGADOR)",
    fonte: "Na Ficha de Jogador, deixe as Melhorias Superiores assim. Elas são diferentes de Jogador para Grimorio. (autor, 2026-09-17), com o texto verbatim das onze",
    afty: "Defesa, Classe de Dificuldade e Energia escalam com a Maestria uma vez só, e Movimento é metade da Maestria × 1,5m",
    player: "Classe de Armadura +3 e +2, Classe de Dificuldade +3 e +2, Energia +6 e +4, e Movimento +6 metros",
    ativa: true,
  },
  {
    /* ⚠ A PASSIVA NÃO CUSTAVA NADA ATÉ AQUI, nos dois sistemas. O tipo
       "passivo" está no schema desde sempre, não tem calculador
       (`calculadorDe` devolve null para ele) e o autor tinha adiado o
       desenvolvimento por escrito em 2026-08-09: *"Os Especiais e Passivos
       deixamos para depois. Com calma."*. Este é o primeiro pedaço dele.

       ⚠ SAI DO MÁXIMO, E NÃO DO GASTO. É a diferença que faz esta entrada não
       ser a `FEITICO_CUSTO_PE`: o Feitiço comum cobra por uso e o pool volta no
       descanso, e a Passiva encolhe o pool enquanto estiver na ficha. Por isso
       ela entra pela conta do PE Máximo em afty-derive.js, e não pelo `custoPE`
       que o Vislumbre Celeste passou a reduzir em 2026-09-09.

       ⚠ E O PE PODE FICAR NEGATIVO (autor, na mesma conversa). O criador mostra
       o número como ele é. A pilha CORRENTE da Ficha Final continua com piso
       zero, porque ela é o que se gasta na mesa e já era aparada assim antes
       desta regra existir. */
    id: "passivaCustaPeMaximo",
    tipo: "regra",
    onde: "afty-feiticos.js, peMaximoDasPassivas, e o PE de afty-derive.js",
    fonte: "Passivas precisam gastar PE Máximo igual ao Dobro do Nível delas. Nível 0 = 0, Nível 1 = 2, Nível 2 = 4, Nível 5 = 10. Para cada passiva, se gasta PE Máximo. (autor, 2026-09-09)",
    afty: "a Passiva não cobra nada, e o PE Máximo ignora o tipo dela",
    player: "cada Passiva tira o dobro do nível dela do PE Máximo, com Técnica Máxima valendo 12",
    ativa: true,
  },
  {
    id: "inventarioSimplificado",
    tipo: "regra",
    onde: "docs/afty-status.md, sessão de 2026-08-01",
    fonte: "A aba de inventário da CRIATURA é simplificada, por decisão. O que sair da ficha de criatura volta na ficha de jogador, e não está sendo apagado do catálogo, só desligado do motor.",
    afty: "inventário simplificado, com o Dano fora da tabela da arma",
    player: "o inventário inteiro do livro do jogador",
    ativa: false,
  },
  {
    /* ⚠ A PRIMEIRA DIVERGÊNCIA LIGADA, e é de TELA, então o assert do clone
       continua verde: ela não toca número nenhum. Pedido direto do autor em
       2026-08-30, junto das mudanças estruturais. */
    id: "abasIdentidade",
    tipo: "tela",
    onde: "AftyCreatureBuilder.jsx, TABS",
    fonte: "De resto, na ficha de jogador junte a parte de Identidade com Informações em uma só. (autor, 2026-08-30)",
    afty: "duas abas, Identidade e Informações",
    player: "uma aba só, Identidade",
    ativa: true,
  },
  {
    /* ⚠ SÓ RÓTULO, e por isso é de TELA: o número é o mesmo `derived.nd` nos
       dois lados. O que muda é como quatro telas o chamam: o cabeçalho da
       Ficha Final, a linha do combatente no Encontro, o Preview do criador e o
       aviso de multiclasse. Todas leem `rotuloDoNivel`, e não um `if` cada.

       ⚠ O Encontro mistura fichas dos dois sistemas na mesma lista, e é por
       isso que o rótulo sai da FICHA de cada linha, e não da rota. */
    id: "rotuloDoNivel",
    tipo: "tela",
    onde: "ficha/AftyFicha.jsx (cabeçalho), encontros/AftyEncontro.jsx (lista de fichas), AftyCreatureBuilder.jsx (Preview e aviso de multiclasse)",
    fonte: "E mude ND para \"Nível\" na Ficha de Player. (autor, 2026-09-10)",
    afty: "ND, o Nível de Desafio da criatura",
    player: "Nível",
    ativa: true,
  },
  {
    /* ⚠ SÓ DE TELA, e o número não se mexe. O Acerto do jogador mora na Arma e no Feitiço (a proficiência é por arma, ver `proficienciaPorArma`),
       então a lista "Jogadas de Ataque" (Corpo a Corpo, A Distância e Amaldiçoado) não informa nada ao jogador, nem no criador nem na Ficha Final.
       `derived.testes.ataques` continua calculado, porque a linha de ataque da arma e o Acerto do Feitiço leem dele. A criatura segue com a lista. */
    id: "jogadasDeAtaqueNaTela",
    tipo: "tela",
    onde: "AftyCreatureBuilder.jsx (aba Perícias), ficha/abas/AbaPericias.jsx, ficha/abas-g2/PericiasG2.jsx e a busca em ficha-conteudo.js",
    fonte: "na Ficha de Player a aba de \"Jogadas de Ataque\" é irrelevante tanto na criação e tanto na Ficha Final. Já que o Acerto fica na Arma ou no Feitiço. Pode remover. (autor, 2026-11-07)",
    afty: "a lista Jogadas de Ataque, com o treino por tipo e a Fineza",
    player: "sem a lista, nem no criador nem na Ficha Final",
    ativa: true,
  },
  {
    /* ⚠ A MARCA DO SISTEMA, só de TELA. O criador do /Player dizia "Editar
       Criatura · Afty" e a aba Cálculos carregava o selo "Afty". O SUBSTANTIVO
       (Criatura, Personagem) não passa por aqui: ele sai de `palavrasDoSistema`,
       que é vocabulário do registro. O que esta entrada decide é se a MARCA
       aparece, e no jogador ela some. */
    id: "marcaDoSistema",
    tipo: "tela",
    onde: "AftyCreatureBuilder.jsx (título do criador e selo das abas)",
    fonte: "Tirar a marca (resposta do autor, 2026-09-10, sobre o \"Editar Criatura · Afty\" do /Player: título sem o \"· Afty\" e abas sem o selo)",
    afty: "título com \"· Afty\" e o selo Afty nas abas próprias do sistema",
    player: "sem a marca: \"Editar Personagem\", e as abas sem selo",
    ativa: true,
  },
  {
    /* ⚠ ERA DE TELA ATÉ 2026-09-16. Até ali o jogador rolava o teste na mesa e
       a ficha só deixava de afirmar a regra da criatura no title. O autor pediu
       lugar para "Quantos Interludios foram gastos. Além de verdadeiramente
       quantas Habilidades ou Feitiços foram ganhos", e isso muda NÚMERO: no
       jogador o Foco gasto é o Interlúdio anotado, e a vaga é o Ganho. Na
       criatura cada pega continua sendo um Interlúdio de sucesso automático,
       que custa o Foco e concede junto. Interlúdio e Foco são a mesma coisa
       (autor, mesma data). */
    id: "interludioComTeste",
    tipo: "regra",
    onde: "afty-treinos-especiais.js (focosDeTreinosEspeciais, progressoTreinoEspecial) e AftyCreatureBuilder.jsx, TreinoEspecialCard",
    fonte: "Caso não consiga completar o treinamento, você mantém os seus sucessos, podendo tentar novamente em outro interlúdio. (Treinamento para Habilidade e Treinamento para Feitiço) + \"No atual momento falta espaço para colocar Quantos Interludios foram gastos. Além de verdadeiramente quantas Habilidades ou Feitiços foram ganhos.\" (autor, 2026-09-16)",
    afty: "Interlúdio que pede teste é sucesso automático: cada pega custa o Foco e concede a vaga",
    player: "Interlúdios gastos, Sucessos guardados e Ganhos anotados à parte, com a CD do teste na linha. O Foco gasto é o Interlúdio, e a vaga é o Ganho",
    ativa: true,
  },
  {
    /* O teto de repetição do Treino Especial. Na criatura ele é `1 + piso(ND /
       vezesACada)`, decisão do autor de 2026-08-18. No jogador vale a escada
       `tetoJogador` do catálogo, que é DADO: a Habilidade para em 2 e o Feitiço
       não tem teto (autor, 2026-09-16, por pergunta com opções). A Aptidão
       segue a Habilidade (autor, 2026-10-04). */
    id: "tetoDeTreinoEspecial",
    tipo: "regra",
    onde: "afty-treinos-especiais.js (maxVezesTreinoEspecial, campo tetoJogador)",
    fonte: "Um personagem pode obter apenas uma habilidade adicional a partir desse treinamento até o 9° nível. A partir do 10° nível, pode obter uma habilidade a mais. (Treinamento para Habilidade) + \"Máximo 2\" e \"Sem teto\" para o Feitiço (autor, 2026-09-16)",
    afty: "1 + 1 a cada 5 ND no Feitiço, e 1 + 1 a cada 10 ND na Habilidade e na Aptidão",
    player: "Habilidade e Aptidão: 1 até o 9° nível e 2 do 10° em diante, para cada treino. Feitiço: sem teto",
    ativa: true,
  },
  {
    /* ⚠ ESTA ENTRADA SE CHAMAVA `danoAtaqueBasico` E ERA PEQUENA DEMAIS. A fonte
       velha vinha de um comentário de creature-schema.js que falava só do Ataque
       Básico ("dano simplificado na criatura"), e o que o autor pediu em
       2026-08-31 troca o modelo de dano INTEIRO do jogador, arma por arma. O
       nome mudou junto para a tabela não prometer menos do que faz.

       O que sai da conta do jogador, e cada um por uma frase do autor:

         coefND × ND        a fórmula da criatura não vale, "não seja o de Criatura"
         escala × mod       idem, o modificador entra plano no fim
         Controle e Leitura "sai do Jogador"
         dano por Grau      "Grau da Arma não fornece +Acerto ou +Dano"
         Acerto por Grau    a mesma frase, e por isso esta divergência mexe nos DOIS

       O que fica: o dado impresso na tabela de equipamentos, movido pelos Níveis
       de Dano, mais o modificador do atributo e os bônus fixos.

       ⚠ O ENCANTAMENTO CONTINUA VALENDO nos dois sistemas. É o GRAU que deixa de
       dar número no jogador, e não a Ferramenta: "Só fornece os Bônus de
       Encantamentos como Potente que aumenta em 1 Dado e etc". Potente segue
       somando dado, Poderosa segue somando 2, e Precisa segue dando +2 de
       Acerto.

       ⚠ O NÍVEL DE DANO TROCA DE SIGNIFICADO, e é a metade mais sutil. Na
       criatura ele soma 1 no ND, só para dano. No jogador ele é um degrau da
       escada de dados (1d4 > 1d6 > 1d8 > 1d10 > 1d12 > 1d12 + 1d4). É o MESMO
       canal `nivelDano`, com os mesmos 22 emissores, lido por duas réguas. */
    id: "danoPorArma",
    tipo: "regra",
    onde: "afty-pericias.js, resolveDano, e afty-niveis-dano.js",
    fonte: "Preciso que o Dano na ficha de jogador não seja o de Criatura. Eles seguem o DANO DA ARMA, assim como está em equipamentos + Modificador de Atributo fixo no final. (autor, 2026-08-31)",
    afty: "fórmula por Nível e Patamar, e o dado da tabela da arma não entra",
    player: "o dado impresso da arma, movido pelos Níveis de Dano, mais o modificador do atributo",
    ativa: true,
  },
  {
    /* ⚠ O POOL DEIXA DE SER UM SÓ NO JOGADOR. Na criatura as sete famílias
       disputam num pool plano (autor, 2026-07-30), e isso segue valendo lá. No
       jogador elas se partem em GRUPOS, e a disputa acontece só dentro do grupo:

         feiticos          Feitiço Passivo, Feitiço Auxiliar, Técnica Marcial
                           (2026-10-27), Novo Estilo das Sombras, Funcionamento
                           Básico e a Segunda Habilidade Única (Addon)
         habilidadeUnica   a primeira Habilidade Única de cada item. Não soma com
                           a de outro item, e soma com todo o resto
         shikigami*        cada família de Invocação no próprio grupo. ASSUNÇÃO,
                           anotada em docs/a-fazer.md: nenhuma emite ainda

       O Funcionamento Básico não estava nas listas do autor. Ele respondeu por
       pergunta no mesmo dia: não acumula, e fica com os Feitiços.

       ⚠ QUEM DECIDE O GRUPO É A FAMÍLIA, e não a fonte: o `grupoJogador` de
       cada uma mora em `FAMILIAS_EXCLUSIVAS` (afty-efeitos.js), e o derive
       carimba o efeito antes da disputa. Ver `carimbarGrupoExclusivo`. */
    id: "poolExclusivo",
    tipo: "regra",
    onde: "afty-efeitos.js, FAMILIAS_EXCLUSIVAS e resolverExclusivos",
    fonte: "Na ficha de Player o Pool é diferente: Feitiços não se acumulam Auxiliares com Passivos. Porém se acumulam com Itens e Invocações e etc. Então: NÃO SE ACUMULAM (Feitiços Passivos; Feitiços Auxiliares; Novo Estilo das Sombras; Técnicas Marciais) SE ACUMULAM COM OS ACIMAS E ENTRE SI (Ações Invocações, Caracteristicas Invocações; Habilidades Únicas de Itens). Primeiro Efeito não se acumula com outros itens. Mas se acumula com Segundo Efeito. (autor, 2026-09-11)",
    afty: "um pool só: Habilidade Única, Feitiços, Estilo, Funcionamento Básico e Invocação disputam entre si, e vale o maior",
    player: "grupos separados: Feitiços, Estilo e Funcionamento Básico disputam entre si, a Habilidade Única disputa só com a de outro item, e os grupos somam",
    ativa: true,
  },
  {
    /* O Desenvolvimento Inesperado do Derivado. Na criatura cada ponto sobe o
       valor e o limite do mesmo atributo, num quadro próprio do card Atributos.
       No jogador o ponto entra livre no contador de Pontos de Nível, e o quadro
       fica só com o +1 de limite por escolha (autor, 2026-10-01, por pergunta
       com opções, a partir do relato "considera como se fosse Inato").

       ⚠ A FICHA SALVA NÃO MIGRA. O mapa `core.origem.desenvolvimento` é o mesmo
       nos dois sistemas, e no jogador ele passa a ser lido como a escolha de
       limite: nada é apagado, o limite fica onde estava, e o +1 de valor volta
       como ponto livre no contador. */
    id: "desenvolvimentoNoNivel",
    tipo: "regra",
    onde: "afty-derive.js (desenvValor e attrNivelExtra) e o card Atributos do criador",
    fonte: "A cada quatro níveis, recebe um ponto de atributo adicional e aumenta em 1 o limite do atributo escolhido. (Derivado) + \"Somar no Pontos de Nível\", com o limite num quadro só de limite (autor, 2026-10-01)",
    afty: "cada ponto sobe +1 no valor e +1 no limite do mesmo atributo, num quadro próprio",
    player: "o ponto entra livre nos Pontos de Nível, e o quadro dá só +1 de limite por escolha",
    ativa: true,
  },
  {
    /* A arma que acerta pelo Ataque Amaldiçoado já usava o Atributo de Técnica
       no ACERTO (o próprio Ataque Amaldiçoado lê o `tecnicaAttr`), e o dano
       seguia o atributo da arma: Força, Destreza ou o maior pela Fineza. Na
       criatura o dano passa a ler o mesmo atributo do acerto.

       ⚠ O ATRIBUTO SAI DA LINHA DO ATAQUE AMALDIÇOADO, e não do `tecnicaAttr`
       lido de novo: acerto e dano não podem ter dois donos para a mesma escolha.

       ⚠ QUEM VENCE QUANDO DUAS REGRAS TROCAM O ATRIBUTO DA MESMA ARMA: o
       atributo próprio da arma criada (`atributoAtaque`) primeiro, depois as
       Técnicas de Combate, e só então o Acerto Amaldiçoado. As Técnicas já
       trocam o acerto por cima do Ataque Amaldiçoado, e o dano segue a mesma
       ordem para os dois lados da linha usarem o mesmo atributo. */
    id: "danoDoAcertoAmaldicoado",
    tipo: "regra",
    onde: "afty-pericias.js, resolveDano, o atributo de cada arma",
    fonte: "Isso é somente na Ficha de Criatura. Quando uma arma usa o Acerto Amaldiçoado, ela também usa o Atributo de Técnica para o Dano. (autor, 2026-10-02)",
    afty: "a arma no Acerto Amaldiçoado usa o Atributo de Técnica no dano",
    player: "o dano segue o atributo da arma (Força, Destreza ou o maior pela Fineza)",
    ativa: true,
  },
  {
    /* O jogador não tem o campo Tipo (`pvPePorEspecializacao`), e o ramo da
       Restrição Celestial dos Gêmeos é decidido pelo Tipo. Sem esta entrada o
       Gêmeo do jogador caía sempre em Feiticeiros, sem controle nenhum na tela
       (relato do autor, 2026-10-12: *"Eu não consigo selecionar RESTRINGIDO em
       Gêmeos. Só Feiticeiros"*). Lido em `tipoDaFicha` (afty-origens.js). */
    id: "gemeoRestringidoPelaCopia",
    tipo: "regra",
    onde: "afty-origens.js, tipoDaFicha",
    fonte: "Na Ficha de Player, o Gêmeo vira Restringido pela cópia do Físico Abençoado nas Verdadeiras Origens. (autor, 2026-10-12)",
    afty: "o Gêmeo é Restringido pelo campo Tipo, como toda criatura",
    player: "o Gêmeo é Restringido se copiou o Físico Abençoado do Restringido nas Verdadeiras Origens, e Feiticeiro se não copiou",
    ativa: true,
  },
  {
    /* ⚠ AS TÉCNICAS MARCIAIS DO RESTRINGIDO (autor, 2026-10-26). O livro dá a
       progressão (p. 124 e 248): 2 no início e mais uma nos níveis ímpares de 3 a
       19. O autor mandou o jogador seguir o livro, sem teto depois do 19, e a
       criatura gastar os mesmos slots que o resto (o contador comum, o mesmo das
       Habilidades Gerais e dos Feitiços). Desenvolver Ideias dá 2 vagas EXCLUSIVAS
       (canal `vagasMarcial`), e elas valem nos dois.

       ⚠ NO JOGADOR O EXCESSO NÃO TRANSBORDA PARA O CONTADOR COMUM, que ali não tem
       outro dono. É a mesma regra do caixa próprio do Feitiço (`progressaoDeFeiticos`):
       o excesso vira aviso. */
    id: "progressaoDeTecnicasMarciais",
    tipo: "regra",
    onde: "afty-tecnicas-marciais.js, tecnicasMarciaisDoJogador, e afty-derive.js, orcamentoHabilidades",
    fonte: "Um restringido começa com 2 técnicas marciais, e recebe mais uma nos níveis 3, 5, 7, 9, 11, 13, 15, 17 e 19. (livro, p. 124) Na ficha de Player igual ao livro, sem parar no 19. Na de Criatura gasta os mesmos slots que o restante, como Especialização, Aptidão, Treinamento. (autor, 2026-10-26)",
    afty: "contador único da aba, dividido com as Habilidades Gerais e os Feitiços",
    player: "orçamento próprio: 2 no início, mais 1 em cada nível ímpar a partir do 3, sem teto",
    ativa: true,
  },
  {
    /* ⚠ O MESMO PEDIDO DO AUTOR (2026-10-26) PARA O NOVO ESTILO DAS SOMBRAS: "O mesmo
       é válido para Novo Estilo das Sombras". Até aqui as Técnicas da Expansão tinham
       progressão própria nos DOIS sistemas (DA-03, 2026-10-04, sem divergência). Agora
       o jogador mantém a progressão e a criatura gasta o contador comum, como as
       `legacy` sempre gastaram.

       ⚠ NA CRIATURA O ESTOURO SÓ DEIXA O CONTADOR VERMELHO. Nenhuma Técnica perde o
       efeito por causa dele, e é isso que separa esta regra da progressão do jogador,
       em que a progressão estourada invalida todas. */
    id: "progressaoDoEstilo",
    tipo: "regra",
    onde: "afty-estilo-sombras.js, resolveEstilos (progressaoPropria), e afty-derive.js, orcamentoHabilidades",
    fonte: "Na ficha de Player igual ao Livro. Na de Criatura gasta os mesmos slots que o restante, como Especialização, Aptidão, Treinamento e etc. O mesmo é válido para Novo Estilo das Sombras. (autor, 2026-10-26)",
    afty: "as Técnicas da Expansão gastam o contador comum, e o estouro só avisa",
    player: "progressão própria: 2 no Nível 4 e +1 a cada três níveis, e a progressão estourada invalida todas",
    ativa: true,
  },
  {
    /* ⚠ NASCEU DE UM FEEDBACK DO LANÇAMENTO (2026-11-23): "como suporte ele adiciona o bônus de conjuração
       aprimorada de especialista em técnica". O bônus de dano entrava em todo Feitiço de Dano sem olhar o
       sistema, e isso é certo só na criatura, onde ele é grátis desde 2026-08-06 (`bonusConjuracaoAprimorada`).
       No jogador ele é da habilidade do Conjurador, e o Suporte o ganhava sem tê-la.

       ⚠ A CÓPIA REMENDADA NÃO CONTA. O Especialista em Estilo herda a Conjuração Aprimorada e a reescreve em
       vagas de Estilo (`remendaHabilidades`): o clone dele tem outro texto e outro efeito, e não soma dano.
       A cópia sem remendo de uma herdeira conta, porque é a mesma habilidade do livro. */
    id: "conjuracaoAprimoradaNoDano",
    tipo: "regra",
    onde: "afty-feiticos.js, bonusConjuracaoAprimorada, e o ctxFeiticos de afty-derive.js",
    fonte: "No primeiro nível você também recebe a habilidade Conjuração Aprimorada: [...] Sempre que utilizar um Feitiço que cause dano, você soma um bônus ao total de dano causado baseado no nível do Feitiço (livro, Especialista em Técnica). Só no Player (autor, 2026-11-23)",
    afty: "toda criatura soma o bônus em todo Feitiço de Dano",
    player: "só soma quem tem a habilidade Conjuração Aprimorada, inclusive o Conjurador em multiclasse",
    ativa: true,
  },
];

const POR_ID = new Map(DIVERGENCIAS.map((d) => [d.id, d]));

/**
 * Qual ramo daquela regra vale para este sistema.
 *
 * Devolve o id do ramo (`"afty"` ou `"player"`), e não o valor da regra: o
 * valor mora no módulo que implementa a fórmula, que é quem sabe calculá-la.
 *
 * ⚠ Divergência desconhecida devolve `"afty"` em vez de quebrar, pela mesma
 * razão que a DSL cai no fallback: um id errado não pode derrubar o criador de
 * fichas inteiro no meio da mesa.
 */
export const regraDo = (sistema, idDivergencia) => {
  const d = POR_ID.get(idDivergencia);
  if (!d || !d.ativa) return "afty";
  return normalizaSistema(sistema);
};

/**
 * Como a tela chama o nível de uma ficha: "ND" na criatura, "Nível" no jogador.
 * É a divergência `rotuloDoNivel` escrita num lugar só, porque são quatro telas
 * e um `if` em cada uma envelheceria em quatro ritmos.
 */
export const rotuloDoNivel = (sistema) => (regraDo(sistema, "rotuloDoNivel") === "player" ? "Nível" : "ND");

/** A lista Jogadas de Ataque aparece? Só na criatura (divergência `jogadasDeAtaqueNaTela`). O derive continua calculando os ataques. */
export const mostraJogadasDeAtaque = (sistema) => regraDo(sistema, "jogadasDeAtaqueNaTela") !== "player";

/** Sanidade do catálogo acima. */
export function validarSistemas() {
  const erros = [];
  const vistos = new Set();
  for (const d of DIVERGENCIAS) {
    if (!d.id) erros.push("Divergência sem id.");
    else if (vistos.has(d.id)) erros.push(`Divergência duplicada: ${d.id}`);
    else vistos.add(d.id);
    if (d.tipo !== "regra" && d.tipo !== "tela") {
      erros.push(`Divergência ${d.id || "?"} com tipo que não é "regra" nem "tela".`);
    }
    for (const campo of ["onde", "fonte", "afty", "player"]) {
      if (typeof d[campo] !== "string" || !d[campo].trim()) {
        erros.push(`Divergência ${d.id || "?"} sem ${campo}.`);
      }
    }
    if (typeof d.ativa !== "boolean") {
      erros.push(`Divergência ${d.id || "?"} com \`ativa\` que não é booleano.`);
    }
  }
  for (const id of SISTEMA_IDS) {
    const s = SISTEMAS[id];
    if (s.id !== id) erros.push(`Sistema ${id} com id interno diferente da chave.`);
    for (const campo of ["label", "substantivo", "substantivoPlural", "rota"]) {
      if (typeof s[campo] !== "string" || !s[campo].trim()) erros.push(`Sistema ${id} sem ${campo}.`);
    }
  }
  return erros;
}
