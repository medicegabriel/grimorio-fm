import { useCallback, useEffect, useRef, useState } from "react";
import { UserPlus } from "lucide-react";
import { ENCONTRO_STATUS, LADO } from "../afty-encontro";
import { FORMA_LIVRE, TIPO, VISAO, combatenteDe, idNovo } from "../modelo";
import { colocarDaBandeja, ladoEmQuadrados } from "../vtt/tokens";
import { passoDaTrocaDeCena } from "../vtt/pisos";
import { VISAO_REVELADA } from "../vtt/ferramentas/revelar-ao-ser-visto";
import {
  ABA, IMAGENS_ACEITAS, MAPAS_ACEITOS, gradeNaCena, lugarDaImagemNova, marcaDaGrade, nomeDoArquivo, passoDaGrade, passoDaTrocaDeImagem, separarArquivos, textoMB,
} from "../vtt/gaveta";
import { celulaDe } from "../vtt/telas/geometria";
import { pisoDaCena } from "../vtt/telas/mapas";
import { TIPOS_DA_GAVETA, depositoDoAparelho } from "../vtt/midia";
import { importarImagem, inspecionarMapa } from "../vtt/importar/imagem";
import { comImagemDecodificada, inspecionarImagem } from "../vtt/importar/limites";
import { lojaDeCenasDoAparelho } from "../vtt/cena-loja";
import GavetaDoMapa from "../vtt/telas/GavetaDoMapa";
import CalibrarMapa from "../vtt/telas/CalibrarMapa";
import { AbrirMapaSalvo, DestinoDoMapa, EscolhaDaImagem, Fantasma, ImagemDoToken, NovoToken, PecaNaMao, RevelarToken, SolteAqui } from "../vtt/telas/pecas-da-gaveta";
import { useArrastarPeca, useSoltarArquivos } from "../vtt/telas/soltar";
import { Confirmar, Dialogo } from "./pecas-encontro";

/* A GAVETA DO MAPA LIGADA AO ENCONTRO (2026-12-28): o que cada peça faz quando cai no mapa, o arquivo solto e o que fica guardado
   neste aparelho. As contas são de `vtt/gaveta.js`, o depósito é o de `vtt/midia.js`, e as telas são de `vtt/telas/`. Carregado com o
   mapa (`TelaDoMapa`), então quem não o abre não baixa nada disto.

   PÔR UM TOKEN são duas gravações, o combatente e a posição, e o id do combatente nasce aqui para a segunda achar a primeira: a
   posição espera o combatente aparecer no Encontro. Se a segunda falhar, ele fica em Fora do Mapa.

   A IMAGEM DE UM TOKEN QUE JÁ EXISTE (2026-12-29) é a `arte` do combatente, de qualquer tipo, por `acoes.definirArte`: soltar uma imagem em
   cima dele oferece usá-la nele, e os itens Formato e Trocar Imagem do menu chegam por `imagemDoToken`.

   Nenhuma imagem sai daqui para a Sala: a do mapa sobe com a cena e a do token com os retratos, os dois por `criarMidiaDaSala`. */

const SEM_LER = "Não Foi Possível Ler o Arquivo";
const SEM_GRAVAR = "Não Foi Possível Gravar a Imagem";
const NAO_ACEITO = "Arquivo Não Aceito";
const LADO_DA_ARTE = 512;

const TOPO = Object.freeze({ x: 50, y: 0 }); // onde o token redondo recorta a foto alta

/* A arte do token: a imagem inteira, reduzida, em WebP. Quem a recorta em círculo é o desenho, para o formato mudar depois. O original não fica. */
async function arteDoToken(arquivo) {
  const r = await comImagemDecodificada(arquivo, (imagem) => {
    const f = Math.min(1, LADO_DA_ARTE / Math.max(imagem.width, imagem.height));
    const [width, height] = [imagem.width, imagem.height].map((v) => Math.max(1, Math.round(v * f)));
    const tela = Object.assign(document.createElement("canvas"), { width, height });
    const c = tela.getContext("2d");
    c.imageSmoothingQuality = "high";
    c.drawImage(imagem, 0, 0, width, height);
    return new Promise((ok) => { tela.toBlob((blob) => ok(blob && { blob, largura: width, altura: height }), "image/webp", 0.9); });
  });
  return r.ok ? r.valor : null;
}

/** Guarda e põe na gaveta. Volta `{ ok, sha256 }` ou `{ ok: false, aviso }`. */
async function guardarNaGaveta(arquivo, tipo, nome) {
  try {
    const ficha = await inspecionarImagem(arquivo);
    if (!ficha.ok) return { ok: false, aviso: ficha.aviso ?? SEM_LER };
    let [blob, largura, altura] = [arquivo, ficha.largura, ficha.altura];
    if (tipo === TIPOS_DA_GAVETA.TOKEN) {
      const arte = await arteDoToken(arquivo);
      if (!arte) return { ok: false, aviso: SEM_LER };
      ({ blob, largura, altura } = arte);
    }
    const deposito = depositoDoAparelho();
    const r = await deposito.guardar(blob, { largura, altura, nomeOriginal: arquivo.name ?? null });
    if (!r.ok) return { ok: false, aviso: r.aviso ?? SEM_GRAVAR };
    const posta = await deposito.porNaGaveta(r.sha256, { tipo, nome });
    return posta.ok ? { ok: true, sha256: r.sha256 } : { ok: false, aviso: posta.aviso ?? SEM_GRAVAR };
  } catch { return { ok: false, aviso: SEM_LER }; }
}

/** O que este aparelho guarda: as Cenas Salvas e as imagens da gaveta. */
export function useGuardados(revisao, cenaAtiva = null) {
  const [lidos, setLidos] = useState({ mapas: [], guardadas: [] });
  useEffect(() => {
    let vivo = true;
    const deposito = depositoDoAparelho();
    Promise.all([lojaDeCenasDoAparelho().listar(), deposito.listar(), deposito.daGaveta()]).then(([indice, registros, guardadas]) => {
      if (!vivo) return;
      const peso = new Map(registros.map((r) => [r.miniatura ?? r.sha256, r.bytes]));
      setLidos({
        guardadas,
        mapas: indice.entradas.filter((e) => !e.futura && !e.ilegivel).map((e) => ({
          chave: `mapa:${e.id}`, tipo: "mapa", cenaId: e.id, nome: e.nome || "Cena", midia: e.miniatura,
          detalhe: peso.has(e.miniatura) ? textoMB(peso.get(e.miniatura)) : null, atual: e.id === cenaAtiva, parada: e.id === cenaAtiva,
        })),
      });
    }).catch(() => {});
    return () => { vivo = false; };
  }, [revisao, cenaAtiva]);
  return lidos;
}

/** O que as imagens da Sala usam, `{ usado, teto }`, relido quando algo pode ter subido. Null fora da Sala. */
export function useUsoDaSala(ler, revisao) {
  const [uso, setUso] = useState(null);
  useEffect(() => {
    if (!ler) return undefined;
    let vivo = true;
    ler().then((u) => { if (vivo && u) setUso(u); }).catch(() => {});
    return () => { vivo = false; };
  }, [ler, revisao]);
  return ler ? uso : null;
}

/**
 * Volta `{ gavetaDeBaixo, naMao, preso, mapaRef, camadas, ajustarGrade, imagemDoToken }`, os encaixes da moldura e o que vai por cima dela.
 * `ajustarGrade` reabre a calibração do mapa do piso, ou é null sem imagem. `imagemDoToken` é o que o menu do token chama. `ligada` é falsa no
 * Finalizado e na Prévia de Jogador. `lugarLivre(cena, tokens, lado, pisoId, perto)` e `encaixar(ponto, { lado })` são da tela, e `editarCena(passo)` é a
 * edição que vale agora (a da Sala, a das notas ou a do aparelho).
 */
export function useGaveta({
  ligada, estado, sala, grupo, cena, pisoId, loja, tokens, espacos, bandeja, retratoDe, selecao, selecionar, avisar, lugarLivre, encaixar, editarCena, aoImportar, noToque,
}) {
  const { encontro, acoes, inventario } = estado;
  const piso = pisoDaCena(cena, pisoId);
  const emLuta = encontro.status === ENCONTRO_STATUS.ATIVO;
  const mapaRef = useRef(null);
  const [aberta, setAberta] = useState(() => !noToque && window.innerWidth >= 1000 && bandeja.length > 0 && tokens.length === 0);
  const [aba, setAba] = useState(() => (bandeja.length > 0 ? ABA.TOKENS : ABA.MAPAS));
  const [revisao, setRevisao] = useState(0);
  const [naMao, setNaMao] = useState(null); // a peça escolhida no dedo
  const [escolha, setEscolha] = useState(null); // a imagem solta: { arquivo | midia, nome, ficha, ponto, alvo }
  const [calibrando, setCalibrando] = useState(null); // { arquivo, nome, ficha }
  const [destino, setDestino] = useState(null); // e a grade marcada: { arquivo, nome, ficha, grade, antiga }
  const [ajustando, setAjustando] = useState(null); // a grade do mapa do piso: { arquivo | null, ficha, mapa, inicial }
  const [novo, setNovo] = useState(null); // o token sem ficha: { arquivo | midia, nome, ponto }, sem imagem quando faltam as duas
  const [trocando, setTrocando] = useState(null); // o id do token que troca de imagem
  const [aAbrir, setAAbrir] = useState(null); // o mapa salvo
  const [aTirar, setATirar] = useState(null);
  const [pede, setPede] = useState(null); // a iniciativa de quem entra com a luta ativa: { nome, ponto, id | entrada }
  const [oculto, setOculto] = useState(null); // o que acabou de cair no mapa sem os jogadores verem
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState(null);

  const mudou = () => setRevisao((n) => n + 1);
  const { mapas, guardadas } = useGuardados(revisao, cena.id);
  const uso = useUsoDaSala(sala?.lerUso ?? null, `${revisao}:${aberta}:${Boolean(destino)}:${sala?.revisaoDaMidia ?? 0}`);
  const { TOKEN, IMAGEM } = TIPOS_DA_GAVETA;

  /* ---- as peças ---- */

  const guardada = (tipo) => (g) => ({
    chave: `${tipo}:${g.sha256}`, tipo, sha: g.sha256, nome: g.nome, midia: g.miniatura, foco: TOPO, largura: g.largura, altura: g.altura, tirar: () => setATirar(g),
    detalhe: tipo === "imagem" ? textoMB(g.bytes) : null,
  });
  const foraDoMapa = bandeja.map((id) => {
    const c = combatenteDe(encontro, id);
    return { chave: `fora:${id}`, tipo: "fora", id, nome: c.nome, titulo: `Colocar ${c.nome} no Mapa`, ...retratoDe(c) };
  });
  const meusTokens = guardadas.filter((g) => g.tipo === TOKEN).map(guardada("token"));
  const imagens = guardadas.filter((g) => g.tipo === IMAGEM).map(guardada("imagem"));
  const daSala = mapas.some((m) => m.atual) ? [] : [{ chave: `mapa:${cena.id}`, tipo: "mapa", cenaId: cena.id, nome: cena.nome || "Cena", midia: cena.miniatura ?? null, atual: true, parada: true }];
  const grupos = {
    [ABA.MAPAS]: [{ pecas: [...daSala, ...mapas] }],
    [ABA.TOKENS]: [{ titulo: "Fora do Mapa", pecas: foraDoMapa }, { titulo: "Meus Tokens", pecas: meusTokens }],
    [ABA.CRIATURAS]: [{ pecas: inventario.fichas.filter((e) => e.tipo === TIPO.CRIATURA).map((e) => ({
      chave: `criatura:${e.chave}:${e.ficha.id}`, tipo: "criatura", entrada: e, nome: e.ficha.name || "Criatura",
      url: e.ficha.portraitUrl ?? null, foco: e.ficha.portraitFocus,
    })) }],
    [ABA.IMAGENS]: [{ pecas: imagens }],
  };

  /* ---- pôr no mapa ---- */

  const ladoDe = (id) => ladoEmQuadrados({ espaco: espacos[id], metrosPorCelula: cena.grade?.metrosPorCelula });
  const colocar = (id, ponto, iniciativa = null) => {
    const lado = ladoDe(id);
    const onde = ponto ? encaixar(ponto, { lado }) : lugarLivre(cena, tokens, lado, pisoId, mapaRef.current?.meioLivre() ?? null);
    const r = colocarDaBandeja(acoes, encontro, { id, cenaId: cena.id, piso: pisoId, x: onde.x, y: onde.y, iniciativa });
    if (r?.precisaIniciativa) { setPede({ id, ponto, nome: combatenteDe(encontro, id).nome }); return; }
    if (!r?.ok) { avisar(r?.erro ?? "Não Foi Possível Colocar no Mapa"); return; }
    selecionar([id]);
    setOculto(combatenteDe(encontro, id)?.visao === VISAO.OCULTA ? id : null);
  };
  /* Quem acabou de entrar no Encontro, à espera de aparecer nele para ganhar a posição. */
  const chegando = useRef(null);
  useEffect(() => {
    const c = chegando.current;
    if (!c || !combatenteDe(encontro, c.id)) return;
    chegando.current = null;
    colocar(c.id, c.ponto);
  });
  const entrar = (ponto, adicionar) => {
    const id = idNovo("cmb");
    chegando.current = { id, ponto };
    const r = adicionar(id);
    if (r?.ok === false) { chegando.current = null; return r.erro ?? "Não Foi Possível Adicionar"; }
    return null;
  };
  const porCriatura = (entrada, ponto, iniciativa) => {
    const falhou = entrar(ponto, (id) => acoes.adicionarFicha(entrada, { id, lado: LADO.INIMIGO, iniciativa }));
    if (falhou) avisar(falhou);
  };
  const arquivoDaPeca = async (peca) => {
    const blob = await depositoDoAparelho().original(peca.sha);
    return blob ? new File([blob], peca.nome, { type: blob.type }) : null;
  };
  const usar = async (peca, ponto = null, alvo = null) => {
    if (peca.tipo === "fora") colocar(peca.id, ponto);
    else if (peca.tipo === "criatura") {
      if (emLuta) setPede({ entrada: peca.entrada, ponto, nome: peca.nome });
      else porCriatura(peca.entrada, ponto, null);
    } else if (peca.tipo === "token" && alvo) {
      setOculto(null);
      setEscolha({ midia: peca.sha, nome: peca.nome, ficha: { largura: peca.largura, altura: peca.altura }, ponto, alvo });
    } else if (peca.tipo === "token") { setErro(null); setNovo({ midia: peca.sha, nome: peca.nome, ponto }); }
    else if (peca.tipo === "mapa") setAAbrir(peca);
    else {
      const arquivo = await arquivoDaPeca(peca);
      if (arquivo) await perguntar(arquivo, peca.nome, ponto, alvo); else avisar("Imagem Ausente");
    }
  };
  /* O toque no mapa com a peça na mão. A imagem é lida ANTES de largar: a peça e a janela trocam de camada no mesmo desenho, senão o
     Voltar que desfaz a primeira fecharia a segunda. No dedo a imagem só vira token. */
  const porDaMao = async (peca, mundo) => {
    const arquivo = peca.tipo === "imagem" ? await arquivoDaPeca(peca) : null;
    largar();
    if (peca.tipo !== "imagem") usar(peca, mundo);
    else if (arquivo) { setErro(null); setNovo({ arquivo, nome: peca.nome, ponto: mundo }); } else avisar("Imagem Ausente");
  };
  /* Guarda a imagem nova, se for uma, e volta o SHA-256 dela. Com falha volta null, e o aviso vai para `aoFalhar`. */
  const guardarArte = async ({ arquivo = null, midia = null, nome }, aoFalhar) => {
    if (!arquivo) return midia;
    setOcupado(true);
    const r = await guardarNaGaveta(arquivo, TOKEN, nome);
    setOcupado(false);
    if (!r.ok) { aoFalhar(r.aviso); return null; }
    mudou();
    return r.sha256;
  };
  const arteDe = (midia, livre) => ({ ...(midia && { midia }), ...(livre && { forma: FORMA_LIVRE }) });
  const formaDe = (id) => combatenteDe(encontro, id)?.arte?.forma === FORMA_LIVRE;
  const definirArte = (id, arte) => {
    const r = acoes.definirArte(id, arte);
    return r?.ok === false ? r.erro ?? "Não Foi Possível Trocar a Imagem" : null;
  };
  /* A imagem solta em cima de um token, que segue com o formato que já tinha. */
  const usarNoAlvo = async () => {
    const { alvo, arquivo, midia, nome } = escolha;
    const sha = await guardarArte({ arquivo, midia, nome }, avisar);
    setEscolha(null);
    if (!sha) return;
    const falhou = definirArte(alvo, arteDe(sha, formaDe(alvo)));
    if (falhou) avisar(falhou); else selecionar([alvo]);
  };
  const confirmarImagem = async ({ peca = null, arquivo = null, midia = null, livre }) => {
    setErro(null);
    const doArquivo = arquivo ?? (peca?.tipo === "imagem" ? await arquivoDaPeca(peca) : null);
    if (peca?.tipo === "imagem" && !doArquivo) { setErro("Imagem Ausente"); return; }
    const pedida = doArquivo || peca?.sha || midia;
    const sha = await guardarArte({ arquivo: doArquivo, midia: peca?.sha ?? midia, nome: peca?.nome ?? nomeDoArquivo(arquivo?.name, "Token") }, setErro);
    if (pedida && !sha) return;
    const falhou = definirArte(trocando, arteDe(sha, livre));
    if (falhou) setErro(falhou); else setTrocando(null);
  };
  const confirmarToken = async ({ nome, livre, lado, naOrdem, iniciativa }) => {
    setErro(null);
    const sha = await guardarArte({ ...novo, nome }, setErro);
    if (novo.arquivo && !sha) return;
    const falhou = entrar(novo.ponto, (id) => acoes.adicionarMarcador({ id, nome, lado, arte: arteDe(sha, livre), foraDaOrdem: !naOrdem, iniciativa }));
    if (falhou) setErro(falhou);
    else setNovo(null);
  };

  /* ---- o arquivo ---- */

  const meio = () => mapaRef.current?.meioLivre() ?? null;
  const lerMapa = async (arquivo) => {
    try {
      const ficha = await inspecionarMapa(arquivo);
      if (ficha.ok) return ficha;
      avisar(ficha.aviso ?? SEM_LER);
    } catch { avisar(SEM_LER); }
    return null;
  };
  async function perguntar(arquivo, nome, ponto, alvo = null) {
    const ficha = await lerMapa(arquivo);
    if (ficha) { setOculto(null); setEscolha({ arquivo, nome, ficha, ponto: ponto ?? meio(), alvo }); }
  }
  const guardarVarias = async (arquivos, tipo) => {
    const feitas = [];
    for (const a of arquivos) feitas.push(await guardarNaGaveta(a, tipo, nomeDoArquivo(a.name, tipo === TOKEN ? "Token" : "Imagem")));
    const ruim = feitas.find((f) => !f.ok);
    if (ruim) avisar(ruim.aviso);
    mudou();
    setAba(tipo === TOKEN ? ABA.TOKENS : ABA.IMAGENS);
    if (!noToque) setAberta(true);
  };
  const soltar = (arquivos, janela) => {
    const { imagens, mapas: deMapa, recusados } = separarArquivos(arquivos);
    if (deMapa.length) { aoImportar(deMapa); return; }
    if (recusados.length) avisar(NAO_ACEITO);
    if (imagens.length > 1) guardarVarias(imagens, IMAGEM);
    else if (imagens.length) perguntar(imagens[0], nomeDoArquivo(imagens[0].name), mapaRef.current?.noPonto(janela.x, janela.y) ?? null, mapaRef.current?.tokenEm(janela.x, janela.y) ?? null);
  };
  const porCima = useSoltarArquivos(ligada, soltar);
  const calibrar = async (arquivo, nome, lida = null) => {
    const ficha = lida ?? await lerMapa(arquivo);
    if (ficha) setCalibrando({ arquivo, nome, ficha });
  };
  const comGrade = async (grade) => {
    const { arquivo, nome, ficha } = calibrando;
    const midia = piso?.mapas?.[0]?.midia ?? null;
    const registro = midia ? await depositoDoAparelho().registroDe(midia).catch(() => null) : null;
    setErro(null);
    setDestino({ arquivo, nome, ficha, grade, registro, antiga: midia && (registro?.miniatura ?? midia) });
    setCalibrando(null);
  };
  /* A grade de um mapa que já está na cena. Grava só a grade: nada é reimportado nem enviado de novo à Sala. */
  const mapaDoPiso = piso?.mapas?.[0] ?? null;
  const ajustarGrade = async () => {
    if (mapaDoPiso.rotacao) { avisar("Mapa Girado Não Aceita Ajuste"); return; }
    const deposito = depositoDoAparelho();
    const [blob, registro] = await Promise.all([deposito.original(mapaDoPiso.midia), deposito.registroDe(mapaDoPiso.midia)]).catch(() => []);
    const ficha = {
      largura: registro?.largura ?? mapaDoPiso.imagem?.largura ?? mapaDoPiso.largura, altura: registro?.altura ?? mapaDoPiso.imagem?.altura ?? mapaDoPiso.altura,
    };
    if (!(ficha.largura > 0 && ficha.altura > 0)) { avisar("Imagem Ausente Neste Aparelho"); return; }
    if (noToque) setAberta(false);
    setAjustando({
      arquivo: blob ? new File([blob], registro?.nomeOriginal ?? "Mapa", { type: blob.type }) : null,
      ficha, mapa: mapaDoPiso, inicial: marcaDaGrade(ficha, { ...cena.grade, celulaPx: celulaDe(cena) }, mapaDoPiso),
    });
  };
  const aplicarGrade = (grade) => {
    const { ficha, mapa } = ajustando;
    setAjustando(null);
    const feito = editarCena(passoDaGrade(gradeNaCena(grade, ficha, mapa)));
    if (!feito?.ok) avisar(feito?.erro ?? "Não Foi Possível Ajustar a Grade");
  };
  const ajuste = ligada && mapaDoPiso ? ajustarGrade : null;
  const trocarCena = (cenaId, levar) => {
    const r = acoes.vtt(passoDaTrocaDeCena({
      deCenaId: cena.id, cenaId, modo: levar ? "todos" : "selecionados", lerCena: sala?.lojaDeCenas?.lerCena ?? loja.lerCena,
    }));
    return r?.ok ? null : r?.erro ?? "Não Foi Possível Abrir o Mapa";
  };
  const criarCena = async ({ abrir, levar }) => {
    setOcupado(true);
    setErro(null);
    const r = await importarImagem(destino.arquivo, { grade: destino.grade, nome: destino.nome, grupo }).catch(() => ({ ok: false }));
    setOcupado(false);
    if (!r.ok) { setErro(r.aviso ?? SEM_GRAVAR); return; }
    mudou();
    setDestino(null);
    setAba(ABA.MAPAS);
    if (abrir) { const falhou = trocarCena(r.cenaId, levar); if (falhou) avisar(falhou); } else setAberta(true);
  };
  const trocarImagem = async () => {
    setOcupado(true);
    setErro(null);
    const { arquivo, ficha, grade, registro } = destino;
    try {
      const r = await depositoDoAparelho().guardar(arquivo, { largura: ficha.largura, altura: ficha.altura, nomeOriginal: arquivo.name ?? null });
      if (!r.ok) { setErro(r.aviso ?? SEM_GRAVAR); return; }
      const m = piso.mapas?.[0];
      const antiga = m ? { x: m.x ?? 0, y: m.y ?? 0, largura: m.largura ?? registro?.largura ?? cena.largura, altura: m.altura ?? registro?.altura ?? cena.altura } : null;
      const lugar = lugarDaImagemNova({ ficha, grade, gradeDaCena: { ...cena.grade, celulaPx: celulaDe(cena) }, antiga });
      const feito = editarCena(passoDaTrocaDeImagem({ pisoId, sha256: r.sha256, lugar, miniatura: r.miniatura }));
      if (!feito?.ok) { setErro(feito?.erro ?? SEM_GRAVAR); return; }
      mudou();
      setDestino(null);
    } catch { setErro(SEM_GRAVAR); } finally { setOcupado(false); }
  };

  /* ---- o arrasto e o toque ---- */

  const marcar = useCallback((m) => mapaRef.current?.marcar(m), []);
  const marcarPara = (peca, mundo) => {
    if (!mundo || peca.tipo === "mapa" || peca.tipo === "imagem") { marcar(null); return; }
    const lado = peca.tipo === "fora" ? ladoDe(peca.id) : 1;
    marcar({ ...encaixar(mundo, { lado }), lado: lado * celulaDe(cena) });
  };
  /* O token embaixo da imagem arrastada, que pode ficar com ela. */
  const alvoDe = (peca, p) => (peca.tipo === "token" || peca.tipo === "imagem" ? mapaRef.current?.tokenEm(p.x, p.y) ?? null : null);
  const arrasto = useArrastarPeca({
    aoMover: (peca, p) => {
      const alvo = tokens.find((t) => t.id === alvoDe(peca, p));
      if (alvo) marcar({ x: alvo.x, y: alvo.y, lado: alvo.lado * celulaDe(cena) });
      else marcarPara(peca, mapaRef.current?.noPonto(p.x, p.y));
    },
    aoSoltar: (peca, p) => { const mundo = mapaRef.current?.noPonto(p.x, p.y); if (mundo) usar(peca, mundo, alvoDe(peca, p)); },
    aoLargar: () => marcar(null),
  });
  const largar = () => { setNaMao(null); marcar(null); };
  const tocar = (peca) => {
    if (!noToque || peca.tipo === "mapa") { if (noToque) setAberta(false); usar(peca); return; }
    setAberta(false);
    setNaMao(peca);
  };

  const enviar = {
    ...(!noToque && { [ABA.MAPAS]: { aceita: MAPAS_ACEITOS, varios: false, aoEscolher: ([a]) => {
      if (separarArquivos([a]).mapas.length) aoImportar([a]);
      else calibrar(a, nomeDoArquivo(a.name, "Mapa"));
    } } }),
    [ABA.TOKENS]: { aceita: IMAGENS_ACEITAS, varios: true, aoEscolher: (lista) => {
      if (lista.length > 1) { guardarVarias(lista, TOKEN); return; }
      setErro(null);
      if (noToque) setAberta(false);
      setNovo({ arquivo: lista[0], nome: null, ponto: null });
    } },
    [ABA.IMAGENS]: { aceita: IMAGENS_ACEITAS, varios: true, aoEscolher: (lista) => guardarVarias(lista, IMAGEM) },
  };

  const recemPosto = oculto && selecao.length === 1 && selecao[0] === oculto && combatenteDe(encontro, oculto)?.visao === VISAO.OCULTA
    ? tokens.find((t) => t.id === oculto) : null;
  const alvoDaEscolha = escolha?.alvo ? tokens.find((t) => t.id === escolha.alvo) ?? null : null;
  const preso = !ligada ? null : escolha ? {
    ...(alvoDaEscolha ? { x: alvoDaEscolha.x, y: alvoDaEscolha.y, raio: (alvoDaEscolha.lado * celulaDe(cena)) / 2 } : escolha.ponto),
    conteudo: (
      <EscolhaDaImagem
        arquivo={escolha.arquivo} midia={escolha.midia} nome={escolha.nome} largura={escolha.ficha.largura} altura={escolha.ficha.altura} onFechar={() => setEscolha(null)}
        alvo={alvoDaEscolha?.nome ?? null} ocupado={ocupado} aoAlvo={usarNoAlvo}
        aoMapa={escolha.midia ? null : () => { setEscolha(null); calibrar(escolha.arquivo, escolha.nome, escolha.ficha); }}
        aoToken={() => { setErro(null); setEscolha(null); setNovo({ arquivo: escolha.arquivo, midia: escolha.midia, nome: escolha.nome, ponto: escolha.ponto }); }}
      />
    ),
  } : recemPosto ? {
    x: recemPosto.x, y: recemPosto.y, raio: (recemPosto.lado * celulaDe(cena)) / 2,
    conteudo: <RevelarToken aoRevelar={() => { acoes.definirVisao(oculto, VISAO_REVELADA); setOculto(null); }} />,
  } : null;

  const [iniciativa, setIniciativa] = useState("");
  const fecharPedido = () => { setPede(null); setIniciativa(""); };
  const daCena = tokens.length && loja ? Object.values(estado.vtt.chave?.tokens ?? {}).filter((t) => t.cenaId === cena.id).length : tokens.length;
  const daTroca = trocando ? combatenteDe(encontro, trocando) : null;
  const camadas = ligada && (
    <>
      {arrasto.peca && <Fantasma peca={arrasto.peca} de={arrasto.de} />}
      {porCima && <SolteAqui rotulo="Solte no Mapa" />}
      {calibrando && (
        <CalibrarMapa
          arquivo={calibrando.arquivo} ficha={calibrando.ficha} nome={calibrando.nome} metros={cena.grade?.metrosPorCelula ?? 1.5}
          aoContinuar={comGrade} onFechar={() => setCalibrando(null)}
        />
      )}
      {ajustando && (
        <CalibrarMapa
          arquivo={ajustando.arquivo} ficha={ajustando.ficha} nome={cena.nome || "Mapa"} metros={cena.grade?.metrosPorCelula ?? 1.5}
          inicial={ajustando.inicial} rotulo="Aplicar Grade" aoContinuar={aplicarGrade} onFechar={() => setAjustando(null)}
        />
      )}
      {destino && (
        <DestinoDoMapa
          arquivo={destino.arquivo} nome={destino.nome} peso={textoMB(destino.arquivo.size)} tokens={daCena} antiga={destino.antiga} uso={uso}
          ocupado={ocupado} erro={erro} aoCriar={criarCena} aoTrocar={trocarImagem} onFechar={() => setDestino(null)}
        />
      )}
      {aAbrir && (
        <AbrirMapaSalvo
          nome={aAbrir.nome} midia={aAbrir.midia} tokens={daCena} onFechar={() => setAAbrir(null)}
          aoAbrir={({ levar }) => { setAAbrir(null); const falhou = trocarCena(aAbrir.cenaId, levar); if (falhou) avisar(falhou); }}
        />
      )}
      {novo && (
        <NovoToken
          arquivo={novo.arquivo} midia={novo.midia} nome={novo.nome} emLuta={emLuta} ocupado={ocupado} erro={erro}
          aoConfirmar={confirmarToken} onFechar={() => setNovo(null)}
        />
      )}
      {daTroca && (
        <ImagemDoToken
          key={daTroca.id} nome={daTroca.nome} midia={daTroca.arte?.midia ?? null} daFicha={retratoDe(daTroca).daFicha} livre={formaDe(daTroca.id)}
          guardadas={[...meusTokens, ...imagens]} noToque={noToque} ocupado={ocupado} erro={erro} aoConfirmar={confirmarImagem} onFechar={() => setTrocando(null)}
        />
      )}
      {aTirar && (
        <Confirmar titulo={`Tirar ${aTirar.nome} da Gaveta?`} rotulo="Tirar" onCancelar={() => setATirar(null)} onConfirmar={() => {
          setATirar(null);
          depositoDoAparelho().tirarDaGaveta(aTirar.sha256).then((r) => { if (!r.ok) avisar(r.aviso ?? SEM_GRAVAR); mudou(); });
        }} />
      )}
      {pede && (
        <Dialogo
          titulo={`Iniciativa de ${pede.nome}`} icone={UserPlus} onFechar={fecharPedido} largura="24rem"
          rodape={(
            <>
              <button type="button" className="afty-botao" onClick={fecharPedido}>Cancelar</button>
              <button type="button" className="afty-botao" data-afty-tom="destaque" disabled={!/\d/.test(iniciativa)} onClick={() => {
                const total = Math.trunc(Number(iniciativa) || 0);
                fecharPedido();
                if (pede.entrada) porCriatura(pede.entrada, pede.ponto, total);
                else colocar(pede.id, pede.ponto, total);
              }}>Colocar no Mapa</button>
            </>
          )}
        >
          <label className="ec-rotulado ec-rotulado-linha">
            <span>Iniciativa</span>
            <input className="ec-campo ec-campo-num" inputMode="numeric" value={iniciativa} data-largura="larga"
              onChange={(e) => setIniciativa(e.target.value.replace(/[^\d+-]/g, ""))} data-foco-inicial />
          </label>
        </Dialogo>
      )}
    </>
  );

  return {
    mapaRef, preso, camadas, ajustarGrade: ajuste,
    imagemDoToken: ligada ? {
      tem: (id) => Boolean(tokens.find((t) => t.id === id)?.retrato),
      trocar: (id) => { setErro(null); setTrocando(id); },
      livre: formaDe,
      definirForma: (id, livre) => { const falhou = definirArte(id, arteDe(combatenteDe(encontro, id)?.arte?.midia, livre)); if (falhou) avisar(falhou); },
    } : null,
    naMao: ligada && naMao ? {
      por: (mundo) => porDaMao(naMao, mundo), aoMover: (mundo) => marcarPara(naMao, mundo), largar,
      faixa: <PecaNaMao peca={naMao} onFechar={largar} />,
    } : null,
    gavetaDeBaixo: ligada ? {
      titulo: "Mapas e Tokens", aberta, arrastando: Boolean(arrasto.peca), aoMudar: setAberta,
      render: (onde) => (
        <GavetaDoMapa
          {...onde} aba={aba} aoEscolherAba={setAba} aoMudar={setAberta} grupos={grupos} contagem={foraDoMapa.length} enviar={enviar}
          uso={uso} noToque={noToque} aoTocar={tocar} ajustar={ajuste}
          semImagem={() => { setErro(null); if (noToque) setAberta(false); setNovo({ nome: "", ponto: null }); }} prender={noToque ? null : arrasto.prender} naMao={arrasto.peca?.chave ?? null}
        />
      ),
    } : null,
  };
}
