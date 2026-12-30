/* O histórico das Novidades, da versão mais nova para a mais antiga. Só é baixado no toque em "Ver Atualizações
   Anteriores" (S-23), para não pesar a abertura da página inicial. */
export const NOVIDADES_ANTERIORES = [
  {
    versao: "0.22.0",
    titulo: "Apoie o Projeto",
    notas: [
      { data: "2026-12-30", texto: "O menu ganhou o botão Apoie no APOIA.se, que abre a campanha do projeto." },
      { data: "2026-12-30", texto: "Quem apoia o projeto ganha mais espaço para as imagens das Salas e pode ter mais Salas abertas. A ativação pelo menu Conta chega em breve." },
    ],
  },
  {
    versao: "0.21.2",
    titulo: "Apagar Encontro",
    notas: [
      { data: "2026-12-30", texto: "Ao apagar um Encontro que está em uma Sala com mapa, a confirmação mostrava uma contagem errada, como 0 Combatentes. Agora ela avisa que o Encontro sai da sua lista e que a Sala continua aberta." },
    ],
  },
  {
    versao: "0.21.1",
    titulo: "Salas Fechadas",
    notas: [
      { data: "2026-12-30", texto: "Fechar uma Sala com imagem em algum token ou com imagem em Materiais voltou a trazer o mapa e as imagens para o seu aparelho. Antes isso parava com um aviso errado de falta de espaço. Se uma Sala sua ficou assim, abra Encontros e Salas antes da data que aparece nela." },
    ],
  },
  {
    versao: "0.21.0",
    titulo: "Mapa nas Salas",
    notas: [
      { data: "2026-12-30", texto: "Encontros e Salas agora ficam juntos na página inicial. Dali você cria uma Sala, copia o convite, vê quanto ela já ocupa e volta para o jogo." },
      { data: "2026-12-30", texto: "O mapa saiu do teste. Toda Sala nova de Jogador ou de Criatura já nasce com ele. Salas abertas antes continuam sem mapa, então crie uma nova para usar." },
      { data: "2026-12-30", texto: "As Salas ficam abertas até você fechar, e cada conta pode ter até 5. Depois de fechada, a Sala é apagada em 14 dias." },
      { data: "2026-12-30", texto: "No computador, solte uma imagem em cima do mapa e escolha se ela vira cenário ou token. A gaveta de baixo guarda os mapas, tokens e imagens do seu aparelho, prontos para arrastar." },
      { data: "2026-12-30", texto: "Um token não precisa mais de ficha. Coloque só o nome, com ou sem imagem, e use Ligar Ficha no menu do token quando quiser." },
      { data: "2026-12-30", texto: "No menu do token você troca a imagem e escolhe entre Redondo e Original, que mostra a imagem inteira." },
      { data: "2026-12-30", texto: "Se o mapa ficou com as casas do tamanho errado, use Ajustar Grade. Não precisa importar de novo, e os tokens, as paredes e a névoa continuam lá." },
      { data: "2026-12-30", texto: "Quem joga ataca direto no mapa, com o botão direito no alvo. O pedido de dano aparece por cima do mapa do Mestre, que aceita ou recusa ali mesmo." },
    ],
  },
  {
    versao: "0.20.2",
    titulo: "Política de Privacidade",
    notas: [
      { data: "2026-12-26", texto: "A Política de Privacidade agora explica em detalhe o que uma Sala com mapa guarda, quem vê cada coisa e por quanto tempo." },
    ],
  },
  {
    versao: "0.20.1",
    titulo: "Explosão Encadeada",
    notas: [
      { data: "2026-12-25", texto: "A Explosão Encadeada do Conjurador agora rola o dado a mais sozinha nos Feitiços de dano, e a Explosão Máxima soma o +4 de cada um." },
    ],
  },
  {
    versao: "0.20.0",
    titulo: "Pedidos da Comunidade",
    notas: [
      { data: "2026-12-25", texto: "Na Ficha, o Feitiço Auxiliar agora pode ser feito como Ritual, e o bônus dele pode ir direto para as suas invocações." },
      { data: "2026-12-25", texto: "Os Feitiços podem ser reordenados no criador, pelas setas da lista lateral. A Ficha segue essa ordem." },
      { data: "2026-12-25", texto: "Novos botões na Ficha: gastar Dados de Vida, rolar o Teste de Morte e Estabilizar com Medicina." },
      { data: "2026-12-25", texto: "Medicina Infalível aparece junto da Cura na aba Ações, e Negação Crítica ganhou contador de usos." },
      { data: "2026-12-25", texto: "O Refino do Foco Amaldiçoado passou a dar a Aptidão Amaldiçoada ou o Feitiço adicional. Quem já tem precisa abrir o criador e escolher uma vez." },
      { data: "2026-12-25", texto: "As propriedades das armas aparecem na Ficha, e a linha de Dano mostra o total quando a Precisão Forçada está pronta." },
      { data: "2026-12-25", texto: "O passivo de movimento agora chega a 7,5 m." },
      { data: "2026-12-25", texto: "A ficha por link mostra a Vida e a Energia atuais e o papel de parede do dono." },
      { data: "2026-12-25", texto: "No Encontro, a criatura 2.5.2 mostra o resto da ficha dela, conta as ações do turno e rola a Explosão em Cadeia sozinha." },
      { data: "2026-12-25", texto: "Na Sala, o jogador pode Rolar Escondido na aba Registro, e o campo de dados com o chat fica fixo embaixo." },
      { data: "2026-12-25", texto: "Na Sala, as Notas do Narrador de uma criatura agora são enviadas só aos Mestres." },
      { data: "2026-12-25", texto: "Na Sala, o jogador pode pedir para esconder a Vida, o PE e a Alma do personagem dele dos outros participantes. O Mestre aceita ou nega." },
      { data: "2026-12-25", texto: "Corrigidos: botão Adicionar coberto no celular, prévia do Voto com número inflado, aviso falso de pontos na Quimera, selo de Acerto em ferramenta e barra de ações cortada no Encontro." },
    ],
  },
  {
    versao: "0.19.13",
    titulo: "Limites de Segurança",
    notas: [
      { data: "2026-12-23", texto: "A nuvem da sua conta agora tem um espaço máximo, bem acima do que se usa hoje. Se ele encher, o painel da Conta avisa Nuvem Cheia e o que não subir fica só neste aparelho. Libere espaço antes de sair da conta." },
      { data: "2026-12-23", texto: "Na Sala, cada conta pode abrir até 10 Salas novas por dia e ter até 30 guardadas, e o chat tem um limite de mensagens por pessoa. Isso protege o site contra quem tentar sobrecarregá-lo." },
    ],
  },
  {
    versao: "0.19.12",
    titulo: "Pedidos no Encontro",
    notas: [
      { data: "2026-12-22", texto: "Aceitar um pedido de jogador que não muda nada, como um dano todo absorvido pela Redução de Dano, agora tira o pedido da fila e mostra o motivo." },
    ],
  },
  {
    versao: "0.19.11",
    titulo: "Depois do Fim do Encontro",
    notas: [
      { data: "2026-12-22", texto: "Na Sala, o Encontro Finalizado continua com o botão da Sala, para você poder fechá-la depois de Encerrar." },
      { data: "2026-12-22", texto: "O Registro da Sala agora marca (Crítico) nas rolagens de dano críticas." },
    ],
  },
  {
    versao: "0.19.10",
    titulo: "Acesso à Sala",
    notas: [
      { data: "2026-12-22", texto: "Quem é removido de uma Sala deixa de ter as fichas e o Registro daquela mesa guardados no aparelho, na hora ou quando tentar voltar a ela. Quem deixa de ser Mestre fica só com o que um jogador vê." },
      { data: "2026-12-22", texto: "Se outra conta entrar em outra aba enquanto a Sala está aberta, a tela para e pede para atualizar a página." },
    ],
  },
  {
    versao: "0.19.9",
    titulo: "Convite do Balanceamento Visível",
    notas: [
      { data: "2026-12-17", texto: "O convite Incluir Fichas Já Salvas, que pede ajuda para balancear o sistema, ficava escondido atrás do menu lateral no computador. Agora ele aparece inteiro ao lado do menu.", onde: { rotulo: "Jogador", href: "/Jogador" } },
    ],
  },
  {
    versao: "0.19.8",
    titulo: "Fichas Enviadas Atualizadas Sozinhas",
    notas: [
      { data: "2026-12-16", texto: "Para quem ajuda a balancear o sistema, as fichas de Jogador que já tinham sido enviadas passam sozinhas para o resumo novo na próxima vez que você abrir a página de Jogador, uma por vez e sem atrapalhar o uso. Cada ficha vai uma vez só, e nada sai se você desligou a coleta.", onde: { rotulo: "Jogador", href: "/Jogador" } },
    ],
  },
  {
    versao: "0.19.7",
    titulo: "Resumo de Balanceamento Mais Completo",
    notas: [
      { data: "2026-12-16", texto: "Para quem aceitou ajudar a balancear o sistema, o resumo enviado ao salvar uma ficha de Jogador ficou mais completo: agora ele traz as escolhas feitas dentro das habilidades e dos equipamentos, o que a ficha recebe sem escolher, o que ela ainda poderia pegar e os números calculados, como Vida, Energia e Defesa. Continua sem nome, texto, imagem ou a ficha inteira, e a política de privacidade foi atualizada com a lista completa.", onde: { rotulo: "Política de Privacidade", href: "/privacidade.html" } },
      { data: "2026-12-16", texto: "O convite Incluir Fichas Já Salvas aparece mais uma vez, para quem quiser mandar também as fichas antigas no resumo novo." },
    ],
  },
  {
    versao: "0.19.6",
    titulo: "Medidor e Interruptores no Tema da Ficha",
    notas: [
      { data: "2026-12-16", texto: "Na Ficha, um CSS Personalizado agora pode ganhar um medidor: um fio logo abaixo do nome que você arrasta para o visual mudar aos poucos, de uma ponta à outra. A posição fica guardada na ficha e viaja com ela.", onde: { rotulo: "Ficha do Jogador", href: "/Jogador" } },
      { data: "2026-12-16", texto: "O CSS também pode pedir até quatro interruptores, botões ao lado do nome que ligam e desligam partes do tema, como um efeito que só aparece quando você quiser." },
    ],
  },
  {
    versao: "0.19.5",
    titulo: "Piso de Reversão das Salas Modelo 2",
    notas: [
      { data: "2026-12-15", texto: "Esta versão é o piso de reversão das Salas modelo 2. Ela mantém essas Salas jogáveis na Visão Compacta, inclusive quando o mapa estiver desligado. Enquanto houver uma Sala modelo 2 aberta, o site só pode voltar até esta versão." },
    ],
  },
  {
    versao: "0.19.4",
    titulo: "Era de Ouro com o Visual do Site e Classe na Identidade",
    notas: [
      { data: "2026-12-10", texto: "No computador, a lista de fichas e os Encontros da Era de Ouro ganharam o mesmo visual de Jogador e Criatura, com a barra lateral do site. No celular nada muda.", onde: { rotulo: "Era de Ouro", href: "/EraDeOuro" } },
      { data: "2026-12-10", texto: "No criador do Jogador, do Afty e da Era de Ouro, a Especialização agora também se escolhe na aba Identidade, logo depois dos Valores Básicos. As Habilidades e o resto da classe continuam na aba Especializações.", onde: { rotulo: "Criador, Identidade", href: "/Jogador" } },
      { data: "2026-12-10", texto: "Enquanto o personagem não tem Especialização, a prévia do criador mostra o aviso Sem Especialização. Um clique nele leva até a escolha." },
    ],
  },
  /* Piso de reversão do armazenamento do VTT (T-62). */
  {
    versao: "0.19.3",
    titulo: "Piso de Reversão",
    notas: [
      { data: "2026-12-08", texto: "Uma preparação para as próximas versões do site, sem mudança nas telas. Esta versão passa a ser o piso de reversão: se uma atualização futura precisar ser desfeita, o site não volta para antes dela." },
    ],
  },
  {
    versao: "0.19.2",
    titulo: "Mais Proteção para a Conta",
    notas: [
      { data: "2026-12-07", texto: "Mais uma proteção para quem usa conta, pensada para as próximas versões do site: uma aba que já abriu nesta versão, se ficar esquecida aberta quando o site for atualizado de novo, não apaga da sua conta o que só a versão mais nova sabe ler. Quando essa aba é atualizada, ela baixa o que mudou nesse meio tempo. Abas abertas antes desta versão ainda não têm essa proteção." },
      { data: "2026-12-07", texto: "Se numa visita o navegador não conseguir abrir o que o site guarda no aparelho, o que você mudar ainda vai para a sua conta, mas os pedidos para apagar ficam retidos nessa visita e nada some da conta. Antes, uma lista com uma ou duas fichas podia sumir da conta e dos seus outros aparelhos." },
    ],
  },
  {
    versao: "0.19.1",
    titulo: "Ficha Mais Rápida e Alma ao Subir de Nível",
    notas: [
      { data: "2026-12-05", texto: "A ficha responde mais rápido ao voltar para a aba Habilidades e ao tocar em botões que mudam o combate, como Em Combate e Encerrar Meu Turno. A diferença aparece mais no celular e em fichas com muitas habilidades." },
      { data: "2026-12-05", texto: "Quando a Alma máxima sobe, como ao ganhar um nível, a Vida máxima e o Estado da Alma já usam o valor novo assim que a ficha abre. Antes a barra mostrava a Alma cheia, mas a Vida e o Estado ainda seguiam o máximo anterior." },
    ],
  },
  {
    versao: "0.19",
    titulo: "Mercado da Guilda e Temas de Jujutsu Kaisen",
    notas: [
      { data: "2026-12-04", texto: "Na Era de Ouro, a aba Propriedades do personagem ganhou o Mercado. Compre armas, uniformes, escudos, kits de ferramenta e itens pelo preço da Guilda. O valor sai da Carteira e o item vai direto para o inventário.", onde: { rotulo: "Era de Ouro, Propriedades", href: "/EraDeOuro" } },
      { data: "2026-12-04", texto: "No Mercado também dá para subir o Grau de uma arma, escudo ou uniforme que você já tem, inclusive pulando graus. Você paga a soma dos graus do caminho." },
      { data: "2026-12-04", texto: "Embaixo do Mercado fica o Registro de Compras, com busca, filtro por categoria e ordem por data ou valor. Cada compra também aparece nos Gastos da Carteira, e o botão Desfazer devolve o dinheiro e tira o item." },
      { data: "2026-12-04", texto: "Na Era de Ouro, o personagem pode equipar uma quantidade de acessórios igual ao seu Bônus de Treinamento. O Talento Costas Largas continua somando 2." },
      { data: "2026-12-04", texto: "Na Era de Ouro, o painel Aparência da ficha ganhou oito modelos inspirados em Jujutsu Kaisen: Gojo, Sukuna, Itadori, Megumi, Nobara, Nanami, Geto e Yuta. Cada um muda as cores e a fonte e traz efeitos que reagem à ficha, como o Vazio Infinito do Gojo durante a Expansão de Domínio e a borda que avermelha com a Vida baixa. O Itadori vira Sukuna quando a Transformação liga.", onde: { rotulo: "Menu da ficha, Aparência", href: "/EraDeOuro" } },
    ],
  },
  {
    versao: "0.18.1",
    titulo: "Ajustes na Ficha, na Sala e na Biblioteca",
    notas: [
      { data: "2026-12-03", texto: "Com conta, a biblioteca mostra Carregando Fichas da Nuvem enquanto suas fichas chegam, em vez de uma lista vazia. Se a leitura falhar, aparece Fichas da Nuvem Não Carregaram com o botão Tentar de Novo. Continuar no Aparelho mostra as fichas que já estão neste aparelho." },
      { data: "2026-12-03", texto: "Na Sala, quem a criou e volta pelo link num aparelho onde o Encontro ainda não chegou vê Carregando o Encontro. Se ele não chegar, aparece Encontro Indisponível Neste Aparelho com o botão Controles da Sala, onde dá para Fechar a Sala." },
      { data: "2026-12-03", texto: "No criador, os efeitos de um Feitiço Auxiliar de Técnica Máxima com vários efeitos agora aceitam a escolha de nível, até o Nível 5.", onde: { rotulo: "Criador, Feitiços" } },
      { data: "2026-12-02", texto: "Na ficha do Lutador, a Vida Temporária do Fluxo agora entra sozinha no começo de cada rodada, já na primeira rodada do combate. O dano gasta essa reserva antes da Vida." },
      { data: "2026-12-02", texto: "No resumo dos Feitiços de Dano com Somente Condição, as condições duram uma rodada a mais, e a condição liberada pelo nível acima dura uma rodada. As condições Extremas não ganham a rodada extra." },
      { data: "2026-12-02", texto: "No criador, a aba Heranças dos Shikigamis agora aparece para quem tem a técnica Dez Sombras, mesmo só com Shikigamis comuns.", onde: { rotulo: "Criador, Invocações" } },
      { data: "2026-12-02", texto: "Abrir uma Criatura Base agora só mostra a ficha do livro, sem criar uma cópia na sua biblioteca. O que você mudar no painel vale até sair da ficha. Para guardar uma cópia, use Duplicar ou Clonar e Editar.", onde: { rotulo: "Criatura, Criaturas Base", href: "/Criatura" } },
      { data: "2026-12-02", texto: "Na ficha da Criatura do Livro 2.5.2 com Imunidades Espirituais, a imunidade agora aparece como Venenos Mundanos, como no livro, no lugar de Venenoso." },
      { data: "2026-12-02", texto: "Na biblioteca, o filtro de Origem ganhou a opção Usuário de Maldições." },
    ],
  },
  {
    versao: "0.18",
    titulo: "Fichas por Link",
    notas: [
      { data: "2026-12-03", texto: "Abra uma ficha sincronizada, toque em Compartilhar no menu e copie o link para enviar. Quem recebe pode ver a ficha no navegador, sem conta. Você pode revogar o link quando quiser.", onde: { rotulo: "Menu da ficha, Compartilhar" } },
    ],
  },
  {
    versao: "0.17",
    titulo: "Mais Espaço para Fichas",
    notas: [
      { data: "2026-11-28", texto: "O site agora guarda suas fichas e encontros num espaço bem maior do navegador. Quem estava perto do limite de memória ganha folga, e nada precisa ser feito: tudo muda de lugar sozinho na próxima vez que você abrir o site." },
      { data: "2026-11-28", texto: "A barra de Uso de Memória passa a mostrar o espaço real disponível no seu navegador." },
      { data: "2026-11-28", texto: "Rascunhos e anotações de fichas que você já apagou são limpos sozinhos, no aparelho e na sua conta." },
    ],
  },
  {
    versao: "0.16.2",
    titulo: "Proteção das Fichas na Conta",
    notas: [
      { data: "2026-11-28", texto: "Proteção extra para quem usa conta: se um aparelho mostrar a lista de fichas vazia por engano, nada é apagado da sua conta, e as fichas continuam a salvo nos outros aparelhos." },
    ],
  },
  {
    versao: "0.16.1",
    titulo: "Cura na Ficha do Encontro",
    notas: [
      { data: "2026-11-28", texto: "Na aba Ações da ficha do Encontro, o nome das habilidades de Cura fica legível e o seletor de aliado aparece abaixo dos controles da habilidade.", onde: { rotulo: "Encontros", href: "/Encontros" } },
    ],
  },  {
    versao: "0.16",
    titulo: "Ajuda entre Aliados",
    notas: [
      { data: "2026-11-28", texto: "No Encontro, as habilidades que ajudam um aliado, como as curas com alvo, agora deixam escolher quem recebe entre os aliados do seu lado. O Desfazer volta tudo, inclusive o que você gastou.", onde: { rotulo: "Encontros", href: "/Encontros" } },
      { data: "2026-11-28", texto: "O Pacote para Aliados agora pode dar Vida Temporária e Energia Temporária. Quem recebe ganha ao ativar o pacote, e o que sobrar sai quando o pacote acaba.", onde: { rotulo: "Ficha, Efeitos, Para Aliados" } },
      { data: "2026-11-28", texto: "Na Sala, usar uma habilidade no personagem de outro jogador vira um pedido. O dono aceita ou recusa, o Mestre confirma, e o custo só sai depois do aceite." },
    ],
  },  {
    versao: "0.15",
    titulo: "Temas que Reagem",
    notas: [
      { data: "2026-11-28", texto: "Temas de duas faces podem virar sozinhos quando uma Transformação é ligada na aba Efeitos, e voltar quando ela desliga." },
      { data: "2026-11-28", texto: "O tema da ficha agora pode mudar de cor, ganhar brilho ou efeito quando a Vida cai, quando a ficha está morrendo, em combate ou com uma Condição.", onde: { rotulo: "Ficha, Aparência" } },
    ],
  },
  {
    versao: "0.14.6",
    titulo: "Raio Negro Começa no Primeiro Kokusen",
    notas: [
      { data: "2026-11-27", texto: "No personagem, pegar a aptidão Raio Negro não aumenta mais a Energia sozinho. Use o botão Primeiro Kokusen, junto do Dano na aba Ações da ficha ou na aba Aptidões do criador. Com a aptidão, você ganha Energia igual ao seu Nível e 1 Nível de Aptidão em Aura. Sem ela, ganha metade do Nível em Energia. Se o personagem já tinha a aptidão, marque o botão uma vez e confira os Níveis de Aptidão no criador: o ponto livre que ela dava virou o nível em Aura.", onde: { rotulo: "Jogador", href: "/Jogador" } },
    ],
  },
  {
    versao: "0.14.5",
    titulo: "Vida Temporária Durante o Jogo",
    notas: [
      { data: "2026-11-27", texto: "Na ficha de combate da Criatura do Livro 2.5.2, o cartão Pontos de Vida ganhou o campo Vida Temporária. Digite o valor e use o botão Dar. Fica o maior valor, até metade do PV máximo, e o dano gasta essa vida depois da Guarda Inabalável e antes do PV. O mesmo campo aparece no painel dessa Criatura no Encontro.", onde: { rotulo: "Criatura", href: "/Criatura" } },
      { data: "2026-11-27", texto: "Na ficha do Jogador, toque na Vida, digite o valor e use o botão Dar de Vida Temporária. Fica o maior valor dado por esse botão, até metade da Vida máxima, e ele soma com a Vida Temporária de habilidades e itens. O dano gasta a Vida Temporária antes da Vida, e o X ao lado de Ajuste Manual tira o que foi dado pelo botão. Funciona também com essas fichas dentro do Encontro.", onde: { rotulo: "Jogador", href: "/Jogador" } },
    ],
  },
  {
    versao: "0.14.4",
    titulo: "Limpar o Histórico do Encontro",
    notas: [
      { data: "2026-11-27", texto: "No encontro em andamento, em Registro e depois Histórico, o novo botão Limpar Histórico esvazia a lista daquele encontro. A luta continua como estava e o que acontecer depois volta a aparecer. As entradas retiradas não podem mais ser desfeitas por essa lista.", onde: { rotulo: "Encontros", href: "/Encontros" } },
    ],
  },
  {
    versao: "0.14.3",
    titulo: "Usos das Curas na Ficha",
    notas: [
      { data: "2026-11-27", texto: "Na ficha, as curas com limite, como Suporte em Combate e Revigorar, agora mostram quantos usos ainda restam e têm botões de menos e mais para gastar ou devolver um, na Cura da aba Ações. O Suporte em Combate também tem o contador na aba Habilidades. O Descanso devolve os usos, e o da Insistência volta ainda em uma cena nova.", onde: { rotulo: "Jogador", href: "/Jogador" } },
    ],
  },
  {
    versao: "0.14.2",
    titulo: "Quem Está na Sala",
    notas: [
      { data: "2026-11-27", texto: "Na Sala, o Mestre e os jogadores agora veem quem está com o encontro aberto. Toque nos rostos ao lado do botão Sala para ver quem está online e quem está ausente.", onde: { rotulo: "Encontros", href: "/Encontros" } },
    ],
  },
  {
    versao: "0.14.1",
    titulo: "Efeitos dos Feitiços na Ficha",
    notas: [
      { data: "2026-11-27", texto: "Ao abrir um feitiço na ficha, você agora vê os efeitos dele, um por um.", onde: { rotulo: "Jogador", href: "/Jogador" } },
    ],
  },
  {
    versao: "0.14",
    titulo: "Novidades na Página Inicial",
    notas: [
      { data: "2026-11-27", texto: "Agora você acompanha na página inicial o que mudou e o que foi corrigido no site, com a data de cada atualização.", onde: { rotulo: "Novidades", href: "#novidades" } },
    ],
  },
  {
    versao: "0.13.1",
    titulo: "Carregamento Mais Rápido",
    notas: [
      { data: "2026-11-26", texto: "As telas abrem mais rápido, mostram o formato da página enquanto carregam e permitem tentar de novo se algo falhar." },
    ],
  },
  {
    versao: "0.13",
    titulo: "Nova Página Inicial e Comunidade",
    notas: [
      { data: "2026-11-26", texto: "A página inicial foi refeita, com acesso a Jogador, Criatura, Encontros, Salas e livros. Chega a Comunidade.", onde: { rotulo: "Comunidade", href: "/Comunidade" } },
      { data: "2026-11-26", texto: "É possível rolar Iniciativa e testes direto na criatura.", onde: { rotulo: "Encontros", href: "/Criatura/Encontros" } },
      { data: "2026-11-26", texto: "Invocações podem ter Ação Personalizada.", onde: { rotulo: "Invocações" } },
    ],
  },
  {
    versao: "0.12.1",
    titulo: "Dados para Balanceamento",
    notas: [
      { data: "2026-11-23", texto: "Ao salvar um personagem, o site avisa e envia um resumo das escolhas para ajudar no balanceamento. Dá para recusar.", onde: { rotulo: "Jogador", href: "/Jogador" } },
    ],
  },
  {
    versao: "0.12",
    titulo: "Celular",
    notas: [
      { data: "2026-11-20", texto: "O site carrega menos no começo, e a Ficha se ajusta melhor ao celular.", onde: { rotulo: "Ficha Final" } },
      { data: "2026-11-20", texto: "O criador de fichas foi adaptado ao celular.", onde: { rotulo: "Criador de Fichas" } },
      { data: "2026-11-20", texto: "O Encontro foi adaptado ao celular, e os botões da Ficha ficaram maiores.", onde: { rotulo: "Encontros e Ficha Final" } },
      { data: "2026-11-20", texto: "A Sala se ajusta melhor ao celular.", onde: { rotulo: "Salas", href: "#salas" } },
      { data: "2026-11-19", texto: "Cada tela ganhou um título próprio, o menu ficou mais fácil de usar no celular e o botão Voltar do aparelho funciona dentro do site." },
    ],
  },
  {
    versao: "0.11",
    titulo: "Fichas na Nuvem e Salas",
    notas: [
      { data: "2026-11-18", texto: "O Encontro foi refeito e ficou igual para os diferentes tipos de ficha.", onde: { rotulo: "Encontros", href: "/Criatura/Encontros" } },
      { data: "2026-11-18", texto: "Chega a Sala online: o mestre abre a sala e os jogadores entram com suas fichas, com registro e chat.", onde: { rotulo: "Salas", href: "#salas" } },
      { data: "2026-11-17", texto: "Na lista de fichas, o título agora fica alinhado com os botões do cabeçalho.", onde: { rotulo: "Criatura", href: "/Criatura" } },
      { data: "2026-11-16", texto: "Entre com Google ou Discord para sincronizar fichas na nuvem. A política de privacidade foi publicada.", onde: { rotulo: "Entrar" } },
    ],
  },
  {
    versao: "0.10.1",
    titulo: "Temas e Consulta na Ficha",
    notas: [
      { data: "2026-11-16", texto: "Interlúdios, Votos e Resistências podem ser consultados sem abrir o editor.", onde: { rotulo: "Ficha Final" } },
      { data: "2026-11-14", texto: "Os Ofícios não aparecem mais duplicados.", onde: { rotulo: "Perícias" } },
      { data: "2026-11-14", texto: "O cartão do Novo Estilo das Sombras foi redesenhado.", onde: { rotulo: "Criador de Fichas" } },
      { data: "2026-11-13", texto: "Você pode marcar efeitos como favoritos e usar novas opções de tema e fontes. A última rolagem mostra até 12 dados.", onde: { rotulo: "Ficha Final" } },
    ],
  },
  {
    versao: "0.10",
    titulo: "Nova Ficha Final",
    notas: [
      { data: "2026-11-09", texto: "A Ficha Final ganha visual novo, com abas de Ações, Perícias e Equipamentos, melhor leitura no celular e temas.", onde: { rotulo: "Ficha Final" } },
      { data: "2026-11-09", texto: "Você ganha novas reações e ações durante a luta, como Aparar Ataque.", onde: { rotulo: "Ficha Final e Encontros" } },
      { data: "2026-11-09", texto: "Os níveis de Exaustão aplicam suas penalidades e Condições.", onde: { rotulo: "Ficha Final" } },
      { data: "2026-11-09", texto: "Os Estados da Alma passam a ser automáticos.", onde: { rotulo: "Ficha Final" } },
    ],
  },
  {
    versao: "0.9.2",
    titulo: "Rolagens Grandes e Votos",
    notas: [
      { data: "2026-10-29", texto: "A aba de Votos foi reorganizada, Comidas, Ferreiro e Aliados foram conferidos com o livro e você vê as fontes da margem de crítico.", onde: { rotulo: "Votos e Buffs" } },
      { data: "2026-10-29", texto: "Imitação, Novo Estilo das Sombras e os treinos permitidos a Restringidos foram ajustados.", onde: { rotulo: "Criador de Fichas" } },
      { data: "2026-10-17", texto: "Rolagens com muitos dados são divididas em blocos de 100.", onde: { rotulo: "Ficha Final" } },
    ],
  },
  {
    versao: "0.9.1",
    titulo: "Técnica Máxima e Ajustes de Combate",
    notas: [
      { data: "2026-10-12", texto: "Você pode usar Ataque Amaldiçoado no Ataque Básico e fazer o Treinamento para Aptidão. Cura Aperfeiçoada e Enérgica passam a ser calculadas sozinhas, e o cálculo de Ataque Concentrado foi corrigido.", onde: { rotulo: "Ficha Final e Interlúdios" } },
      { data: "2026-10-12", texto: "Ao sair de uma ficha, você volta para a última pasta aberta.", onde: { rotulo: "Lista de fichas" } },
      { data: "2026-10-11", texto: "Várias Técnicas de Estilo podem ficar ligadas ao mesmo tempo.", onde: { rotulo: "Ficha Final" } },
      { data: "2026-10-08", texto: "Técnica Máxima e Expansão de Domínio passam a ser criadas em Feitiços, Especial.", onde: { rotulo: "Feitiços, Especial" } },
    ],
  },
  {
    versao: "0.9",
    titulo: "Invocações e Estilo das Sombras",
    notas: [
      { data: "2026-10-05", texto: "O Novo Estilo das Sombras ganhou o conteúdo da expansão do livro.", onde: { rotulo: "Feitiços" } },
      { data: "2026-10-04", texto: "O Desenvolvimento Inesperado do Derivado agora soma o ponto de atributo.", onde: { rotulo: "Origem" } },
      { data: "2026-10-03", texto: "Você agora usa Feitiços Permutativos e troca o atributo de ataques e Testes de Resistência. Invocações, encantamentos e alcance foram corrigidos.", onde: { rotulo: "Criador e Ficha Final" } },
      { data: "2026-10-01", texto: "Controlador e Invocações foram refeitos, com tipos, estados, custos e características.", onde: { rotulo: "Invocações" } },
    ],
  },
  {
    versao: "0.8",
    titulo: "Condições e Aba Buffs",
    notas: [
      { data: "2026-09-30", texto: "Raio Negro volta a funcionar com bots de dados, e habilidades do Suporte que não faziam efeito foram corrigidas.", onde: { rotulo: "Ficha Final" } },
      { data: "2026-09-29", texto: "A aba Buffs foi refeita e ficou mais rápida. As Condições passam a alterar os números, contam rodadas e podem ser aplicadas pelo teclado.", onde: { rotulo: "Criador e Ficha Final, Buffs" } },
      { data: "2026-09-29", texto: "Você agora vê as fontes do dano e quantos dados faltam em Somente Condição. Opções que deixariam um Feitiço sem dado ficam bloqueadas.", onde: { rotulo: "Feitiços" } },
      { data: "2026-09-26", texto: "O Especialista em Combate foi revisado pelo livro e ganhou mais efeitos automáticos e o Golpe Especial.", onde: { rotulo: "Habilidades" } },
    ],
  },
  {
    versao: "0.7.4",
    titulo: "Maldições Invocadas e Votos",
    notas: [
      { data: "2026-09-21", texto: "Você ganha a aba de Votos, e os 52 Talentos foram revisados.", onde: { rotulo: "Votos e Talentos" } },
      { data: "2026-09-21", texto: "Fluxo Invencível passa a ser calculado sozinho.", onde: { rotulo: "Ficha Final" } },
      { data: "2026-09-20", texto: "Maldição vira um tipo de Invocação.", onde: { rotulo: "Invocações" } },
    ],
  },
  {
    versao: "0.7.3",
    titulo: "Ataque Desarmado, Equipamentos e Buffs",
    notas: [
      { data: "2026-09-18", texto: "A Alma do jogador e a propriedade Fatal foram corrigidas.", onde: { rotulo: "Ficha Final" } },
      { data: "2026-09-17", texto: "Feitiços viram uma lista lateral, e as Melhorias Superiores seguem as regras de personagem.", onde: { rotulo: "Feitiços" } },
      { data: "2026-09-17", texto: "Aliados são escolhidos numa lista, Comidas seguem o livro e a aba de combate se divide por função.", onde: { rotulo: "Buffs" } },
      { data: "2026-09-16", texto: "Os Ataques Desarmados passam a seguir o livro, e Crítico e Raio Negro foram revisados. Você ganha o botão Novo Ofício e uma lista de equipamentos reorganizada.", onde: { rotulo: "Perícias e Equipamentos" } },
      { data: "2026-09-16", texto: "O personagem pode ter uma terceira Classe.", onde: { rotulo: "Jogador", href: "/Jogador" } },
      { data: "2026-09-15", texto: "A Técnica passa a poder afetar o Shikigami.", onde: { rotulo: "Invocações" } },
    ],
  },
  {
    versao: "0.7.2",
    titulo: "Passivas, Domínio e Interlúdios",
    notas: [
      { data: "2026-09-13", texto: "Você agora tem uma calculadora de Feitiço Passivo, e Aliados, Alma e Comidas fazem parte do sistema.", onde: { rotulo: "Feitiços e Buffs" } },
      { data: "2026-09-13", texto: "O Ataque Concentrado passa a ser calculado sozinho, e você vê as fontes do dano ao passar o mouse. Críticos e Estados da Alma foram corrigidos.", onde: { rotulo: "Ficha Final" } },
      { data: "2026-09-12", texto: "A Expansão de Domínio ganhou visual novo, os Feitiços Auxiliares ganharam interruptor e você pode anotar interlúdios de forja.", onde: { rotulo: "Ficha Final, Buffs e Interlúdios" } },
      { data: "2026-09-10", texto: "Passivas passam a reservar PE máximo, e um aviso errado de pré-requisito foi corrigido.", onde: { rotulo: "Feitiços" } },
    ],
  },
  {
    versao: "0.7.1",
    titulo: "Defesas, Talentos e Feitiços",
    notas: [
      { data: "2026-09-07", texto: "Você agora filtra habilidades por efeito e vê a margem de crítico de cada Teste de Resistência.", onde: { rotulo: "Habilidades e Perícias" } },
      { data: "2026-09-07", texto: "O visual dos Feitiços foi refeito no criador e na Ficha Final, e os valores dos Feitiços Auxiliares foram conferidos.", onde: { rotulo: "Feitiços" } },
      { data: "2026-09-05", texto: "As defesas aparecem separadas por tipo de dano, e você escolhe o atributo de cada perícia. As habilidades de Lutador, os talentos e as Invocações foram revisados.", onde: { rotulo: "Jogador", href: "/Jogador" } },
      { data: "2026-09-05", texto: "Fichas novas sem nome voltam a ser importadas." },
    ],
  },
  {
    versao: "0.7",
    titulo: "Ficha de Jogador",
    notas: [
      { data: "2026-09-01", texto: "Uniformes, escudos e Graus de arma seguem as regras de personagem.", onde: { rotulo: "Jogador, Equipamentos" } },
      { data: "2026-09-01", texto: "Perícia recebida de graça não é mais cobrada de novo ao virar Mestre.", onde: { rotulo: "Jogador, Perícias" } },
      { data: "2026-08-31", texto: "Nasce a ficha de personagem, com Classe, nível até 30, perícias do livro e dano pela arma.", onde: { rotulo: "Jogador", href: "/Jogador" } },
      { data: "2026-08-31", texto: "A criação e o uso de Invocações foram redesenhados.", onde: { rotulo: "Invocações" } },
    ],
  },
  {
    versao: "0.6",
    titulo: "Livros e Criaturas Prontas",
    notas: [
      { data: "2026-07-11", texto: "A lista de criaturas prontas foi ampliada.", onde: { rotulo: "Criatura, Criaturas Base" } },
      { data: "2026-07-09", texto: "Um modelo pode ser aplicado em várias fichas de uma vez.", onde: { rotulo: "Biblioteca de Modelos" } },
      { data: "2026-07-06", texto: "Livro de Regras e Grimório das Maldições podem ser lidos dentro do site.", onde: { rotulo: "Livros e Regras", href: "#livros-e-regras" } },
      { data: "2026-07-06", texto: "Você ganha novas Artimanhas de Suporte automáticas, com alcance, área e efeitos por rodada.", onde: { rotulo: "Criatura", href: "/Criatura" } },
      { data: "2026-07-05", texto: "Criaturas prontas da Enciclopédia Digital entram no site.", onde: { rotulo: "Criatura, Criaturas Base" } },
    ],
  },
  {
    versao: "0.5",
    titulo: "Automações",
    notas: [
      { data: "2026-07-03", texto: "A escolha de perícias respeita o limite e mostra sugestões do livro.", onde: { rotulo: "Criatura", href: "/Criatura" } },
      { data: "2026-07-01", texto: "Níveis de Aptidão entram na ficha, junto da opção Sem Limites.", onde: { rotulo: "Criatura", href: "/Criatura" } },
      { data: "2026-06-24", texto: "Habilidades podem ter regras automáticas, com gatilhos, custos, bônus e imunidades.", onde: { rotulo: "Criatura", href: "/Criatura" } },
    ],
  },
  {
    versao: "0.4",
    titulo: "Biblioteca de Modelos e Expansão de Domínio",
    notas: [
      { data: "2026-06-17", texto: "Você agora pode criar Expansões de Domínio.", onde: { rotulo: "Criatura", href: "/Criatura" } },
      { data: "2026-06-16", texto: "Quando algo dá errado, uma tela explica como recarregar e avisar o problema. Corrigida a falha causada pelo Google Tradutor." },
      { data: "2026-06-16", texto: "Técnica Máxima pode ser marcada na ação, com os dados extras do Patamar.", onde: { rotulo: "Criatura", href: "/Criatura" } },
      { data: "2026-06-15", texto: "Você agora guarda e reaproveita modelos na Biblioteca de Modelos.", onde: { rotulo: "Biblioteca de Modelos" } },
      { data: "2026-06-15", texto: "A redução de dano (RD) passa a ser descontada automaticamente, e há opção para ignorá-la.", onde: { rotulo: "Encontros", href: "/Criatura/Encontros" } },
    ],
  },
  {
    versao: "0.3",
    titulo: "Treinamentos, Dotes e Aptidões",
    notas: [
      { data: "2026-06-11", texto: "Você agora busca e escolhe Características Gerais e Especiais num catálogo.", onde: { rotulo: "Criatura", href: "/Criatura" } },
      { data: "2026-06-11", texto: "O dano das ações foi reformulado, com uma divisão mais estável entre dados e valor fixo.", onde: { rotulo: "Criatura", href: "/Criatura" } },
      { data: "2026-06-10", texto: "Dotes Gerais entram com efeitos automáticos.", onde: { rotulo: "Criatura", href: "/Criatura" } },
      { data: "2026-06-10", texto: "Você agora escolhe Aptidões Amaldiçoadas num catálogo, e os efeitos entram na ficha.", onde: { rotulo: "Criatura", href: "/Criatura" } },
      { data: "2026-06-02", texto: "Treinamentos oficiais passam a aplicar seus efeitos sozinhos.", onde: { rotulo: "Criatura", href: "/Criatura" } },
    ],
  },
  {
    versao: "0.2",
    titulo: "Modelos Salvos e Rascunhos",
    notas: [
      { data: "2026-05-24", texto: "Artimanhas e bônus de origem passam a ser aplicados na ficha.", onde: { rotulo: "Criatura", href: "/Criatura" } },
      { data: "2026-05-24", texto: "Corrigido o cálculo de Atenção, que agora segue o bônus de Percepção.", onde: { rotulo: "Criatura", href: "/Criatura" } },
      { data: "2026-05-23", texto: "Cada combatente ganha ajustes de combate, como a Guarda Inabalável absorver dano antes da vida.", onde: { rotulo: "Encontros", href: "/Criatura/Encontros" } },
      { data: "2026-05-22", texto: "O rascunho é guardado automaticamente. Dá para copiar a ficha como texto ou JSON e importar criaturas.", onde: { rotulo: "Criatura", href: "/Criatura" } },
      { data: "2026-05-21", texto: "Ações e características podem ser salvas como modelo. Ao salvar uma criatura, o site avisa sobre erros e oferece atualizar os encontros que a usam.", onde: { rotulo: "Criatura", href: "/Criatura" } },
      { data: "2026-05-21", texto: "Na lista de encontros, você agora pode buscar, ordenar e arrastar para pastas.", onde: { rotulo: "Encontros", href: "/Criatura/Encontros" } },
    ],
  },
  {
    versao: "0.1.4",
    titulo: "Filtros e Imunidades",
    notas: [
      { data: "2026-05-19", texto: "A tela principal se adapta melhor ao celular.", onde: { rotulo: "Criatura", href: "/Criatura" } },
      { data: "2026-05-18", texto: "Você agora filtra fichas por Patamar, Grau, dificuldade e origem, seleciona várias de uma vez e acompanha o armazenamento.", onde: { rotulo: "Criatura", href: "/Criatura" } },
      { data: "2026-05-16", texto: "Encontros ganham visual novo e lista de imunidades a condições.", onde: { rotulo: "Encontros", href: "/Criatura/Encontros" } },
    ],
  },
  {
    versao: "0.1.3",
    titulo: "Correções e Uso no Celular",
    notas: [
      { data: "2026-05-06", texto: "Corrigida a falha ao inserir imagem na ficha. Carregar o retrato ficou mais simples, e as cores dos menus foram acertadas.", onde: { rotulo: "Criatura", href: "/Criatura" } },
      { data: "2026-05-06", texto: "Testes de Resistência passam a ser calculados do mesmo jeito em toda a ficha.", onde: { rotulo: "Criatura", href: "/Criatura" } },
      { data: "2026-05-06", texto: "Botões que não respondiam foram consertados, e a ficha e os Encontros ficaram melhores no celular.", onde: { rotulo: "Encontros", href: "/Criatura/Encontros" } },
    ],
  },
  {
    versao: "0.1.2",
    titulo: "Cálculos e Estado da Alma",
    notas: [
      { data: "2026-05-05", texto: "Surge a Integridade da Alma, com estados e dano que atinge a vida sem passar pela Guarda.", onde: { rotulo: "Encontros", href: "/Criatura/Encontros" } },
      { data: "2026-05-04", texto: "Ações ganham narrativa de ataque, tipo de alcance e conversão entre dados, Acerto e CD. Campos de texto se ajustam ao tamanho do que você escreve.", onde: { rotulo: "Criatura", href: "/Criatura" } },
      { data: "2026-05-04", texto: "As condições podem ter duração em rodadas ou receber um nome personalizado.", onde: { rotulo: "Encontros", href: "/Criatura/Encontros" } },
      { data: "2026-04-30", texto: "Os valores por Patamar e Grau foram corrigidos, e Acerto e CD passam a usar o atributo escolhido.", onde: { rotulo: "Criatura", href: "/Criatura" } },
    ],
  },
  {
    versao: "0.1.1",
    titulo: "Combate e Organização",
    notas: [
      { data: "2026-04-26", texto: "A criação de ações foi refeita, com tipo de ação e tipo de dano. A ficha ganha Aptidões Amaldiçoadas, Dotes Gerais e Treinamentos, e as criaturas podem ser exportadas.", onde: { rotulo: "Criatura", href: "/Criatura" } },
      { data: "2026-04-26", texto: "Fichas podem ser arrastadas entre pastas. Retratos, perícias e busca de encontros chegam às telas.", onde: { rotulo: "Criatura", href: "/Criatura" } },
      { data: "2026-04-24", texto: "Combate ganha Desafiando a Morte, filtro por pasta e a entrada de reforços no meio da luta.", onde: { rotulo: "Encontros", href: "/Criatura/Encontros" } },
    ],
  },
  {
    versao: "0.1",
    titulo: "Primeira Versão",
    notas: [
      { data: "2026-04-23", texto: "O Grimório estreia com o criador de criaturas e uma lista para guardar as fichas.", onde: { rotulo: "Criatura", href: "/Criatura" } },
      { data: "2026-04-23", texto: "Dá para montar um encontro e acompanhar Pontos de Vida, Energia Amaldiçoada, Guarda Inabalável e condições.", onde: { rotulo: "Encontros", href: "/Criatura/Encontros" } },
    ],
  },
];
