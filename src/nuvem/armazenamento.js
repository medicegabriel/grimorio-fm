/* O que o menu Conta mostra do espaço das Salas (2026-12-24). A resposta vem de `meu_armazenamento()` (supabase/salas.sql):
   { faixa, validoAte, usadoBytes, contaBytes }. FOLHA, zero imports.

   Devolve null quando não há o que mostrar: resposta que não veio (o SQL ainda não foi colado) ou conta gratuita que nunca
   subiu imagem de Sala. */

const MB = 1024 * 1024;

function escrever(bytes) {
  if (bytes <= 0) return "0 MB";
  if (bytes < MB) return "Menos de 1 MB";
  if (bytes < 1024 * MB) return `${Math.floor(bytes / MB)} MB`;
  return `${String(Math.floor((bytes / (1024 * MB)) * 10) / 10).replace(".", ",")} GB`;
}

export function resumoDoArmazenamento(resposta) {
  const usado = Number(resposta?.usadoBytes);
  const total = Number(resposta?.contaBytes);
  if (!Number.isFinite(usado) || !Number.isFinite(total) || total <= 0) return null;
  const faixa = Number(resposta.faixa) || null;
  if (!faixa && usado <= 0) return null;
  const data = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(resposta.validoAte ?? ""));
  return {
    faixa: faixa ? `Apoio de R$ ${faixa}` : null,
    validade: faixa && data ? `Até ${data[3]}/${data[2]}/${data[1]}` : null,
    uso: `${escrever(usado)} de ${escrever(total)}`,
    porcento: Math.min(100, Math.floor((usado / total) * 100)),
    aviso: usado >= total ? "Espaço Cheio" : usado >= total * 0.9 ? "Espaço Quase Cheio" : null,
  };
}

/* O que o menu Conta escreve depois do botão Ativar Meu Apoio. Os estados vêm de server/apoiadores.js. Qualquer outro
   (aguarde, cota, indisponivel, falha de rede) pede para tentar depois. */
const AVISOS_DO_APOIO = {
  ativo: "Apoio Ativado",
  pendente: "Pagamento Pendente",
  nao_encontrado: "Nenhum Apoio neste E-mail",
  abaixo: "Valor Abaixo das Faixas",
  outra_conta: "Apoio Já Usado em Outra Conta",
  sem_email: "E-mail sem Confirmação",
  bloqueado: "Apoio Bloqueado",
};

export function avisoDoApoio(estado) {
  if (!estado) return null;
  return { texto: AVISOS_DO_APOIO[estado] ?? "Tente Mais Tarde", certo: estado === "ativo" };
}
