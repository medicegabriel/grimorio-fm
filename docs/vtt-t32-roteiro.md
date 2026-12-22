# T-32: roteiro do autor no projeto real (o mapa na Sala)

O que já está provado sem o projeto real: o banco (`prova-mapa-pglite.mjs`, seis contas) e as telas num Chrome com cinco
contas contra um banco de mentira. Este roteiro confere o que só existe no projeto real: o tempo real do Supabase, o Worker
da mídia, o login e a aba Rede.

Contas: **A** (Mestre, cria a Sala), **B** e **C** (jogadores). Se houver uma quarta, **D** entra e vira co-Mestre. Com três,
C faz as duas coisas: os passos 3 a 8 como jogador, depois o passo 9 como co-Mestre.

## 0. Antes

- O `supabase/salas.sql` atual aplicado e conferido.
- O Worker publicado (`docs/vtt-t33-roteiro.md`, passos 1 e 2) e `VITE_SALA_MIDIA_URL` na Vercel, com um build novo no ar.
- Anotar os interruptores: `select modelo_maximo_salas_novas, vtt_mapa from sala_interno.tetos;`
- Ligar só na janela de teste: `update sala_interno.tetos set modelo_maximo_salas_novas = 2, vtt_mapa = true;`
- Em cada aparelho, no console do site: `localStorage.setItem("dev_vtt", "1")`, e recarregar.

## 1. Montar o Encontro (aparelho A, fora da Sala)

1. Uma cena com dois pisos, imagem nos dois. No primeiro, uma parede que o divide ao meio e uma porta comum nela.
2. Quatro criaturas no primeiro piso: um **Orc** com a visão Oculta, um **Urso** com Esconder no Mapa, um **Lobo** visível
   do lado esquerdo e uma **Harpia** visível do lado direito.

## 2. Abrir a Sala (A)

1. Rede aberta, Abrir Sala, senha, Entrar na Sala.
2. **Conferir na Rede:** `gravar_cena` e os PUT em `/m/` terminam antes de `gravar_encontro`.
3. O mapa aparece com os quatro tokens, e o Urso meio apagado.

## 3. Os jogadores entram (B e C)

1. Entrar com a senha, marcar a ficha, Pôr na Sala. Sem token no mapa, a tela é a de sempre.
2. A coloca o personagem de B no primeiro piso, à direita da parede, e o de C no segundo piso.
3. Em até uns 5 segundos o mapa aparece para os dois, por cima da Ficha.

## 4. O que cada um vê

| Aparelho | Vê | Não vê |
|---|---|---|
| B | o lado direito, o próprio token e a Harpia | o Lobo, o Orc, o Urso, o token de C |
| C | o segundo piso e o próprio token | nada do primeiro piso |

Comparar B lado a lado com a Prévia de Jogador de B no aparelho de A. A borda pode diferir um pouco (quadrados de 16 px).

## 5. A aba Rede (B e C), o critério de aceite

Recarregar a página com a Rede aberta e Preserve Log ligado. Usar a busca da aba (Ctrl+F procura no corpo das respostas).

1. Em B, buscar o nome e o id do Orc: **nenhum resultado**. O id sai no aparelho de A, em `sala_tokens`.
2. Em B, `sala_vista_tokens`: só o token de B e a Harpia. O campo `versao` só vem preenchido no token de B.
3. Em B, buscar o id do segundo piso e, em C, o do primeiro: **nenhum resultado**.
4. Em WS, as mensagens do tempo real passam pela mesma busca, sem resultado.
5. Em B, os GET de `/m/`: só blocos do lado direito, e os da borda em `vistas/<conta de B>`. Copiar o endereço de um bloco do
   lado esquerdo (no aparelho de A) e pedir com o token de B: **403**.

O Urso aparece pelo nome na ordem de iniciativa, porque Esconder no Mapa esconde só o token. A posição dele não chega a B.

## 6. Jogar (B)

1. Encostar na porta e usar Abrir Porta: o lado esquerdo aparece, e o Lobo com ele.
2. Arrastar o próprio token: ele anda nos três aparelhos.
3. Arrastar atravessando a parede: **Caminho Bloqueado**, e o token fica no lugar.
4. Botão Voltar: a Ficha. Botão Mapa: o mapa de novo.
5. Repetir 6.1 a 6.4 num celular de verdade.

## 7. A luta, a aprovação e a Visão Compartilhada

1. A dá ao Orc a maior iniciativa e usa **Começar**. Com o Orc na vez, repetir a busca 5.1 em B e em C: nenhum resultado.
2. A muda o movimento para **Com Aprovação**. B arrasta o token: aparece **Movimento Aguardando Aprovação**, e o token não anda.
   A recusa: B vê **Movimento Recusado**. B pede de novo e A aceita: o token anda. Voltar para Livre.
3. A põe o token de C no primeiro piso, à esquerda da parede, e fecha a porta. B não vê o lado esquerdo.
4. A liga a **Visão Compartilhada**: B e C passam a ver os dois lados. Repetir 5.1 em B: o Orc continua sem aparecer.
5. A devolve C ao segundo piso, com a Visão Compartilhada ainda ligada, e repete 5.3: um piso não chega ao outro. Desligar.

## 8. Delegação (com o Orc na vez)

1. B, no menu do próprio token, delega a C por Mover e Agir, até o Fim do Turno.
2. Em B e em C, a resposta de `sala_delegacoes` não traz o id do Orc.
3. C move o token de B. B retoma, e C deixa de mover.

## 9. O co-Mestre

1. A promove D (ou C) a Mestre nos Controles da Sala. A tela vira a do Mestre, com o mapa e as imagens que ele não tem no
   aparelho.
2. Ele arrasta o Lobo: o token anda para A, e para B se estiver à vista.
3. A fecha a aba. Em até uns 20 segundos o aparelho do co-Mestre assume, e B continua recebendo os movimentos.
4. O co-Mestre fecha a aba também: B vê **Vista Pausada Sem Mestre**. A abre a Sala de novo, e o aviso some.

## 10. Perder o acesso e fechar

1. A rebaixa o co-Mestre a jogador, e depois remove essa conta da Sala: o mapa some do aparelho dela.
2. A fecha a Sala. Em Application, Local Storage de B, não sobra `sala_cache_v1:<sala>:vista`. Os arquivos do R2 ficam até a
   recuperação ou a faxina (Fechar não apaga nada).
3. **Devolver os interruptores** aos valores anotados no passo 0.
