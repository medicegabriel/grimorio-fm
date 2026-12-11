import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
register('data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(".")&&!s.endsWith(".js"))return n(s+".js",c);throw e}}', import.meta.url);
const { deriveAfty } = await import('../src/systems/afty/afty-derive.js');
const A = await import('../src/systems/afty/afty-addons.js');
const E = await import('../src/systems/afty/afty-equipamentos.js');
const F = await import('../src/systems/afty/afty-feiticos.js');
const { fichaDeSalomao } = await import('../src/systems/afty/salomao-rei-dos-magos.js');
const { funcionamentosDaFicha } = await import('../src/systems/afty/afty-schema.js');
const { parseImportText } = await import('../src/components/io-utils.js');
const pacote = JSON.parse(readFileSync(new URL('../addons/salomao-rei-dos-magos.json', import.meta.url), 'utf8'));
let n = 0;
const eq = (a,b,m) => { assert.deepEqual(a,b,m); n++; };
const copia = (x) => structuredClone(x);
const raw = E.ITENS_ESPECIAIS.map((i) => i.id);
eq(A.validarPacote(pacote), [], 'instalação aceita');
A.aplicarAddons([pacote]);
eq(E.ITENS_ESPECIAIS.map((i)=>i.id), raw, 'nenhuma extensão do catálogo de itens');
eq(pacote.acrescenta?.itens,undefined,'sem família nova');
eq(pacote.libera,['acessoriosUnicos'],'liberação já existente de Acessórios Únicos');
const c = fichaDeSalomao(pacote);
const salvo = JSON.stringify(c);
const d = deriveAfty(c);
eq(JSON.stringify(c), salvo, 'derive não escreve na ficha');
eq([c.rulesVersion,d.nd,d.maestria], ['afty',40,10], 'criatura ND 40 e BT 10');
eq([d.attrEff.forca,d.attrEff.destreza,d.attrEff.constituicao], [6,6,6]);
eq(c.especializacoes[0], {id:'conjurador',nivel:20}, 'Especialista em Técnica como principal');
eq(d.feiticos.lista.flatMap((f) => f.avisos), [], 'todos os modelos nativos válidos');
eq(d.invocacoes.lista.flatMap((i) => i.warnings), [], 'modelos de invocação válidos');
eq(c.invocacoes.map((i) => i.grau), ['especial','especial']);
eq(new Set(c.feiticos.map((f)=>f.nome)).size,c.feiticos.length,'sem duplicações de versões');
eq(c.feiticos.length,66);
eq(funcionamentosDaFicha(c).filter((f)=>!f.principal).map((f)=>f.nome),['Rei dos Magos'],'só Funcionamento Básico no perfil');
eq(A.modelosPendentesDeAddon(c,5,c.feiticos), [], 'modelos adquiridos não duplicam');
eq(c.equipamentos.itens.some((i)=>i.tipo==='arma'),false,'nenhuma arma');
eq(c.aptidoesAmaldicoadas.includes('liberacao_de_energia_reversa'),false,'restrição preservada');
const linha = (der,id) => der.feiticos.lista.find((f)=>f.id===`${pacote.id}:${id}`);
const cdDaLinha = (der,id) => Number(linha(der,id).propriedades.find((p)=>p.id==='cd')?.valor);
const semOlhos = copia(c);
semOlhos.feiticos=semOlhos.feiticos.filter((f)=>!f.id.endsWith(':condicao_corporal_clairvoyance_ex'));
const sem = deriveAfty(semOlhos);
eq(d.atencao-sem.atencao,20,'olhos dão metade do ND, fora de combate');
const semReservas=copia(c);
semReservas.addons[0].acoesMotor=semReservas.addons[0].acoesMotor.filter((a)=>a.id!=='reservas_passivas');
eq(deriveAfty(semReservas).pe-d.pe,72,'reservas do PDF abatidas após o x1,5');
eq(d.pe,303,'multiplicar primeiro e descontar 72 depois, confirmado pelo autor');
eq([c.attrLimite.inteligencia,c.attrLimite.sabedoria],[20,20],'base natural antes da restrição');
eq([d.attrEff.inteligencia,d.attrEff.sabedoria],[30,30],'limite natural 30 preserva a alocação');
const restricao=pacote.feiticos.find((f)=>f.id==='restricao_congenita_o_observador_onipotente');
eq(restricao.efeitosPassivo.some((e)=>e.canal==='pe'),false,'restrição não cobra reservas alheias');
eq(pacote.atributos.inteligencia,undefined,'sem teto absoluto mental');
for (const alvo of ['inteligencia','sabedoria','forca','destreza','constituicao']) {
  const aprimorado=copia(c);
  aprimorado.habilidadesLendarias=['len_aperfeicoamento_de_atributo'];
  aprimorado.escolhasAltoNivel={len_aperfeicoamento_de_atributo:[alvo]};
  eq(deriveAfty(aprimorado).attrEff[alvo],['inteligencia','sabedoria'].includes(alvo)?32:6,'Aperfeiçoamento respeita a natureza do limite de '+alvo);
}
eq(c.pericias.luta,undefined,'sem maestria em Luta');
eq(c.pericias.pontaria,undefined,'sem maestria em Pontaria');
eq(c.aptidoesAmaldicoadas.includes('energia_reversa'),true,'Energia Reversa não é Liberação de Energia Reversa');
const aumentado=copia(c);
aumentado.buffsSessao=['forca','destreza','constituicao'].map((alvo)=>({canal:'atributo',alvo,expr:'20'}));
const maior=deriveAfty(aumentado);
eq([maior.attrEff.forca,maior.attrEff.destreza,maior.attrEff.constituicao],[6,6,6],'nenhum bônus aumenta os físicos');
const semAneis=copia(c);
semAneis.equipamentos.itens[0].equipado=false;
eq(d.cd-deriveAfty(semAneis).cd,3,'anéis equipados controlam a CD');
eq(E.catalogoDoTipo('item',c).find((i)=>i.id==='acsu_salomao_dez_aneis').acessorioUnico,true);
eq(d.cd-deriveAfty({...c,addons:[]}).cd,3,'sem a liberação nativa o acessório não emite bônus');
const combate=copia(c);
combate.combate={ativo:true,dominioAtivo:'salomao_ars_paulina',dominioFase:'ativa'};
const expandido=deriveAfty(combate);
eq(cdDaLinha(expandido,'divine_smite')-cdDaLinha(d,'divine_smite'),10,'Ars Paulina aumenta CD apenas dos Feitiços');
eq(expandido.cd,d.cd,'CD de aptidão não recebe a amplificação de Feitiços');
eq(linha(expandido,'divine_smite').rolagens[0].dados-linha(d,'divine_smite').rolagens[0].dados,5);
eq(linha(expandido,'divine_smite').rolagens[0].fixo-linha(d,'divine_smite').rolagens[0].fixo,15);
combate.combate.dominioFase='confronto';
eq(cdDaLinha(deriveAfty(combate),'divine_smite'),cdDaLinha(d,'divine_smite'),'confronto suspende efeitos do domínio');
const semDivindade=copia(c);
semDivindade.feiticos=semDivindade.feiticos.filter((f)=>!f.id.endsWith(':divindade'));
eq(linha(d,'disparo_radiante').rolagens[0].dados-linha(deriveAfty(semDivindade),'disparo_radiante').rolagens[0].dados,2,'Divindade lê o nível da habilidade');
eq(linha(d,'ars_almadel_salomonis').rolagens[0].dados>0,true,'Máxima causa dano finito');
eq(linha(d,'ars_almadel_salomonis').propriedades.find((p)=>p.id==='ignoraTodaRD')?.valor,'Ignorada');
eq(linha(d,'subjugar').propriedades.find((p)=>p.id==='ignoraImunidade')?.valor,'Ignorada');
eq(c.feiticos.find((f)=>f.id.endsWith(':ars_nova')).rolagens,[],'Ars Nova não vira dano');
eq(c.feiticos.find((f)=>f.id.endsWith(':ars_nova')).descricao.includes('duas rodadas'),true);
eq(c.feiticos.find((f)=>f.id.endsWith(':ars_nova')).descricao.includes('desintegrado'),true);
eq(c.feiticos.find((f)=>f.id.endsWith(':ars_nova')).custoPETexto,'Existência e perda definitiva da técnica');
for (const id of ['protecao_divina','amplificacao_de_energia','reforco_ofensivo','auxilio_evasivo','amplificar_impacto']) {
  eq(c.feiticos.find((f)=>f.id.endsWith(':'+id)).tipo,'auxiliar',id+' usa cálculo nativo');
}
eq(c.feiticos.find((f)=>f.id.endsWith(':purificar')).tipo,'curativo');
const ctxRequisito={nd:40,cdBase:65,modTecnica:10};
for(const f of c.feiticos.filter(f=>['dano','curativo','auxiliar'].includes(f.tipo))){
  eq(f.requisito,'dificil',f.nome+' começa em Difícil');
  if(f.tipo==='auxiliar'){
    const calc=F.calcularFeiticoAuxiliar(f,ctxRequisito);
    eq([calc.excedeu,calc.avisos,...calc.efeitos.map(e=>e.avisos)],[false,[],[],[]],f.nome+' usa orçamento válido e dois efeitos válidos');
    eq(calc.orcamento.peReq,6,f.nome+' recebe orçamento do requisito');
    eq(F.calcularFeiticoAuxiliar({...f,requisito:'impossivel'},ctxRequisito).orcamento.total-calc.orcamento.total,4,f.nome+' aceita Impossível manualmente');
    eq(F.calcularFeiticoAuxiliar({...f,requisito:null},ctxRequisito).orcamento.total,calc.orcamento.total-6,f.nome+' não grava bônus independente do requisito');
  } else {
    const calcular=f.tipo==='dano'?F.calcularFeiticoDano:F.calcularFeiticoCurativo;
    const base=calcular({...f,requisito:null},ctxRequisito);
    const dificil=calcular(f,ctxRequisito);
    const impossivel=calcular({...f,requisito:'impossivel'},ctxRequisito);
    const campo=f.focoCondicao?'dadosADistribuir':'dados';
    eq(dificil[campo]-base[campo],3,f.nome+' ganha três dados no cálculo nativo');
    eq(impossivel[campo]-dificil[campo],2,f.nome+' aceita cinco dados no Impossível');
    eq(impossivel.custoPE,dificil.custoPE,f.nome+' não troca orçamento por desconto de conjuração');
  }
}
eq(F.calcularFeiticoAuxiliar(c.feiticos.find(f=>f.id.endsWith(':amplificar_impacto')),ctxRequisito).acaoResultante,'bonus','Múltiplos Efeitos respeita a ação mínima nativa');
const reforcos=c.feiticos.filter(f=>f.addonModeloId.startsWith('reforco_') && f.addonModeloId!=='reforco_ofensivo');
eq(reforcos.length,15,'quinze reforços de passivas');
eq(c.feiticos.filter(f=>f.tipo==='passivo').length,19,'benefícios permanentes preservados');
for(const id of ['restricao_congenita_o_observador_onipotente','dez_aneis_da_onipotencia','summoning_ex','goetia']){
  eq(c.feiticos.some(f=>f.addonModeloId==='reforco_'+id),false,id+' não tem benefício estrutural escalado');
}
const testeRevelacao=copia(c);
const revelacao=c.feiticos.find(f=>f.addonModeloId==='reforco_revelacao');
testeRevelacao.combate={ativo:true,sustentacaoFeitico1:revelacao.id};
eq(deriveAfty(testeRevelacao).defesa>d.defesa,true,'reforço sustentado realmente aumenta a Defesa');

for(const f of reforcos){
  const calc=F.calcularFeiticoAuxiliar(f,ctxRequisito);
  eq([f.tipo,calc.duracao,calc.acaoResultante],['auxiliar','sustentada','comum'],f.nome+' tem ação e duração nativas');
  eq(calc.upkeepPE>0,true,f.nome+' calcula manutenção');
  const teste=copia(c);
  teste.combate={ativo:true,sustentacaoFeitico1:f.id};
  const ligado=deriveAfty(teste);
  eq(ligado.auxiliaresAtivos.ativos.some(a=>a.id===f.id),true,f.nome+' entra na vaga de sustentação');
  eq(d.auxiliaresAtivos.ativos.some(a=>a.id===f.id),false,f.nome+' começa desligado');
}


eq(linha(d,'ars_almadel_salomonis').tecnicaMaxima.oficial,true,'Máxima ofensiva usa o regime atual');
eq(F.rolagensDoFeitico(c.feiticos.find((f)=>f.id.endsWith(':ars_nova')),{}),[]);
const exportado=readFileSync(new URL('../src/systems/afty/exports/salomao-rei-dos-magos.json',import.meta.url),'utf8');
const importada=parseImportText(exportado).creatures[0];
// A main acrescentou um campo vazio para Tecnicas Marciais. A exportacao
// anterior continua valida quando esse campo opcional nao esta serializado.
const coreImportado = { estiloMarcialNome: "", ...importada.core };
eq([importada.rulesVersion,importada.name,coreImportado,importada.feiticos,importada.addons],
  [c.rulesVersion,c.name,c.core,c.feiticos,c.addons],'importador real preserva ficha e addon');
eq(JSON.stringify(pacote).includes(String.fromCharCode(0x2014)),false);
eq(JSON.stringify(pacote).includes(';'),false);
A.aplicarAddons([pacote]);
eq(E.ITENS_ESPECIAIS.map((i)=>i.id),raw,'reaplicar não modifica o catálogo base');
A.limparAddons();
eq(E.ITENS_ESPECIAIS.map((i)=>i.id),raw,'desinstalação restaura o catálogo');
console.log(`TODOS OS ${n} ASSERTS PASSARAM`);
