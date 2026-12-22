# T-47: roteiro do autor no projeto real (extensões na Sala)

O que já está provado sem o projeto real: a lógica (`t-vtt-extensao.mjs`), o banco com dois Mestres e uma jogadora
(`supabase/prova-extensoes-pglite.mjs`), e num Chrome o isolamento do código e a tela, contra um banco de mentira. Este roteiro
confere o que só existe no projeto real: o tempo real do Supabase, o login e a aba Rede.

Contas: **A** (Mestre, cria a Sala), **D** (co-Mestre) e **B** (jogador).

## 0. Antes

- A ligação da T-47 aplicada e publicada. Sem ela a seção Extensões não aparece.
- Os interruptores e a chave `dev_vtt` como no passo 0 de `docs/vtt-t32-roteiro.md`, anotando os valores de hoje.
- Uma cena com três criaturas com token: **Ogro**, **Lobo** e um **Orc** com a visão Oculta. O personagem de B também no mapa.
- A abre a Sala, B entra, D entra e A promove D a Mestre.

## 1. Instalar e ativar (A)

1. Sala, seção Extensões, botão Luzes e Condições Visuais. Ela aparece na lista, desligada.
2. Ligar. Em D, a mesma extensão aparece ligada em poucos segundos, sem recarregar.
3. Em D a biblioteca do aparelho continua vazia: desligada a extensão, ela some da lista de D.

## 2. O fim do turno uma vez só (A e D com a Sala aberta)

1. A toca no Ogro em Queimando. O Ogro aparece aceso também em D.
2. A usa Começar, com o Ogro na vez. Anotar a Vida e a Vida Temporária do Ogro.
3. A usa Próximo Turno. No Registro sai **um** Dano no Ogro (ou um Dano Anulado, se a RD dele for maior que o dado), e A e D
   mostram a mesma Vida.
4. Dar a volta na ordem e deixar D usar Próximo Turno no fim do Ogro: de novo um Dano só.
5. Marcar o personagem de B e deixar B usar Encerrar Meu Turno: um Dano só, com A e D online.
6. Conferir no SQL Editor (só leitura), trocando o código da Sala. Nenhuma linha pode voltar:

       select operacao_id, count(*) from public.sala_operacoes
       where especie = 'operacao' and operacao_id like '%#luzes_e_condicoes%'
         and sala_id = (select id from public.salas where codigo = 'CODIGO')
       group by 1 having count(*) > 1;

## 3. A tocha

1. A toca no Lobo em Tocha. O Lobo passa a clarear em volta dele, e a luz anda com o token.
2. Se B vê o Lobo, vê também a luz. Tocar de novo apaga.
3. A toca no **Orc** em Tocha, com o Orc do lado que B enxerga. B vê o clarão, sem token e sem nome, e o id e o nome do Orc não
   aparecem na Rede de B. O centro do clarão é onde o Orc está: isso é decisão do autor, não defeito. Apagar.
4. A dá Caído ao Lobo e muda a visão dele para Aberta. B lê a Condição ao lado do nome do token. Desligada a extensão, ela some.

## 4. A aba Rede de B, o critério de aceite

Recarregar B com a Rede aberta e Preserve Log ligado, com o Orc marcado em Queimando. Buscar no corpo das respostas e em WS.
Resultado dentro de arquivo `.js` é o código do site e não conta.

1. `sala_extensoes`: vem uma linha, com o manifesto e os marcadores.
2. `sala_extensoes_mestre`: B não pede. `soMarcados` e `conteudo_mestre`: **nenhum resultado**.
3. O nome e o id do Orc: **nenhum resultado**, inclusive depois do fim do turno dele.
4. O id da macro (`luzes_e_condicoes.queimando`) aparece só dentro da sessão do próprio personagem de B, quando ele se queima.

## 5. Permissão fora do manifesto

1. Criar o arquivo `sem-permissao.json` com o texto abaixo e usar Instalar Extensão.

       {"id":"sem_permissao","nome":"Sem Permissão","versao":"1.0.0","permissoes":["desenhar"],
        "conteudo":{"publico":{},"mestre":{"macros":[{"id":"m","nome":"M","versao":1,"gatilho":"fimDoTurno",
        "passos":[{"rolar":{"formula":"1d6","guardar":"x"}}]}]}}}

2. Sai o aviso **Permissão Faltando**, e ela não entra na lista.

## 6. Extensão com código

1. Num terminal do computador de A, deixar rodando um servidor que só anota quem bate nele:

       node -e "require('http').createServer((q,r)=>{console.log('ACESSO',q.url);r.end()}).listen(5398)"

   Abrir `http://localhost:5398/controle` numa aba: o terminal escreve `ACESSO /controle`. Sem essa linha o teste não vale.
2. Criar `teste-codigo.json` e instalar. A lista mostra **(Código Externo)**.

       {"id":"teste_codigo","nome":"Teste de Código","versao":"1.0.0","permissoes":["lerCena","desenhar","ouvirEventos"],
        "conteudo":{"publico":{},"mestre":{"codigo":"grimorio.ouvir('fimDoTurno', async (e) => { try { await new Promise((ok, erro) => { const q = indexedDB.open('teste_t47'); q.onsuccess = ok; q.onerror = erro; }); console.log('banco PASSOU'); } catch { console.log('banco barrado'); } try { await fetch('http://localhost:5398/vazou', { mode: 'no-cors' }); console.log('rede PASSOU'); } catch { console.log('rede barrada'); } if (e.combatente) await grimorio.desenhar([{ forma: 'circulo', cor: '#ff0000', pontos: [[0,0],[90,0]], token: e.combatente.id }]); });"}}}

3. Ligar e usar Próximo Turno com uma criatura visível na vez. No console de A: `banco barrado` e `rede barrada`. No terminal:
   **nenhum** `ACESSO /vazou`. O círculo vermelho aparece no mapa de A e de D, e **não** aparece no de B.
4. D desliga a extensão. O círculo some nos dois aparelhos, e mais um Próximo Turno não escreve nada no console de A.
   Fechar o servidor do passo 1.

## 7. Desativar e fechar

1. A desliga Luzes e Condições Visuais com o Ogro marcado e a tocha acesa: a luz some, e o fim do turno do Ogro não dá mais Dano.
2. Em B, recarregar: `sala_extensoes` volta vazia.
3. Ligar de novo: as marcas de Queimando voltam.
4. Fechar a Sala e **devolver os interruptores** aos valores anotados.
