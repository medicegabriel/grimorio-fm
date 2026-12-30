/* CRIAR SALA EM UM PASSO (2026-12-28). Nome, senha e pronto: o Encontro nasce por trás. Sem React.

   `abrirSalaDoEncontro` (sala-encontro.js) procura o Encontro em `lista.encontros`, e o que `criar` acabou de pôr ainda não chegou ao
   retrato da tela. Por isso a chamada leva uma vista da lista com ele na frente.

   QUANDO FALHA. Recusa do banco sem Sala criada: o Encontro que nasceu para ela sai da lista, e nada sobra. Falha de rede: ele fica,
   porque a Sala pode ter nascido e só a resposta se perdeu, e a próxima tentativa usa o mesmo. Sala criada e Encontro não publicado
   (a rede caiu no meio): a Sala é fechada para não prender a vaga, e se nem isso passar ela aparece em Minhas Salas. */

export const SENHA_MINIMA = 4; // a conta do banco (`criar_sala`) e das outras telas da Sala
export const SENHA_MAXIMA = 64;
export const senhaValida = (s) => s.length >= SENHA_MINIMA && s.length <= SENHA_MAXIMA;
export const NOME_PADRAO = "Novo Encontro";

const recusaDoBanco = (e) => !!e?.codigo && !e.rede;

/**
 * `abrir({ lista, encontroId, senha })` devolve `{ salaId, codigo }`. `pendente` é `{ id }`, guardado por quem chama entre uma
 * tentativa e outra: o Encontro que nasceu aqui e ainda não tem Sala.
 */
export async function criarSalaEmUmPasso({ lista, nome, senha, encontroId = null, pendente = {}, abrir, fechar = null }) {
  const nomeFinal = String(nome ?? "").trim() || NOME_PADRAO;
  const id = encontroId ?? pendente.id ?? null;
  let encontro = id ? lista.encontros.find((e) => e.id === id) ?? null : null;
  if (!encontro) {
    if (encontroId) throw Object.assign(new Error("Encontro Ausente"), { codigo: "Encontro Ausente" });
    encontro = lista.criar({ nome: nomeFinal });
    if (!encontro) throw Object.assign(new Error("Lista de Encontros Ilegível"), { codigo: "Lista de Encontros Ilegível" });
    pendente.id = encontro.id;
  }
  const nasceuAqui = pendente.id === encontro.id;
  const antes = encontro.sala ?? null;
  let salaCriada = null;
  // A Sala leva o nome do Encontro, então os dois ficam com o nome escrito aqui.
  const comNome = { ...encontro, nome: nomeFinal };
  const vista = {
    ...lista,
    encontros: [comNome, ...lista.encontros.filter((e) => e.id !== encontro.id)],
    atualizar: (alvo, fn) => {
      if (alvo === encontro.id) {
        const proximo = typeof fn === "function" ? fn(comNome) : { ...comNome, ...fn };
        if (proximo?.sala?.id && proximo.sala.id !== antes?.id) salaCriada = proximo.sala.id;
      }
      lista.atualizar(alvo, fn);
    },
  };
  try {
    const r = await abrir({ lista: vista, encontroId: encontro.id, senha });
    if (encontro.nome !== nomeFinal) lista.atualizar(encontro.id, (e) => ({ ...e, nome: nomeFinal }));
    delete pendente.id;
    return r;
  } catch (erro) {
    let sobrouSala = !!salaCriada;
    if (salaCriada && fechar) {
      try {
        await fechar(salaCriada);
        sobrouSala = false;
        lista.atualizar(encontro.id, (e) => ({ ...e, sala: antes }));
      } catch { /* a Sala fica em Minhas Salas, com o Fechar no menu dela */ }
    }
    if (nasceuAqui && !sobrouSala && recusaDoBanco(erro)) {
      lista.remover(encontro.id);
      delete pendente.id;
    }
    throw erro;
  }
}

/* ---------- o rascunho que atravessa o login ---------- */

/* Entrar com Google ou Discord sai da página. O diálogo volta aberto pelo que ficou aqui, na aba (`sessionStorage`), por 15
   minutos. Nunca a senha. Ele só sai ao fechar o diálogo: a leitura tardia da nuvem recarrega a página depois do login. */
export const CHAVE_RASCUNHO = "fm_criar_sala_v1";
const VALE = 15 * 60000;

export function guardarRascunho({ nome = "", encontroId = null, grupo = null }, armazem = globalThis.sessionStorage, agora = Date.now()) {
  try { armazem.setItem(CHAVE_RASCUNHO, JSON.stringify({ nome, encontroId, grupo, em: agora })); } catch { /* sem armazenamento: o diálogo não volta sozinho */ }
}

export function lerRascunho(grupo, armazem = globalThis.sessionStorage, agora = Date.now()) {
  try {
    const r = JSON.parse(armazem.getItem(CHAVE_RASCUNHO) ?? "null");
    if (!r || r.grupo !== grupo || !(agora - r.em < VALE)) return null;
    return { nome: String(r.nome ?? ""), encontroId: typeof r.encontroId === "string" ? r.encontroId : null };
  } catch { return null; }
}

export function esquecerRascunho(armazem = globalThis.sessionStorage) {
  try { armazem.removeItem(CHAVE_RASCUNHO); } catch { /* ignora */ }
}
