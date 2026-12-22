/* T-22: avisos, reposição de mídia e importação de um pacote com Encontro no build isolado.
   node asserts/playwright/vtt-importacao.mjs <dist isolado> <node_modules/playwright>
   Os arquivos reais são opcionais: VTT_UVTT_RP1_A, VTT_UVTT_RP1_B_00, VTT_UVTT_RP1_B_01,
   VTT_FOUNDRY_DA_JSON, VTT_FOUNDRY_DA_IMAGEM e VTT_FOUNDRY_RP1_A_V14_JSON. */
import { register, createRequire } from "node:module";
import { createServer } from "node:http";
import { createHash } from "node:crypto";
import { readFileSync, existsSync, statSync } from "node:fs";
import { mkdtemp, truncate, writeFile, unlink, rmdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, extname, resolve } from "node:path";
import assert from "node:assert/strict";

register("data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}", import.meta.url);
const { chromium } = createRequire(import.meta.url)(process.argv[3] ? resolve(process.argv[3]) : "playwright");
const dist = resolve(process.argv[2] ?? "");
assert(existsSync(join(dist, "index.html")), "Passe a pasta do build isolado");
const SRC = new URL("../../src/", import.meta.url).href;
await import(SRC + "systems/afty/afty-derive.js");
const M = await import(SRC + "systems/afty/encontros/modelo.js");
const C = await import(SRC + "systems/afty/encontros/vtt/contrato-cena.js");
const K = await import(SRC + "systems/afty/encontros/vtt/contrato-chave.js");
const { CHAVE_LISTA } = await import(SRC + "systems/afty/encontros/listas.js");
const { exportarPacote } = await import(SRC + "systems/afty/encontros/vtt/pacote.js");
const { LIMITES_IMPORTACAO } = await import(SRC + "systems/afty/encontros/vtt/contrato-limites.js");
const MIME = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".svg":"image/svg+xml", ".png":"image/png", ".webp":"image/webp", ".woff2":"font/woff2", ".webmanifest":"application/manifest+json" };
const server = createServer((req,res) => {
  const caminho = decodeURIComponent(new URL(req.url,"http://localhost").pathname);
  if (caminho === "/__imagens") { res.writeHead(200,{"Content-Type":"text/html"}).end("<title>Imagens da prova</title>"); return; }
  if (caminho.startsWith("/_vercel/")) { res.writeHead(404).end(); return; }
  let arquivo=resolve(dist,"."+caminho);
  if (!arquivo.startsWith(dist)||!existsSync(arquivo)||statSync(arquivo).isDirectory()) arquivo=join(dist,"index.html");
  res.setHeader("Content-Type", MIME[extname(arquivo)]??"application/octet-stream");
  res.end(readFileSync(arquivo));
});
await new Promise((ok)=>server.listen(0,"127.0.0.1",ok));
const base="http://127.0.0.1:"+server.address().port;
const browser=await chromium.launch({channel:"chrome",headless:true});
const tmp=await mkdtemp(join(tmpdir(),"vtt-t22-"));
const grandes=[];
const falhas=[];
let casos=0;
const criarArquivo=(nome,buffer,mimeType="application/json")=>({name:nome,buffer,mimeType});
const idHost="enc_t22_importar";
const makeEncontro=(id,nome)=>({...M.criarEncontro({id,nome,grupo:"afty",agora:()=>1}), combatentes:[M.criarMarcador({id:"vigia",nome:"Vigia",lado:"jogador"})]});
const ler=async(p,k)=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)??"null"),k);
async function esperarFase(p,fase) {
  try { await p.locator('[data-fase="'+fase+'"]').waitFor({timeout:12000}); }
  catch(e) {
    const estado=p.locator(".vtt-imp");
    throw new Error("Fase esperada "+fase+", atual "+(await estado.first().getAttribute("data-fase").catch(()=>"ausente"))+": "+(await estado.first().innerText().catch(()=>"")),{cause:e});
  }
}
const seletor=(p)=>p.getByRole("dialog",{name:"Importar Mapa"}).locator('input[type="file"]').first();
const SHA=(b)=>createHash("sha256").update(b).digest("hex");
const chaveLista=CHAVE_LISTA.afty;

async function perfil(extras, testar) {
  const contexto=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:"block"});
  await contexto.route("**/*",(r)=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  const semente=[[chaveLista,JSON.stringify([makeEncontro(idHost,"Importação T-22")])],...extras];
  await contexto.addInitScript((semente)=>{
    if(localStorage.getItem("t22_prova"))return;
    localStorage.setItem("dev_vtt","1");
    for(const [k,v] of semente)localStorage.setItem(k,v);
    localStorage.setItem("t22_prova","1");
  },semente);
  const pagina=await contexto.newPage();
  const erros=[];
  pagina.on("pageerror",e=>erros.push(e.message));
  try {
    await pagina.goto(base+"/Afty/Encontros/"+idHost,{waitUntil:"load"});
    await testar(pagina);
    assert.deepEqual(erros,[],"Erros da página");
  } catch(e) {
    throw new Error(e.message+(erros.length?". Erros da página: "+erros.join(", "):""),{cause:e});
  } finally { await contexto.close(); }
}
async function caso(nome, testar, extras=[]) {
  try { await perfil(extras,testar); casos++; console.log("ok "+nome); }
  catch(e) { falhas.push(nome+": "+e.message); console.error("FALHOU "+nome+": "+e.message); }
}
async function abrirImportacao(p) {
  await p.getByRole("button",{name:"Importar Mapa",exact:true}).click({timeout:10000});
  await esperarFase(p,"vazio");
}
async function enviar(p,arquivos) {
  await abrirImportacao(p);
  await seletor(p).setInputFiles(arquivos);
}
async function aviso(p,texto) {
  await p.getByText(texto,{exact:false}).first().waitFor({timeout:20000});
}
async function listaCenas(p) {
  return p.evaluate(()=>Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)).filter(k=>k?.startsWith("afty_cena_v1:")).sort());
}
async function originalGuardado(p,sha) {
  return p.evaluate(async sha=>{
    if(!(await indexedDB.databases()).some(db=>db.name==="grimorio_midia_v1"))return false;
    return new Promise((ok,erro)=>{
    const req=indexedDB.open("grimorio_midia_v1",1);
    req.onerror=()=>erro(req.error);
    req.onsuccess=()=>{
      const db=req.result;
      if(!db.objectStoreNames.contains("blobs")){db.close();ok(false);return;}
      const pedido=db.transaction("blobs","readonly").objectStore("blobs").get(sha+"/original");
      pedido.onerror=()=>{db.close();erro(pedido.error);};
      pedido.onsuccess=()=>{db.close();ok(pedido.result instanceof Blob);};
    };
    });
  },sha);
}
async function novoMapa(p,arquivo,vazioAntes=true) {
  if(vazioAntes) assert.deepEqual(await listaCenas(p),[]);
  await enviar(p,arquivo);
  await esperarFase(p,"previa");
  if(vazioAntes) assert.deepEqual(await listaCenas(p),[]);
}

try {
  const oficina=await browser.newPage();
  await oficina.goto(base+"/__imagens");
  async function imagem(cor) {
    const uri=await oficina.evaluate(cor=>{
      const c=document.createElement("canvas");c.width=120;c.height=90;
      const ctx=c.getContext("2d");ctx.fillStyle=cor;ctx.fillRect(0,0,120,90);
      return c.toDataURL("image/png");
    },cor);
    return Buffer.from(uri.split(",")[1],"base64");
  }
  const imagemA=await imagem("#606060"), imagemB=await imagem("#668855");
  await oficina.close();
  const sha=SHA(imagemA);
  const fixture=JSON.parse(readFileSync(new URL("../fixtures/uvtt/dungeon-alchemist.dd2vtt",import.meta.url),"utf8"));
  const uvtt={...fixture,image:imagemA.toString("base64"),environment:{...fixture.environment,baked_lighting:true}};
  delete uvtt.objects_line_of_sight;
  uvtt.line_of_sight=[...uvtt.line_of_sight,[{x:-1,y:0},{x:1,y:0}]];
  const uvttFile=(d,nome="Mapa.dd2vtt")=>criarArquivo(nome,Buffer.from(JSON.stringify(d)));
  const jsonFile=(d,nome="Mapa.json")=>criarArquivo(nome,Buffer.from(JSON.stringify(d)));
  const arquivoImagem=criarArquivo("Mapa.png",imagemA,"image/png");
  const foundry={
    name:"Câmara Foundry",width:120,height:90,grid:30,gridDistance:5,gridUnits:"ft",shiftX:-3,shiftY:5,
    globalLight:true,darkness:0.3,img:"Mapa.png",
    walls:[
      {c:[0,0,90,0],move:1,sense:1,door:0},
      {c:[30,0,30,30],move:1,sense:0,door:0},
      {c:[40,30,60,55],move:1,sense:2,door:0},
      {c:[90,0,90,30],move:1,sense:1,door:1},
    ],
    lights:[{x:30,y:30,bright:10,dim:20,tintColor:"#ff8844",tintAlpha:0.5}],
  };

  await caso("avisos UVTT, seletor dos pisos e nenhuma escrita na prévia",async p=>{
    await novoMapa(p,[uvttFile(uvtt,"Andar_00.dd2vtt"),uvttFile(uvtt,"Andar_01.dd2vtt")]);
    const avisos=["Obstáculos Ficaram de Fora","Janela ou Porta Aberta","Escala Ajustada pela Imagem","Passagens Entre Pisos Não Vieram","Luz Já Pintada na Imagem","Pontos Fora da Imagem"];
    const lista=p.getByRole("list",{name:"Avisos"});
    const texto=await lista.innerText();
    for(const esperado of avisos) assert(texto.includes(esperado),esperado);
    const piso=p.getByLabel("Piso da Prévia");
    assert.equal(await piso.locator("option").count(),2);
    await piso.selectOption("1");
    for(const viewport of [{width:375,height:812},{width:1280,height:800}]){
      await p.setViewportSize(viewport);
      assert(await piso.isVisible(),"Seletor disponível nas duas larguras");
    }
    assert.deepEqual(await listaCenas(p),[]);
    assert.equal(await originalGuardado(p,sha),false);
  });

  await caso("Foundry separado avisa e aceita a imagem correta",async p=>{
    await enviar(p,jsonFile(foundry));
    await esperarFase(p,"imagem-separada");
    await aviso(p,"Imagem Separada Necessária");
    await p.locator('[data-fase="imagem-separada"] input[type=file]').last().setInputFiles(arquivoImagem);
    await esperarFase(p,"previa");
    assert.deepEqual(await listaCenas(p),[]);
    await p.getByRole("button",{name:"Importar",exact:true}).click();
    await esperarFase(p,"importado");
    const ids=await listaCenas(p);
    assert.equal(ids.length,1);
    const c=await ler(p,ids[0]);
    assert.equal(c.grade.celulaPx,30);
    assert.equal(c.grade.deslocX,-3);
    assert.equal(c.grade.deslocY,5);
    assert.equal(c.pisos[0].paredes.length,3);
    assert.equal(c.pisos[0].portas.length,1);
    assert.equal(c.pisos[0].luzes[0].raioPenumbraM,6);
    assert.equal(c.pisos[0].mapas[0].midia,sha);
    assert(await originalGuardado(p,sha));
  });

  await caso("Foundry V10, schema moderno e imagem embutida",async p=>{
    const moderno={name:"Câmara V10",width:120,height:90,grid:{size:30,distance:5,units:"ft",type:1},
      background:{src:"data:image/png;base64,"+imagemA.toString("base64")},
      environment:{darknessLevel:0,globalLight:{enabled:true}},
      walls:[{c:[0,0,90,0],move:20,sight:20,light:20}],lights:[]};
    await novoMapa(p,jsonFile(moderno,"Moderno.json"));
    await p.getByRole("button",{name:"Importar",exact:true}).click();
    await esperarFase(p,"importado");
    const [id]=await listaCenas(p);
    const c=await ler(p,id);
    assert.equal(c.pisos[0].mapas[0].midia,sha);
    assert.equal(c.pisos[0].paredes.length,1);
  });

  const outraGrade={...uvtt,resolution:{...uvtt.resolution,map_size:{x:8,y:6},pixels_per_grid:15}};
  const pesado={...uvtt,line_of_sight:Array.from({length:4800},()=>[{x:0,y:0},{x:1,y:1}])};
  for(const [texto,a,b] of [
    ["Pisos com Grade ou Ambiente Diferente",uvtt,outraGrade],
    ["Pisos Grandes Demais para Uma Cena",pesado,pesado],
  ]) await caso(texto,async p=>{
    await novoMapa(p,[uvttFile(a,"Torre_00.dd2vtt"),uvttFile(b,"Torre_01.dd2vtt")]);
    const cena=p.locator('[data-fase="previa"] label').filter({hasText:/^Cena/}).locator("select");
    assert.equal(await cena.locator("option").count(),2);
    for(const i of [0,1]){
      await cena.selectOption(String(i));
      const avisos=p.getByRole("list",{name:"Avisos"});
      assert(await avisos.getByText(texto,{exact:true}).isVisible(),texto);
      assert.equal(await p.getByLabel("Piso da Prévia").count(),0);
    }
    assert.deepEqual(await listaCenas(p),[]);
  });

  const {image,...semImagem}=uvtt;
  const grandeImagem=Buffer.from(imagemA); grandeImagem.writeUInt32BE(LIMITES_IMPORTACAO.ladoPx+1,16);
  const segmento=[{x:0,y:0},{x:1,y:1}];
  const errosImportacao=[
    ["Mapa Animado Fora do Suporte", uvttFile({...uvtt,image:""})],
    ["Imagem Separada Necessária", uvttFile(semImagem)],
    ["Imagem Grande Demais", uvttFile({...uvtt,image:grandeImagem.toString("base64")})],
    ["Elementos Demais", uvttFile({...uvtt,line_of_sight:Array.from({length:LIMITES_IMPORTACAO.paredes+1},()=>segmento)})],
  ];
  for(const [nome,bytes] of [["grande.dd2vtt",LIMITES_IMPORTACAO.arquivoBytes+1],
    ["lote-a.dd2vtt",Math.floor(LIMITES_IMPORTACAO.importacaoBytes/3)+1],
    ["lote-b.dd2vtt",Math.floor(LIMITES_IMPORTACAO.importacaoBytes/3)+1],
    ["lote-c.dd2vtt",Math.floor(LIMITES_IMPORTACAO.importacaoBytes/3)+1]]){
    const path=join(tmp,nome);grandes.push(path);await writeFile(path,"");await truncate(path,bytes);
  }
  errosImportacao.push(["Arquivo Grande Demais",grandes[0]],["Importação Grande Demais",grandes.slice(1)]);
  for(const [esperado,arquivos] of errosImportacao){
    await caso(esperado+" e nenhuma cena parcial",async p=>{
      await enviar(p,arquivos);
      await esperarFase(p,"erro");
      await aviso(p,esperado);
      assert.deepEqual(await listaCenas(p),[]);
    });
  }

  await caso("lote misto recusado sem gravar a primeira cena",async p=>{
    await enviar(p,[uvttFile(uvtt,"Valido.dd2vtt"),uvttFile(semImagem,"Invalido.dd2vtt")]);
    await esperarFase(p,"erro"); await aviso(p,"Imagem Separada Necessária");
    assert.deepEqual(await listaCenas(p),[]);
    assert.equal(await originalGuardado(p,sha),false);
  });

  const cena=C.normalizarCena({id:"t22_cena",nome:"Sala do Pacote",grupo:"afty",criadoEm:1,atualizadoEm:1,
    largura:120,altura:90,grade:{celulaPx:30},pisos:[{id:"terreo",nome:"Térreo",mapas:[{midia:sha,x:0,y:0,largura:120,altura:90}]}]});
  const pacoteEncontro=makeEncontro("enc_t22_pacote","Encontro do Pacote");
  const vtt=K.normalizarChaveVtt({encontroId:pacoteEncontro.id,cenaAtiva:cena.id,
    tokens:{vigia:{cenaId:cena.id,piso:"terreo",x:45,y:45,versao:1}}});
  const pacote=await exportarPacote({cenas:[cena],encontro:pacoteEncontro,vtt,agora:()=>1,
    deposito:{original:async(id)=>id===sha?new Blob([imagemA],{type:"image/png"}):null}});
  assert(pacote.ok,JSON.stringify(pacote));
  const arquivoPacote=criarArquivo("sala.grimorio-cena",Buffer.from(await pacote.blob.arrayBuffer()),"application/gzip");
  await caso("pacote importa Encontro, cena, token e mídia e repete sem duplicar",async p=>{
    for(let i=0;i<2;i++){
      await enviar(p,arquivoPacote);
      await esperarFase(p,"pacote");
      await p.getByRole("button",{name:"Importar Pacote",exact:true}).click();
      await esperarFase(p,"importado");
      const lista=await ler(p,chaveLista);
      assert.equal(lista.filter(e=>e.id===pacoteEncontro.id).length,1);
      assert.equal(lista.find(e=>e.id===pacoteEncontro.id).combatentes[0].id,"vigia");
      assert.deepEqual(await listaCenas(p),[C.chaveDaCena(cena.id)]);
      const mapa=await ler(p,K.chaveDoVtt(pacoteEncontro.id));
      assert.equal(mapa.cenaAtiva,cena.id);
      assert.deepEqual([mapa.tokens.vigia.x,mapa.tokens.vigia.y],[45,45]);
      assert(await originalGuardado(p,sha));
      if(i===0)await p.reload({waitUntil:"load"});
    }
    await p.goto(base+"/Afty/Encontros/"+pacoteEncontro.id,{waitUntil:"load"});
    await p.getByRole("application",{name:"Mapa"}).waitFor({timeout:12000});
  });

  const chaveRestauro=K.normalizarChaveVtt({encontroId:idHost,cenaAtiva:cena.id});
  await caso("Procurar Arquivo recusa outra imagem e repõe a ausente pelo SHA-256",async p=>{
    const procurar=p.getByRole("button",{name:"Procurar Arquivo",exact:true});
    await procurar.waitFor({timeout:20000});
    assert.equal(await originalGuardado(p,sha),false);
    async function escolher(buffer){
      const [selecao]=await Promise.all([p.waitForEvent("filechooser"),procurar.click()]);
      await selecao.setFiles(criarArquivo("Mapa.png",buffer,"image/png"));
    }
    await escolher(imagemB);
    await aviso(p,"O Arquivo Não Corresponde à Imagem Ausente");
    assert.equal(await originalGuardado(p,sha),false);
    await escolher(imagemA);
    await procurar.waitFor({state:"hidden",timeout:20000});
    assert(await originalGuardado(p,sha));
  },[[C.chaveDaCena(cena.id),JSON.stringify(cena)],[K.chaveDoVtt(idHost),JSON.stringify(chaveRestauro)]]);

  if(process.env.VTT_UVTT_RP1_A) await caso("Mapa A real abre e mostra avisos na prévia",async p=>{
    await novoMapa(p,process.env.VTT_UVTT_RP1_A);
    await aviso(p,"Janela ou Porta Aberta");
  });
  if(process.env.VTT_FOUNDRY_DA_JSON&&process.env.VTT_FOUNDRY_DA_IMAGEM) await caso("Foundry real pede e aceita sua imagem separada",async p=>{
    await enviar(p,process.env.VTT_FOUNDRY_DA_JSON);
    await esperarFase(p,"imagem-separada");
    await aviso(p,"Imagem Separada Necessária");
    await p.locator('[data-fase="imagem-separada"] input[type=file]').last().setInputFiles(process.env.VTT_FOUNDRY_DA_IMAGEM);
    await esperarFase(p,"previa");
    await p.getByRole("button",{name:"Importar",exact:true}).click();
    await esperarFase(p,"importado");
    assert.equal((await listaCenas(p)).length,1);
  });
  const pisosB=[process.env.VTT_UVTT_RP1_B_00,process.env.VTT_UVTT_RP1_B_01];
  if(pisosB.some(Boolean)) await caso("Mapa B real agrupa os dois pisos e avisa sobre passagens",async p=>{
    assert(pisosB.every(Boolean),"RP-1 B exige os dois pisos");
    await novoMapa(p,[...pisosB].reverse());
    await aviso(p,"Passagens Entre Pisos Não Vieram");
    const seletorPiso=p.getByLabel("Piso da Prévia");
    assert.equal(await seletorPiso.locator("option").count(),2);
    await seletorPiso.selectOption("1");
    await p.getByRole("button",{name:"Importar",exact:true}).click();
    await esperarFase(p,"importado");
    const ids=await listaCenas(p);
    assert.equal(ids.length,1);
    const c=await ler(p,ids[0]);
    assert.deepEqual(c.pisos.map(({nome,ordem,regioes})=>[nome,ordem,regioes.length]),[["Piso 1",0,0],["Piso 2",1,0]]);
    for(const [i,piso] of c.pisos.entries()) {
      const fonte=JSON.parse(readFileSync(pisosB[i],"utf8"));
      const hash=SHA(Buffer.from(fonte.image,"base64"));
      assert.equal(piso.mapas[0].midia,hash);
      assert(await originalGuardado(p,hash));
    }
  });
  if(process.env.VTT_FOUNDRY_RP1_A_V14_JSON) await caso("Foundry V14 real importa a imagem embutida no nível",async p=>{
    const arquivo=process.env.VTT_FOUNDRY_RP1_A_V14_JSON;
    const fonte=JSON.parse(readFileSync(arquivo,"utf8"));
    const hash=SHA(Buffer.from(fonte.levels[0].background.src.split(",")[1],"base64"));
    await novoMapa(p,arquivo);
    assert.equal(await originalGuardado(p,hash),false);
    await p.getByRole("button",{name:"Importar",exact:true}).click();
    await esperarFase(p,"importado");
    const ids=await listaCenas(p);
    assert.equal(ids.length,1);
    const c=await ler(p,ids[0]);
    assert.deepEqual([c.largura,c.altura,c.grade.celulaPx,c.pisos.length],[fonte.width,fonte.height,fonte.grid.size,1]);
    assert.equal(c.pisos[0].mapas[0].midia,hash);
    assert(await originalGuardado(p,hash));
  });
} finally {
  await browser.close();
  server.close();
  for(const caminho of grandes)await unlink(caminho);
  await rmdir(tmp);
}
console.log(casos+" casos aprovados; "+falhas.length+" falhas");
for(const falha of falhas)console.error(falha);
process.exitCode=falhas.length?1:0;
