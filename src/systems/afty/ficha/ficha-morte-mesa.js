/* O TESTE DE MORTE E A MEDICINA NA TELA (feedback do leer, 2026-12-23). Livro p.313.
   A ponte entre os botões e as operações do CL2: rola o d20 da Ficha e entrega o resultado ao núcleo, que é quem decide. */
import { CD_TESTE_DE_MORTE, cdDeMedicina, estaMorrendo } from "./ficha-vital";
import { estabilizaPorMedicina } from "./ficha-morte";
import { rolaTesteDeMorteComTreino } from "./ficha-conteudo-treino-resistencia";
import { prepararRolagemEspecializacao } from "./ficha-especializacoes";
import { registraRolagem } from "./ficha-sessao";
import { rolarTeste } from "./ficha-rolagem";
import { usandoEmMesa } from "./ficha-modo-mesa";
import { usa } from "./ficha-uso";

/** Nas Portas da Morte, sem contar o Restringido de pé por Mesmo Morto, que não rola o teste. */
export const nasPortasDaMorte = (sessao) => estaMorrendo(sessao?.vital) && sessao.especializacaoSessao?.modoMorte !== "mesmo_morto";

/** A CD de Medicina de um corpo caído, ou `null` de quem não está nas Portas. */
export const cdParaEstabilizar = (sessao) => (nasPortasDaMorte(sessao) ? cdDeMedicina(sessao.vital.saldo) : null);

/** O teste abre no começo do turno. Em Usando em Mesa a Ficha não passa turno, e quem diz a hora é a mesa. */
export const podeRolarMorte = (sessao) => nasPortasDaMorte(sessao) && (sessao.vital.testePendente || usandoEmMesa(sessao));

/** A linha Teste de Morte do derive: o d20 puro, mais o que mexe nele (a Exaustão tira o Nível). */
export const bonusDoTesteDeMorte = (derived) => derived?.testes?.manobras?.find((m) => m.id === "morte")?.executar ?? 0;

export function rolaMorteDaFicha(sessao, derived, { modo = "normal", rng } = {}, pedido = {}) {
  if (!podeRolarMorte(sessao)) return { sessao, aplicado: false, erro: "Sem Teste de Morte Pendente" };
  const rolagem = rolarTeste(prepararRolagemEspecializacao({ tipo: "teste", rotulo: "Teste de Morte", detalhe: "Portas da Morte",
    bonus: bonusDoTesteDeMorte(derived), cd: CD_TESTE_DE_MORTE, modo }, sessao, derived), rng);
  const resultado = Math.min(20, Math.max(1, rolagem.total));
  const r = rolaTesteDeMorteComTreino(sessao, derived, { natural: resultado, forcar: usandoEmMesa(sessao) }, pedido);
  if (!r.aplicado) return r;
  return { ...r, rolagem, sessao: registraRolagem(r.sessao, r.falhaIgnorada
    ? { ...rolagem, fontes: [{ label: "Treino de Resistência", texto: "Ignora a Primeira Falha" }] } : rolagem) };
}

export const medicinaDaFicha = (derived) => derived?.testes?.pericias?.find((p) => p.id === "medicina") ?? null;

/** Primeiros socorros num aliado caído: uma ação comum e o teste de Medicina de quem socorre (sem exigir treino, p.286). */
export function socorreAliado(sessao, derived, sessaoAlvo, derivedAlvo, { nome = null, modo = "normal", rng } = {}, pedido = {}) {
  const cd = cdParaEstabilizar(sessaoAlvo);
  const linha = medicinaDaFicha(derived);
  if (cd == null) return { sessao, aplicado: false, erro: "Fora das Portas da Morte" };
  if (!linha) return { sessao, aplicado: false, erro: "Medicina Indisponível" };
  const uso = usa(sessao, derived, { id: "primeiros-socorros", nome: "Medicina", acao: "comum" }, pedido);
  if (!uso.aplicado) return uso;
  const rolagem = { ...rolarTeste(prepararRolagemEspecializacao({ tipo: "teste", rotulo: "Medicina", detalhe: nome ? `Estabilizar ${nome}` : "Estabilizar",
    periciaId: "medicina", bonus: linha.bonus, dados: linha.dadosExtras, margem: linha.margemCritico, minimoNatural: linha.minimoNatural, cd, modo },
  sessao, derived), rng), consequenciasAplicadas: true };
  const alvo = estabilizaPorMedicina(sessaoAlvo, derivedAlvo, { sucesso: rolagem.sucesso }, pedido);
  if (!alvo.aplicado) return { ...alvo, sessao };
  return { ...uso, sessao: registraRolagem(uso.sessao, rolagem), sessaoAlvo: alvo.sessao, rolagem, cd, estabilizou: alvo.estabilizou };
}
