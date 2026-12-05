import { register } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
register('data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(".")&&!s.endsWith(".js"))return n(s+".js",c);throw e}}', import.meta.url);
const { deriveAfty } = await import('../src/systems/afty/afty-derive.js');
const { aplicarAddons, validarPacote } = await import('../src/systems/afty/afty-addons.js');
const { fichaDeSalomao } = await import('../src/systems/afty/salomao-rei-dos-magos.js');
const pacote = JSON.parse(readFileSync(new URL('../addons/salomao-rei-dos-magos.json', import.meta.url), 'utf8'));
const erros = validarPacote(pacote);
if (erros.length) throw Error(erros.join('\n'));
aplicarAddons([pacote]);
const c = fichaDeSalomao(pacote);
const d = deriveAfty(c);
if (d.nd !== 40 || d.maestria !== 10) throw Error('Salomão exige ND 40 e BT 10.');
const avisos = d.feiticos.lista.flatMap((f) => f.avisos.map((aviso) => `${f.nome}: ${aviso}`));
if (avisos.length) throw Error(avisos.join('\n'));
const exportacao = { version: '2.0', exportedAt: '2026-10-27T00:00:00.000Z',
  system: 'Feiticeiros & Maldições 2.5', count: 1, creatures: [c], folders: [] };
writeFileSync(new URL('../src/systems/afty/exports/salomao-rei-dos-magos.json', import.meta.url), JSON.stringify(exportacao, null, 2) + '\n');
console.log(JSON.stringify({ nd: d.nd, bt: d.maestria, pv: d.hp, pe: d.pe, cd: d.cd,
  feiticos: c.feiticos.length, invocacoes: c.invocacoes.length,
  avisosInvocacoes: d.invocacoes.lista.map((i) => ({ nome: i.nome, warnings: i.warnings })) }));
