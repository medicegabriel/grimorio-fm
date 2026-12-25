# T-45: roteiro do autor no projeto real (notas e materiais com público)

O que já está provado sem o projeto real: o banco (`supabase/prova-notas-pglite.mjs`, sete contas) e as telas num Chrome com
quatro contas contra um banco de mentira, numa cópia do site com as três ligações. Este roteiro confere o que só existe no
projeto real: o tempo real do Supabase, o Worker da mídia, o login e a aba Rede.

Não há SQL novo. Vale o `supabase/salas.sql` que já está aplicado.

Contas: **A** (Mestre, cria a Sala), **B** e **C** (jogadores). B num computador, C num celular.

## 0. Antes

- As três ligações aplicadas (`SalaPagina.jsx`, `MapaDoJogador.jsx` e `EncontroTela.jsx`) e um build novo no ar.
- O Worker publicado e `VITE_SALA_MIDIA_URL` na Vercel (`docs/vtt-t33-roteiro.md`). Sem ele, o texto funciona e a opção
  Imagem fica apagada.
- Anotar os interruptores: `select modelo_maximo_salas_novas, vtt_mapa from sala_interno.tetos;`
- Ligar só na janela de teste: `update sala_interno.tetos set modelo_maximo_salas_novas = 2, vtt_mapa = true;`
- Em cada aparelho, no console do site: `localStorage.setItem("dev_vtt", "1")`, e recarregar.

## 1. Preparar

1. A abre uma Sala com uma cena de **dois pisos**. No primeiro, uma parede no meio e uma porta fechada nela.
2. B e C entram, trazem o personagem. A coloca os dois no primeiro piso, o de B à esquerda da parede e o de C à direita.
   C nunca vai ao segundo piso durante o roteiro.
3. Em B e C, abrir a aba Rede do navegador (no celular, pelo computador com `chrome://inspect`), filtro `rest/v1`.

## 2. Nota do Mestre

Em A: painel **Notas**, **Nova Nota**, **Salvar**, **Prender no Mapa** e tocar no mapa. Fazer quatro (a solta, sem prender, chega ao
público sem depender do lugar):

| Nota | Onde | Público |
|---|---|---|
| Segredo | ao lado de B | Só o Mestre |
| Para B | ao lado de B | Jogadores Escolhidos, B |
| Para C | ao lado de C | Jogadores Escolhidos, C |
| Aviso | ao lado de B | Todos |

**Conferir:** B vê "Para B" e "Aviso". C vê só "Para C". Na Rede de B e de C, procure pela palavra **Segredo** em todas as
respostas: não pode aparecer em nenhuma. Em B, procurar "Para C" também não acha nada.

## 3. Nota de jogador

1. B cria uma nota "Minha" com público **Eu e o Mestre**. A vê em até 2 segundos, com "B · Autor e Mestre". C não vê, e a
   palavra não aparece na Rede de C.
2. B troca o público para **Todos**. C passa a ver em até 2 segundos, **mesmo com a porta fechada**: a nota de jogador chega a
   quem está no público e já viu alguma parte daquele piso, e não só a quem enxerga o ponto.
3. C tenta mexer na nota de B: não há botão Editar nem Apagar.
4. A escreve no texto da nota privada de B e salva. Ela continua só de B e do Mestre.
5. A apaga a nota de B. Some das três telas.
6. A leva o personagem de B ao segundo piso. B cria lá a nota "Lá Embaixo" com público **Todos**. C **não** vê, e a palavra não
   aparece na Rede de C. A traz B de volta.

**Na Rede:** as leituras são `sala_desenhos`, e a resposta de C nunca traz a linha privada de B.

## 4. Desenho

1. B desenha do lado dele. A vê, e C também, mesmo com a porta fechada (mesma regra da nota de jogador).
2. A desenha na camada pública: B e C veem, mesmo atrás da parede. A desenha na camada do Mestre: ninguém além de A vê, e a cor escolhida não aparece em
   nenhuma resposta de `sala_desenhos` em B.

## 5. Material de texto

1. A: painel **Materiais**, **Novo Material**, Texto, "Carta de B", Jogadores Escolhidos, B, **Mostrar**.
2. **Conferir:** a janela abre sozinha em B. Em C nada aparece, e a resposta de `sala_materiais` em C é `[]`.
3. B fecha a janela. O botão **Materiais** (canto de baixo, à esquerda) a reabre.
4. B recarrega a página: a janela não abre sozinha, o botão continua.
5. A toca em **Mostrar de Novo**: a janela reabre em B.

## 6. Material de imagem

1. A mostra uma imagem a Todos. B e C recebem a janela.
2. **Público**, só C. **Conferir:** some de B (janela, botão da lista e linha). Na Rede de B, pegar o endereço `/m/<sala>/materiais/`
   do passo anterior e repetir a requisição (botão direito, Replay XHR): tem de voltar **403**.
3. **Esconder.** C perde a imagem e o mesmo endereço volta 403 para ele.

Um **200** nos passos 2 ou 3 é vazamento de verdade: o Worker não guarda cache (`private, no-store`) e pergunta ao banco a cada
pedido. Pare o roteiro e avise.

## 7. No celular (C)

1. Botão de ferramentas, **Notas**: os botões têm altura de dedo e nada passa da largura da tela.
2. **Nova Nota** fecha a folha, o toque no mapa põe o alfinete, e a folha reaberta deixa editar.
3. Com a folha aberta, o botão Materiais não fica por cima dela.
4. Com a janela do material aberta, o Voltar do aparelho fecha só a janela.

## 8. Depois

`update sala_interno.tetos set modelo_maximo_salas_novas = <o anotado>, vtt_mapa = <o anotado>;` e fechar a Sala.
