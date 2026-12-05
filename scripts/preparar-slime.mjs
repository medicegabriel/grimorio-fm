import { readFileSync, writeFileSync } from "node:fs";

// Fonte: texto de homebrew fornecido pelo autor. Não consulta o Livro 2.5.2.
const fonte = readFileSync(process.argv[2], "utf8").replace(/\r\n/g, "\n");
const id = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
const secoes = [...fonte.matchAll(/^(#{1,3}) (.+)\n([\s\S]*?)(?=^#{1,3} |$(?![\s\S]))/gm)];
const texto = (nome) => {
  const secao = secoes.find((s) => s[2] === nome);
  if (!secao) throw new Error(`Seção ausente: ${nome}`);
  return secao[3].replace(/\n---\s*$/, "").trim();
};
const inicio = fonte.indexOf("# Talentos de Origem: Slime");
const fim = fonte.indexOf("# Regras Complementares da Assimilação");
const talentos = secoes.filter((s) => s[1] === "###" && s.index > inicio && s.index < fim).map((s) => {
  const descricao = texto(s[2]);
  const requisitos = [{ tipo: "origem", id: "slime" }];
  const prereq = descricao.match(/\*\*Pré-requisitos?:\*\* (.+)/)?.[1] ?? "";
  for (const nome of ["Forma Monstruosa", "Vigor Monstruoso", "Predação Monstruosa"]) {
    if (prereq.includes(nome)) requisitos.push({ tipo: "talento", id: id(nome) });
  }
  const nivel = prereq.match(/nível (\d+)/i);
  if (nivel) requisitos.push({ tipo: "nd", valor: Number(nivel[1]) });
  if (/assimilação|assimilado|duas armas/.test(prereq)) requisitos.push({ tipo: "nota", texto: prereq });
  const tal = { id: id(s[2]), nome: s[2], grupo: "origem", descricao, requisitos, mesa: true };
  if (s[2] === "Corpo Borrado") tal.maxVezes = 2;
  if (["Carapaça Espinhosa", "Órgão Elemental", "Tentáculos", "Veneno Assimilado"].includes(s[2])) tal.maxVezes = Number.MAX_SAFE_INTEGER;
  if (s[2] === "Forma Monstruosa") tal.resultados = [{ label: "Adaptações Simultâneas", expr: "min(5, piso(nd / 4))" }];
  return tal;
});
if (talentos.length !== 19) throw new Error(`Esperados 19 talentos, encontrados ${talentos.length}`);
// Adendo do autor de 06/11/2026: adaptações são opções de um único talento.
const nomesAdaptacoes = ["Agarrar Aprimorado", "Arma Natural Extra", "Corpo Borrado", "Brutalidade Assimilada", "Carapaça Espinhosa", "Dilacerar", "Divisão Gelatinosa", "Órgão Elemental", "Regeneração Monstruosa", "Tentáculos", "Veneno Assimilado"];
const adaptacoes = talentos.filter((t) => nomesAdaptacoes.includes(t.nome)).map((t) => ({
  id: t.id, nome: t.nome,
  descricao: t.descricao.replace(/\n\n\*\*Pré-requisitos?:\*\*[^\n]+/g, "")
    .replace("Você pode adquirir este talento uma segunda vez", "Você pode selecionar esta adaptação uma segunda vez")
    .replace("Você pode adquirir esse talento outras vezes", "Você pode selecionar esta adaptação outras vezes")
    .replaceAll("Você pode adquirir este talento outras vezes", "Você pode selecionar esta adaptação outras vezes")
    .replace("Você pode adquirir este talento novamente", "Você pode selecionar esta adaptação novamente")
    .replace("cada aquisição adicional", "cada seleção adicional"),
}));
const transformacao = {
  id: "transformacao_monstruosa", nome: "Transformação Monstruosa", grupo: "origem", mesa: true,
  requisitos: [{ tipo: "origem", id: "slime" }, { tipo: "talento", id: "forma_monstruosa" }, { tipo: "nd", valor: 4 }],
  descricao: "Quando utiliza Forma Monstruosa, o Slime pode gastar PE adicionais, somados ao custo da transformação, para incorporar capacidades de criaturas que tenha anteriormente derrotado e devorado.\n\nPara ter acesso a uma adaptação, o personagem deve ter assimilado uma criatura que possua aquela capacidade em sua ficha. A critério do Narrador, características biologicamente semelhantes podem satisfazer esse requisito.\n\nO personagem adquire Transformação Monstruosa uma única vez como Talento de Origem. Todas as opções abaixo fazem parte deste talento e não exigem aquisição individual. Assimilar desbloqueia a opção, mas não a ativa automaticamente. As adaptações são escolhidas durante a ativação de Forma Monstruosa, somando seus custos em PE.\n\n" + adaptacoes.map((a) => `### ${a.nome}\n\n${a.descricao}`).join("\n\n"),
  // Marca capacidades assimiladas, sem repetivel, que cobraria novas vagas.
  escolha: { label: "Adaptações Assimiladas", niveis: adaptacoes.map(() => 4), opcoes: adaptacoes },
};
const indice = talentos.findIndex((t) => t.nome === nomesAdaptacoes[0]);
talentos.splice(indice, adaptacoes.length, transformacao);
const forma = talentos.find((t) => t.id === "forma_monstruosa");
delete forma.resultados;
forma.descricao = forma.descricao.slice(0, forma.descricao.indexOf("Além disso,"))
  + "Durante a ativação, o talento Transformação Monstruosa permite incorporar adaptações desbloqueadas pela Coleção Biológica, pagando seus custos adicionais em PE.\n\n**Pré-requisito:** Slime, nível 4.";
const ajustarAssimilacao = (s) => s
  .replace("as características que poderão ser desenvolvidas por meio dos seus Talentos de Origem", "as características que poderão ser utilizadas por meio de Transformação Monstruosa")
  .replace("Para reproduzir capacidades especiais, você deverá possuir os talentos correspondentes, respeitando seus pré-requisitos.", "Para incorporar adaptações assimiladas durante Forma Monstruosa, você deverá possuir o talento Transformação Monstruosa. Não é necessário adquirir um talento por adaptação.")
  .replace("As adaptações capazes de produzir efeitos mecânicos dependem dos Talentos de Origem correspondentes.", "As adaptações capazes de produzir efeitos mecânicos dependem de Transformação Monstruosa e da assimilação de uma criatura compatível.");
const funcionamento = [
  "Seu corpo assimila a matéria de outras criaturas, preservando suas aparências e características biológicas. Como uma **ação completa**, você pode absorver os restos de uma criatura corpórea derrotada, desde que estejam acessíveis e haja matéria suficiente.",
  "**Coleção Biológica**\nCada criatura devorada passa a integrar sua coleção. Registre sua identidade, aparência e características aproveitáveis. Esses registros permitem reproduzir sua aparência com Metamorfose e determinam quais adaptações estão disponíveis para Transformação Monstruosa.",
  "**Adaptações**\nCom o talento Transformação Monstruosa, você pode incorporar características da coleção ao ativar Forma Monstruosa, somando o custo de cada adaptação aos 2 PE da transformação. A criatura assimilada deve possuir a capacidade em sua ficha, ou uma característica biologicamente semelhante aceita pelo Narrador. Desbloquear uma adaptação não a ativa nem exige a compra de outro talento. Seus efeitos e regras de repetição estão descritos em Transformação Monstruosa.",
  "**Limites da assimilação**\nA assimilação exige uma criatura efetivamente derrotada e matéria ou essência assimilável. Ela não derrota criaturas vivas instantaneamente, não absorve seres resistentes contra sua vontade e não ignora condições especiais de morte. Assimilar criaturas sem anatomia convencional depende da aprovação do Narrador.",
  "Copiar uma aparência não concede atributos, perícias, capacidades especiais, técnicas ou equipamentos. A assimilação também não concede automaticamente Técnicas Amaldiçoadas, Expansões de Domínio, habilidades exclusivas da alma ou poderes que não dependam da constituição física da criatura.",
  "**Transformação e energia**\nVocê mantém apenas uma Forma Monstruosa por vez. Iniciar outra encerra a anterior, e os benefícios das adaptações não se acumulam entre ativações, salvo exceção expressa de um talento. Todos os custos usam seus próprios PE. Criaturas e estruturas produzidas pelos talentos Slime não possuem uma reserva independente de energia, salvo quando a habilidade determinar o contrário.",
].join("\n\n");
const caracteristicas = ["Bônus em Atributos", "Corpo sem Sangue", "Metamorfose", "Assimilação"].map((nome) => ({ id: id(nome), nome, descricao: texto(nome), mesa: true }));
caracteristicas.find((c) => c.id === "assimilacao").descricao = ajustarAssimilacao(texto("Assimilação"));
caracteristicas[0].bonus = { distribuir: 3, maxPorAtributo: 3 };
delete caracteristicas[0].mesa;
const pacote = {
  id: "slime", nome: "Origem Extra: Slime", versao: "1.1.1", paraRaw: "afty",
  descricao: "Origem Slime, oito Talentos de Origem e Funcionamento Básico de Assimilação. Transformação Monstruosa reúne 11 adaptações internas desbloqueadas por assimilação, sem compra de talentos separados. Inspiração: Rimuru Tempest e Colecionador Monstruoso.",
  estadosCombate: [{ id: "asas", label: "Asas Funcionais", tipo: "bool", title: "Metamorfose: produzir ou recolher as asas exige uma ação bônus, a partir do nível 4" }],
  contadoresOrigem: [{ id: "aparencia_alterada", label: "Metamorfose: Outra Aparência", tipo: "bool", requerOrigem: "slime", title: "Assumir outra aparência ou retornar à forma natural exige uma ação comum" }],
  funcionamentos: [{ id: "assimilacao", nome: "Assimilação", descricao: funcionamento }],
  acrescenta: {
    origens: [{ id: "slime", nome: "Slime", lore: texto("Descrição da Origem"), bonusAtributos: {}, caracteristicas,
      efeitos: [
        { canal: "bonusPericia", alvo: "atr:presenca", expr: "2", quando: "nao slime_aparencia_alterada", nome: "Pequeno Slime" },
        { canal: "rdTipo", alvo: "venenoso", expr: "5", quando: "nd < 10", nome: "Corpo sem Sangue" },
        { canal: "imunidadeDano", alvo: "venenoso", expr: "1", quando: "nd >= 10", nome: "Corpo sem Sangue" },
        { canal: "voo", expr: "9", quando: "nd >= 4 e slime_asas", duracao: "temporaria", nome: "Metamorfose" },
      ],
    }], talentos,
  },
};
// Revisão editorial solicitada em 19/11/2026. Texto simples também nos cards
// que não interpretam Markdown. Não altera campos mecânicos do pacote.
const revisao = {
  bonus_em_atributos: "Você recebe 3 pontos adicionais de atributo para distribuir livremente, respeitando os limites do sistema.",
  corpo_sem_sangue: "Seu corpo gelatinoso não possui sangue nem circulação convencional. Você é imune ao Sangramento causado por ferimentos convencionais e recebe RD 5 contra dano Venenoso.\n\nA partir do nível 10, você também se torna imune ao dano Venenoso e à condição Envenenado. Essa proteção não impede efeitos sobrenaturais que atinjam diretamente sua alma, essência ou estrutura energética.",
  metamorfose: "Como uma ação comum, você pode assumir a aparência de uma criatura da sua Coleção Biológica ou retornar à forma natural. Você reproduz rosto, coloração, voz e estrutura corporal, mas não recebe os atributos, perícias, memórias ou habilidades da criatura.\n\nA partir do nível 4, você também pode produzir asas funcionais e voar a 9 metros enquanto as mantiver. Produzir ou recolher as asas exige uma ação bônus.",
  assimilacao: "Como uma ação completa, você pode absorver os restos de uma criatura corpórea derrotada, desde que estejam acessíveis e haja matéria suficiente. Registre sua aparência e características biológicas na Coleção Biológica.\n\nCom Transformação Monstruosa, você pode usar as adaptações assimiladas durante Forma Monstruosa, sem comprar um talento para cada uma. Assimilar desbloqueia capacidades, mas não as ativa nem concede automaticamente habilidades.\n\nA assimilação não concede automaticamente Técnicas Amaldiçoadas, Expansões de Domínio, habilidades exclusivas da alma ou capacidades que não dependam da constituição física da criatura.",
  producao_acelerada_de_energia: "Seu organismo repõe energia amaldiçoada conforme ela é utilizada. Você recebe Regeneração de Energia, que só começa a funcionar após gastar, na mesma cena, uma quantidade acumulada de PE igual ou superior ao seu nível.\n\nRegra sugerida: após atingir esse gasto, recupere 1 PE no início de cada turno até o fim da cena. A recuperação não pode ultrapassar seu máximo de PE nem, no total, a quantidade de PE efetivamente gasta durante a cena.",
  pequeno_slime: "Enquanto estiver em sua forma natural de Slime, você recebe +2 em testes de Presença. O bônus não se aplica quando Metamorfose estiver sendo usada para assumir outra aparência.",
  instinto_monstruoso: "Durante Forma Monstruosa, o multiplicador de dano crítico das suas armas naturais aumenta em +1.\n\nPré-requisito: Forma Monstruosa.",
  forma_monstruosa: "Como uma ação bônus, gaste 2 PE para assumir Forma Monstruosa até o fim da cena. Nessa forma, você pode desenvolver uma arma natural que causa 1d6 de dano Cortante, Perfurante ou de Impacto, à sua escolha, com multiplicador de crítico x2.\n\nSe possuir Transformação Monstruosa, você também pode incorporar adaptações da Coleção Biológica durante a ativação, pagando seus custos adicionais em PE.\n\nPré-requisito: Slime, nível 4.",
  predacao_monstruosa: "Como uma ação completa, devore uma criatura derrotada para receber 10 PV temporários, +1 em testes de ataque e +1 nas rolagens de dano com armas naturais. Esses benefícios duram até o fim da missão.\n\nPara cada dois outros Talentos de Origem Slime que possuir, você pode acumular esses benefícios mais uma vez, até três acúmulos. Cada acúmulo exige assimilar uma criatura diferente. Os PV temporários desta habilidade se somam, até 30 PV.\n\nPré-requisitos: Forma Monstruosa, nível 6.",
  vigor_monstruoso: "Ao ativar Forma Monstruosa, você pode gastar PE adicionais, até o limite do seu Bônus de Treinamento. Cada PE gasto concede 3 PV temporários. Os PV temporários de ativações diferentes não se acumulam.\n\nPré-requisito: Forma Monstruosa.",
  selvageria_incontrolavel: "Durante Forma Monstruosa, chegar a 0 PV não faz você perder a consciência automaticamente. Você continua sujeito a todos os testes, limitações e consequências de Portas da Morte.\n\nEsse benefício não impede sua morte e termina imediatamente quando a transformação é encerrada.\n\nPré-requisitos: Vigor Monstruoso, nível 12.",
  agarrar_aprimorado: "Custo de adaptação: 1 PE.\nEscolha uma arma natural. Ela recebe +2 nos testes para agarrar. Uma vez por rodada, ao acertar um ataque com essa arma, você pode gastar 1 PE para tentar agarrar a criatura atingida como ação livre.",
  arma_natural_extra: "Custo de adaptação: 1 PE.\nVocê desenvolve uma arma natural adicional, como garras, presas ou cauda. Ela causa 1d6 de dano Cortante, Perfurante ou de Impacto, com multiplicador de crítico x2.\n\nUma vez por rodada, ao realizar uma ação de ataque com outra arma, você pode gastar 1 PE para fazer um ataque corpo a corpo adicional com essa arma natural.",
  corpo_borrado: "Custo de adaptação: 2 PE.\nSeus contornos se tornam difíceis de acompanhar. Enquanto a adaptação estiver ativa, ataques contra você têm 25% de chance de falha. Verifique essa chance depois de confirmar que o ataque acertaria.\n\nVocê pode selecionar esta adaptação uma segunda vez para aumentar a chance de falha para 50%.",
  brutalidade_assimilada: "Custo de adaptação: 1 PE.\nQuando um dado de dano de arma natural atingir seu valor máximo, você pode rolar outro dado do mesmo tipo e somá-lo ao dano. Se o dado adicional também atingir o máximo, o processo pode se repetir.\n\nCada dado original pode gerar, no máximo, uma quantidade de dados extras igual ao seu número de faces.",
  carapaca_espinhosa: "Custo de adaptação: 1 PE.\nVocê forma uma carapaça de espinhos ou lâminas. Ao sofrer dano de um ataque corpo a corpo, o atacante recebe 1d6 + seu modificador de Constituição de dano Perfurante.\n\nVocê pode selecionar esta adaptação outras vezes. Cada seleção adicional aumenta o dano em 1d6.",
  dilacerar: "Custo de adaptação: 1 PE.\nAo acertar dois ataques com garras contra a mesma criatura, cause 2d8 de dano Cortante adicional. Esse dano só pode ser aplicado uma vez por rodada, independentemente do número de ataques.",
  divisao_gelatinosa: "Custo de adaptação: 1 PE.\nCrie 1d4+2 pequenos Slimes em espaços desocupados dentro de alcance curto. Cada um possui Defesa 10, 1 PV e 6 metros de deslocamento terrestre e de escalada. Eles falham automaticamente em testes de resistência e testes opostos, e desaparecem ao morrer ou ao fim da cena.\n\nCom uma ação de movimento, você comanda o deslocamento de todos. Com uma ação comum, ordena que ataquem criaturas adjacentes. Cada Slime causa 1d4 de dano de Impacto e 1d4 de dano Ácido.\n\nUma vez por rodada, ao sofrer dano, você pode sacrificar um desses Slimes em alcance curto para reduzir o dano recebido à metade. Eles não possuem turnos ou PE próprios e não contam para seu limite de parceiros.",
  orgao_elemental: "Custo de adaptação: 1 PE.\nAo ativar a adaptação, escolha uma arma natural e um tipo de dano: Ácido, Chocante, Queimante ou Congelante. A arma passa a causar +1d6 de dano do tipo escolhido.\n\nVocê pode selecionar esta adaptação outras vezes, aplicando cada seleção a uma arma natural diferente.",
  regeneracao_monstruosa: "Custo de adaptação: 1 PE.\nUma vez por cena, você pode gastar mais 1 PE para ativar a regeneração. No início de cada turno, recupere 5 PV. O efeito termina após recuperar 30 PV dessa maneira ou ao fim da cena, o que ocorrer primeiro.\n\nA regeneração não restaura membros perdidos nem remove Ferimentos Complexos automaticamente.",
  tentaculos: "Custo de adaptação: 1 PE.\nEscolha uma arma natural. Ela se transforma em um tentáculo, passa a causar dano de Impacto e recebe +3 metros de alcance.\n\nVocê pode selecionar esta adaptação novamente para modificar outra arma natural.",
  veneno_assimilado: "Custo de adaptação: 2 PE.\nEscolha uma arma natural. Uma vez por rodada, ao acertar um ataque com ela, você pode gastar 1 PE para causar 1d12 de perda de vida adicional por veneno. Essa perda não é reduzida por RD convencional, mas pode ser impedida por imunidades apropriadas.\n\nVocê pode selecionar esta adaptação outras vezes, modificando uma arma natural diferente a cada seleção.",
  monstro_supremo: "Ao ativar Forma Monstruosa, você pode assumir sua forma evolutiva suprema. Nela, seus ataques com armas naturais ignoram 20 pontos de RD e você recebe as seguintes imunidades:\n\n• Amedrontado e outras condições mentais.\n• Paralisado.\n• Efeitos que tentem modificar involuntariamente sua forma física.\n• Efeitos biológicos comuns que dependam de metabolismo convencional.\n\nA transformação não concede imunidade a dano Psíquico, dano na Alma ou outros danos não contemplados expressamente.\n\nPré-requisitos: Forma Monstruosa, Predação Monstruosa, nível 18 e assimilação de uma criatura de poder extraordinário, com aprovação do Narrador.",
};
for (const entrada of [...caracteristicas, ...talentos, ...adaptacoes]) {
  if (revisao[entrada.id]) entrada.descricao = revisao[entrada.id];
}
const indicePequenoSlime = talentos.findIndex((t) => t.id === "pequeno_slime");
if (indicePequenoSlime < 0) throw new Error("Pequeno Slime ausente na fonte");
const [pequenoSlime] = talentos.splice(indicePequenoSlime, 1);
caracteristicas.push({ id: pequenoSlime.id, nome: pequenoSlime.nome, descricao: pequenoSlime.descricao });
pacote.acrescenta.origens[0].lore = "Você é um Slime, uma criatura nascida da energia do mundo, sem pertencer inteiramente à humanidade ou aos espíritos amaldiçoados. Seu corpo gelatinoso pode mudar de forma, reorganizar sua estrutura e incorporar características de outros organismos.\n\nAo consumir uma criatura, você preserva sua aparência e aspectos de sua constituição na Coleção Biológica. Cada assimilação amplia as possibilidades de transformação e torna seu organismo mais complexo.";
pacote.funcionamentos[0].descricao = funcionamento.replaceAll("**", "");
const limiteAdaptacoes = "O total de PE adicionais gastos em adaptações por ativação não pode ultrapassar o número de Talentos de Origem Slime que você possui. Os 2 PE de Forma Monstruosa não entram nesse limite. Adaptações desbloqueadas não contam como talentos.";
forma.descricao += "\n\n" + limiteAdaptacoes;
pacote.funcionamentos[0].descricao += "\n\n" + limiteAdaptacoes;
transformacao.requisitos = [{ tipo: "origem", id: "slime" }];
transformacao.escolha.niveis = adaptacoes.map(() => 1);
const progressao = { agarrar_aprimorado: 1, arma_natural_extra: 1, carapaca_espinhosa: 1, tentaculos: 1, brutalidade_assimilada: 4, orgao_elemental: 4, corpo_borrado: 4, dilacerar: 4, veneno_assimilado: 6, divisao_gelatinosa: 6, regeneracao_monstruosa: 10 };
for (const a of adaptacoes) {
  a.descricao = `Nível mínimo: ${progressao[a.id]}.\n` + a.descricao;
  if (a.id === "dilacerar") a.descricao = a.descricao.replace("Custo de adaptação: 1 PE.", "Custo por uso: 1 PE.").replace("cause 2d8", "gaste 1 PE para causar 2d8");
  if (a.id === "corpo_borrado") a.descricao += "\n\nA segunda seleção custa mais 2 PE e exige Forma Monstruosa completa.";
  if (a.id === "divisao_gelatinosa") a.descricao += "\n\nApenas um grupo pode permanecer ativo. Um novo grupo substitui o anterior.";
}
transformacao.descricao = "Você pode usar Alteração Parcial desde o nível 1: uma capacidade sustentada, com ação bônus e custo próprio, até o fim da cena. Divisão exige ação comum. Cada capacidade requer nível mínimo e Assimilação validada. Fora da Forma Monstruosa, substituir a sustentação encerra a anterior sem reembolso.\n\nNa Forma Monstruosa completa, cada sustentação ocupa seu custo base no orçamento, limitado aos talentos Slime adquiridos. Custos pontuais, Vigor e os 2 PE da forma-base são separados. Regeneração ocupa 1 PE e custa mais 1 PE ao ativar. Dilacerar custa 1 PE por uso e não ocupa orçamento.";
pacote.funcionamentos[0].descricao = "Assimilação registra criaturas derrotadas e suas características na Coleção Biológica. Capacidades exigem Transformação Monstruosa, nível mínimo e fonte biologicamente compatível validada pelo Narrador.\n\nAlteração Parcial permite uma sustentação por vez. Forma Monstruosa completa permite combinar capacidades dentro do orçamento de PE, igual aos talentos Slime adquiridos. Nenhuma adaptação é concedida automaticamente.\n\n" + revisao.assimilacao;
pacote.versao = "2.0.2";
const json = JSON.stringify(pacote, null, 2) + "\n";
if (json.includes("\u2014") || json.includes(";")) throw new Error("Caractere proibido no conteúdo");
writeFileSync(new URL("../addons/slime.json", import.meta.url), json);
console.log("addons/slime.json: 1 origem, 5 características, 8 talentos, 11 adaptações internas e 1 Funcionamento Básico");
