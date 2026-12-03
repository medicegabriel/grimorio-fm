/* Fichas por Link, o CONTRATO (etapa 0, 2026-12-02). Guia: docs/fichas-por-link.md.

   FOLHA, zero imports. O banco (etapa 1), a página do visitante (etapa 2) e o
   diálogo do dono (etapa 3) foram escritos em paralelo a partir daqui: nomes das
   funções do banco, códigos de recusa, formato do token, endereço e os textos de
   tela de cada estado. Mudou um nome aqui, muda no SQL e nas duas telas, e o
   asserts/t-link-projecao.mjs confere o que dá para conferir sem o banco.

   O token é guardado no banco e só o dono o lê de volta (D6). Um link ativo por
   ficha, sem expiração, e trocar revoga o antigo para sempre (D7). */

/** A versão do formato devolvido por `ler_ficha_por_link`. Sobe quando a forma de `{ versao, atualizadoEm, ficha }` mudar. */
export const VERSAO_CONTRATO = 1;

/* 32 bytes (dois gen_random_uuid() concatenados, gerados no SERVIDOR) em base64url
   sem preenchimento dão 43 caracteres. ⚠ Cada uuid v4 fixa 6 bits de versão e
   variante, então a entropia real é de 244 bits, e não 256. Sobra muito. */
export const REGEX_TOKEN = /^[A-Za-z0-9_-]{43}$/;
export const TAMANHO_TOKEN = 43;

/** O endereço do visitante é `/Ficha/<token>` (D5). A leitura aceita também `/ficha/`. */
export const PREFIXO_ROTA = "/Ficha/";
const CAMINHO = /^\/(?:Ficha|ficha)\/([^/]+)\/?$/;

export const tokenValido = (token) => typeof token === "string" && REGEX_TOKEN.test(token);

/**
 * O token de um `location.pathname`, ou `null`. Aceita `/Ficha/<t>` e `/ficha/<t>`,
 * com ou sem barra final. O token é sensível a caixa: nada aqui o normaliza.
 */
export function tokenDoCaminho(pathname) {
  if (typeof pathname !== "string") return null;
  const m = CAMINHO.exec(pathname);
  return m && tokenValido(m[1]) ? m[1] : null;
}

/** A URL que o dono copia. `origem` é o `location.origin` (com ou sem barra final). Token inválido devolve `null`. */
export function urlDoLink(origem, token) {
  if (typeof origem !== "string" || !origem || !tokenValido(token)) return null;
  return `${origem.replace(/\/+$/, "")}${PREFIXO_ROTA}${token}`;
}

/* D1: os quatro inventários elegíveis. A 2.5.2 (fm_creatures_v1) fica fora. O
   rulesVersion padrão de cada um está em link-projecao.js (PADRAO_DO_INVENTARIO). */
export const CHAVES_ACEITAS = Object.freeze([
  "fm_creatures_player_v1",
  "fm_creatures_afty_v1",
  "fm_creatures_eradeouro_v1",
  "fm_creatures_eclesiastes_v1",
]);
export const VERSOES_ACEITAS = Object.freeze(["player", "afty"]);

/* Espelha o LIMITE_LINHA de src/nuvem/nuvem-sync.js: ficha acima disso não sobe
   para a nuvem, logo não tem link. O assert lê o texto de lá e compara. */
export const LIMITE_FICHA_NUVEM = 1_900_000;

/** Os nomes das cinco funções do banco (schema `public`). Assinaturas em docs/fichas-por-link.md. */
export const RPC = Object.freeze({
  LER: "ler_ficha_por_link",
  LINK_DA_FICHA: "link_da_ficha",
  CRIAR: "criar_link_ficha",
  TROCAR: "trocar_link_ficha",
  REVOGAR: "revogar_link_ficha",
});

/* As assinaturas das cinco funções (etapa 4, 2026-12-02). O PostgREST acha a função pelos NOMES dos argumentos do corpo
   JSON: um argumento renomeado de um lado só vira PGRST202 ("Indisponível") sem erro nenhum. Por isso os dois clientes
   montam o corpo daqui (`corpoDaRpc`) e o asserts/t-link-projecao.mjs compara com o texto da migração. Todos os
   argumentos são `text`. `papeis` é quem recebe o `grant execute`. */
export const ASSINATURAS = Object.freeze({
  [RPC.LER]: Object.freeze({ args: Object.freeze(["p_token"]), devolve: "jsonb", papeis: Object.freeze(["anon", "authenticated"]) }),
  [RPC.LINK_DA_FICHA]: Object.freeze({ args: Object.freeze(["p_chave", "p_id"]), devolve: "jsonb", papeis: Object.freeze(["authenticated"]) }),
  [RPC.CRIAR]: Object.freeze({ args: Object.freeze(["p_chave", "p_id"]), devolve: "jsonb", papeis: Object.freeze(["authenticated"]) }),
  [RPC.TROCAR]: Object.freeze({ args: Object.freeze(["p_chave", "p_id"]), devolve: "jsonb", papeis: Object.freeze(["authenticated"]) }),
  [RPC.REVOGAR]: Object.freeze({ args: Object.freeze(["p_chave", "p_id"]), devolve: "boolean", papeis: Object.freeze(["authenticated"]) }),
});

/** O corpo JSON de uma chamada, com os valores na ordem de `ASSINATURAS[funcao].args`. */
export function corpoDaRpc(funcao, ...valores) {
  return Object.fromEntries(ASSINATURAS[funcao].args.map((nome, i) => [nome, valores[i]]));
}

/* As recusas das funções do DONO, levantadas com `raise exception '<código>'`
   (SQLSTATE P0001). A leitura do visitante nunca levanta: devolve null (D9). */
export const ERROS = Object.freeze({
  CONTA_ANONIMA: "link_conta_anonima",
  FICHA_AUSENTE: "link_ficha_ausente",
  TIPO_NAO_SUPORTADO: "link_tipo_nao_suportado",
});

/* Os estados de cada tela. A lista e o que leva a cada um estão no guia,
   seções "Estados do Visitante" e "Estados do Dono". */
export const ESTADOS_VISITANTE = Object.freeze({
  CARREGANDO: "carregando",
  PRONTA: "pronta",
  INDISPONIVEL: "indisponivel",
  SEM_CONEXAO: "sem_conexao",
  VERSAO_NOVA: "versao_nova",
});

export const ESTADOS_DONO = Object.freeze({
  SEM_CONTA: "sem_conta",
  CONTA_ANONIMA: "conta_anonima",
  ENVIANDO: "enviando",
  GRANDE_DEMAIS: "grande_demais",
  NAO_SUPORTADA: "nao_suportada",
  CARREGANDO: "carregando",
  SEM_LINK: "sem_link",
  COM_LINK: "com_link",
  CONFIRMAR_TROCA: "confirmar_troca",
  CONFIRMAR_REVOGACAO: "confirmar_revogacao",
  ERRO: "erro",
  /* Pedido do autor na etapa 3 ("Contrato, com extras"), trazido para o contrato na etapa 4: a função não existe no
     banco (PGRST202, o SQL ainda não foi colado) ou o build não tem a nuvem. */
  INDISPONIVEL: "indisponivel",
});

/* Os rótulos de tela. Title Case, sem ponto e vírgula, sem travessão, sem texto
   explicativo (AGENTS.md, seção 3). O aviso de cada estado vai com <AlertTriangle/>. */
export const TEXTOS = Object.freeze({
  visitante: Object.freeze({
    carregando: "Abrindo a Ficha",
    indisponivel: "Link Indisponível",
    sem_conexao: "Sem Conexão",
    versao_nova: "Ficha de Versão Mais Nova",
    tentarDeNovo: "Tentar de Novo",
    soLeitura: "Só Leitura",
    atualizadaEm: "Atualizada em",
    abrirFichaFM: "Abrir o FichaFM",
  }),
  dono: Object.freeze({
    botao: "Compartilhar",
    titulo: "Compartilhar Ficha",
    sem_conta: "Entre para Compartilhar",
    conta_anonima: "Entre com Google ou Discord",
    // Os dois botões de provedor, no lugar de um "Entrar" só (autor, etapa 3).
    entrarGoogle: "Entrar com Google",
    entrarDiscord: "Entrar com Discord",
    enviando: "Sincronizando a Ficha",
    grande_demais: "Ficha Grande Demais para a Nuvem",
    nao_suportada: "Ficha Não Compartilhável",
    carregando: "Carregando o Link",
    sem_link: "Nenhum Link Ativo",
    com_link: "Link Ativo",
    criar: "Criar Link",
    copiar: "Copiar Link",
    copiado: "Link Copiado",
    // A folha de envio do aparelho (`navigator.share`), só onde ela existe (autor, etapa 3).
    enviarLink: "Enviar Link",
    trocar: "Trocar Link",
    revogar: "Revogar Link",
    confirmar_troca: "O Link Atual Deixa de Funcionar",
    confirmar_revogacao: "O Link Deixa de Funcionar",
    confirmar: "Confirmar",
    cancelar: "Cancelar",
    revogado: "Link Revogado",
    erro: "Não Foi Possível Falar com a Nuvem",
    indisponivel: "Compartilhamento Indisponível",
    tentarDeNovo: "Tentar de Novo",
    ultimaSincronizacao: "Última Sincronização",
    fechar: "Fechar",
  }),
});
