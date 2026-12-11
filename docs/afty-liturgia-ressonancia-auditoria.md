# Liturgia da Ressonância: análise de viabilidade

Data: 2026-11-07. Fonte: Texto colado.txt do anexo 543d5074-1344-49e8-ba48-fc24461e550c. Revisão da implementação local, sem geração de addon nem alteração de regras.

O Livro no caminho externo exigido não está acessível. SHA-256 e páginas não puderam ser confirmados. As conclusões abaixo descrevem o código local, não certificam conformidade integral com o livro. Consulta ao GitHub falhou por conexão.

## Resultado

É possível distribuir o Funcionamento Básico em funcionamentos e os modelos em feiticos de um addon. O JSON não cria por si só um sistema de eventos, seleção de destinatários, distância ou transferência de efeitos entre fichas. A biblioteca não equivale a nove habilidades totalmente automatizadas.

Custos básicos 0/5/8/12/20 PE, alcances 9/18/24/48 m, áreas de nível 3 e 5, dano em área 5d12/12d12 e cura em área 4d10/12d10 coincidem com as tabelas locais. Modificadores da ficha podem alterar os resultados finais. O Curativo já diferencia cura e PV temporários conforme Energia Reversa.

## Por habilidade

1. Alchimie Eid: Auxiliares possuem valores de nível 0 para ataque +1, TR +1 e prejuízo -1. Conferir a ação da variante prejudicial e o evento único no calculador completo. Consumo da próxima jogada, seleção de outra criatura e substituição entre Eids exigem controle explícito. Definir o marco exato de expiração.
2. Shining Presence: redução de 4 PE máximos é nativa para Passivo 2 no sistema de jogador, salvo isenções. Não é a regra geral das criaturas Afty. O gatilho por conjuração, identificação de Eid, destinatário e limite por rodada não são implementados simplesmente por efeitosPassivo. Não aplicar seus bônus permanentemente ao conjurador.
3. Vertrauen Melodie: cálculo de efeito Auxiliar RD, nível 2, duradoura de duas rodadas e dois tipos extras retorna RD 4 sem avisos. Aplicação ao aliado e encerramento ficam separados do cálculo.
4. Autosuggestion: efeito Auxiliar ataque, nível 2, imediata e Ação Bônus retorna +4 sem avisos. Definir se combina com +1 de Shining Presence, que é outra habilidade e não mera reaplicação da mesma fonte.
5. Blatt Blume: Mut e Rein têm bases nativas correspondentes. Wille não equivale ao empurrão nativo: este compra 6 m por dado e prevê metade no sucesso. Puxar 3 m e impedir todo deslocamento no sucesso precisa de adaptação explícita. Seleção apenas de inimigos em área requer validação própria, não decorre da tabela de dano.
6. Wind Einfallen: a condição nativa Lento reduz todas as formas de movimento à metade. Pode ser candidato a Dano no modo Somente Condição. Conferir duração, custo de condição e se a intenção inclui todas as formas de movimento, sem adicionar outros prejuízos.
7. Windhose: um efeito prejudicial e outro benéfico em destinatários diferentes não são automaticamente roteados pelo Auxiliar de Múltiplos Efeitos. O resolvedor de auxiliares ativos emite efeitos para a própria ficha. Conferir orçamento, resultados de resistência e consumo independente dos dois próximos ataques.
8. Satz Aurora: Auxiliares sustentados existem e nível 4 tem manutenção base de 2 PE. Teste isolado de efeito único sustentado, nível 4 e Ação Comum retorna ataque +6, Defesa +4 e prejuízo -4, sem avisos. Mut +4 precisa de configuração/adaptação específica. A aura móvel, saída do raio e troca de alvo por turno não são automatizadas por esse cálculo. A limitação geral de uma sustentação possui exceções por Sustentação Avançada e Mestre.
9. Requiem: Mut e Rein têm bases nativas correspondentes. Wille precisa das mesmas decisões sobre puxão, sucesso e orçamento de dados de Blatt Blume. Nível 5 não deve ser promovido automaticamente a Técnica Máxima.

## Decisões necessárias

- Eids: modelos separados ou mecanismo de variações com custo de vagas validado. variacaoDe é usado para Variação de Liberação, não comprova permissão para três modos gratuitos.
- Aura: decidir se aplica efeito na ativação ou somente no próximo início de turno, como escrito. Decidir se a trava de sustentação é própria desta habilidade ou deve respeitar as vagas normais.
- Cura temporária: explicitar duração e acúmulo dos PV temporários.
- Áreas: Blatt Blume é instantânea, portanto Wind Einfallen não pode impedir a saída de uma área persistente dessa habilidade. Pode, porém, preparar o posicionamento para uma conjuração posterior.
- Acúmulo: decidir interação entre habilidades diferentes que concedem bônus de ataque, sem presumir soma.
- Definir tratamento manual ou extensão do motor para gatilhos, destinatários, consumo e aura. Não substituir por bônus permanentes ou Personalizado apenas para reproduzir números.

## Evidência e limites

Inspecionados afty-addons.js, afty-feiticos.js, afty-dsl.js, afty-derive.js, afty-combate-conjurador.js e afty-condicoes.js. Executado calcularEfeitoAux com os campos internos efeito, duracao e acao para Melodie, Autosuggestion e as três manifestações de Aurora. Esses testes isolados não validam um pacote completo, orçamento de vagas nem fluxo no navegador. Sem mudanças no motor, sem commit ou push.
