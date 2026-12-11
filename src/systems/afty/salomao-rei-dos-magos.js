import { createBlankAfty } from './afty-schema';
import { feiticosDeAddon } from './afty-addons';
import { novoDominio, novoEfeitoDominio } from './afty-dominios';
import { createBlankInvocacao, createBlankAcao, createBlankCaracteristica } from './afty-invocacoes';
import { novoAcessorioUnico } from './afty-equipamentos';

// Fonte dos modelos: Rei dos Magos, Tenebris, páginas 26 e 29.
// A escala dos números é a do criador nativo de Invocações, com dono ND 40.
export function invocacoesDeSalomao() {
  const pilar = createBlankInvocacao('especial', 'shikigami');
  Object.assign(pilar, {
    id: 'salomao_pilar', nome: 'Pilar Demoníaco (Besta Mística)',
    atributos: { forca: 8, destreza: 6, constituicao: 30, inteligencia: 30, sabedoria: 8, presenca: 6 },
    ataqueTreinado: 'distancia', trProf: { fortitude: 'treinado', astucia: 'treinado' },
    periciasProf: { feiticaria: 'treinado', ocultismo: 'treinado', percepcao: 'treinado' },
    acoes: [{ ...createBlankAcao(), id: 'pilar_disparo', nome: 'Disparo de Energia',
      atributoChave: 'inteligencia', tipoDano: 'forca', descricao: 'Disparo de energia de Força.' }],
    caracteristicas: [
      { ...createBlankCaracteristica(), id: 'pilar_defesa', nome: 'Defesa Alternativa (Constituição)',
        subtipo: 'estiloCombate', parametros: { atributo: 'constituicao' },
        descricao: 'Utiliza Constituição na Defesa. O Estilo de Combate nativo também utiliza esse atributo nas jogadas, sem diferença numérica neste modelo, pois Constituição e Inteligência são 30.' },
      { ...createBlankCaracteristica(), id: 'pilar_tamanho', nome: 'Colossal', subtipo: 'tamanho', tamanho: 'colossal',
        descricao: 'Pilar cercado de olhos. Pode assumir forma humanoide, com resolução do mestre.' },
      { ...createBlankCaracteristica(), id: 'pilar_robustez', nome: 'Robustez', subtipo: 'vida' },
      { ...createBlankCaracteristica(), id: 'pilar_inabalavel', nome: 'Inabalável', subtipo: 'rd',
        rdTipo: 'outro', rdTipoOutro: 'Todo tipo de dano, exceto alma' },
      { ...createBlankCaracteristica(), id: 'pilar_profano', nome: 'Existência Profana e Demonic Saint Graph', subtipo: 'livre',
        descricao: 'Imune a dano Necrótico e às condições Abalado, Amedrontado, Confuso e Enfeitiçado. Divine Enhancement fornece resistência a Radiante. Defesas de mesa.' },
    ],
  });
  const artoria = createBlankInvocacao('especial', 'shikigami');
  Object.assign(artoria, {
    id: 'salomao_artoria', nome: 'Artoria Pendragon (Manifestação de Lenda)',
    atributos: { forca: 8, destreza: 24, constituicao: 20, inteligencia: 6, sabedoria: 10, presenca: 20 },
    ataqueTreinado: 'corpo', trProf: { reflexos: 'treinado', fortitude: 'treinado', vontade: 'treinado' },
    periciasProf: { percepcao: 'treinado' },
    acoes: [{ ...createBlankAcao(), id: 'artoria_excalibur', nome: 'Excalibur',
      atributoChave: 'destreza', corpoACorpo: true, tipoDano: 'radiante', descricao: 'Ataque de Excalibur, dano Radiante. Mana Burst consome a reserva própria, até 5 PE por ataque, com resolução do mestre.' }],
    caracteristicas: [
      { ...createBlankCaracteristica(), id: 'artoria_defensor', nome: 'Defensor', subtipo: 'livre',
        descricao: 'Criaturas dentro de 3 metros recebem +12 de Defesa. Aplique aos alvos na mesa.' },
      { ...createBlankCaracteristica(), id: 'artoria_resistencia', nome: 'Resistência Mágica', subtipo: 'rd',
        rdTipo: 'outro', rdTipoOutro: 'Dano de energia amaldiçoada' },
      { ...createBlankCaracteristica(), id: 'artoria_reserva', nome: 'Reserva Própria, Mana Burst e Cavalheirismo', subtipo: 'livre',
        descricao: 'Reserva própria: metade do nível de Controlador, recuperada no descanso longo. Mana Burst: +1 dado por PE, até o grau. Enquanto o mestre estiver abaixo da metade dos PV, +5 em todos os testes. Divine Enhancement fornece resistência a Radiante. Resolução de mesa.' },
      { ...createBlankCaracteristica(), id: 'artoria_avalon', nome: 'Avalon', subtipo: 'livre',
        descricao: 'Recupera 3d10+5 PV no início de cada turno. Resolução de mesa.' },
    ],
  });
  return [pilar, artoria];
}

export function fichaDeSalomao(pacote) {
  const c = createBlankAfty();
  c.id = 'salomao_rei_dos_magos_nd40';
  c.name = 'Salomão';
  Object.assign(c.core, { nd: 40, tipo: 'conjurador', patamar: 'calamidade', tecnicaAttr: 'inteligencia' });
  // O Funcionamento Básico vem somente do pacote.
  c.core.origem = { id: 'inato', bonusAtributos: {} };
  c.attrMethod = 'rolagem';
  c.attributes = { forca: 6, destreza: 6, constituicao: 6, inteligencia: 30, sabedoria: 30, presenca: 20 };
  c.attrLimite = { ...c.attributes, inteligencia: 20, sabedoria: 20 };
  c.especializacoes = [{ id: 'conjurador', nivel: 20 }, { id: 'controlador', nivel: 20 }];
  c.pericias = { feiticaria: 'mestre', percepcao: 'mestre', ocultismo: 'treinado', intuicao: 'treinado' };
  c.resistenciasProf = { astucia: 'mestre', vontade: 'mestre', reflexos: 'treinado', fortitude: 'treinado' };
  c.aptidoes = { au: 0, cl: 5, bar: 5, dom: 4, er: 5 };
  c.aptidoesAmaldicoadas = ['energia_reversa', 'tecnica_maxima', 'expansao_de_dominio_incompleta',
    'expansao_de_dominio_completa', 'acerto_garantido', 'expansao_de_dominio_sem_barreiras'];
  c.addons = [pacote];
  c.feiticos = feiticosDeAddon(c, 5);
  c.invocacoes = invocacoesDeSalomao();
  const aneis = c.feiticos.find((f) => f.addonModeloId === 'dez_aneis_da_onipotencia');
  c.acessoriosUnicos = [novoAcessorioUnico({
    id: 'acsu_salomao_dez_aneis', nome: 'Dez Anéis da Onipotência',
    habilidadeUnica: aneis?.descricao ?? '',
    habilidadeEfeitos: [
      { canal: 'bonusAcerto', alvo: 'amaldicoado', expr: '3' },
      { canal: 'cd', expr: '3' },
    ],
  })];
  c.equipamentos.itens = [{ uid: 'salomao_aneis', tipo: 'item', refId: 'acsu_salomao_dez_aneis', quantidade: 1, equipado: true }];
  const dominio = novoDominio('sem_barreiras');
  Object.assign(dominio, {
    id: 'salomao_ars_paulina', nome: 'Ars Paulina',
    aparencia: 'Uma enorme escadaria cercada por diversos pilares, um enorme círculo de luz atrás e um trono no topo, onde reside Salomão. O trono é o totem narrativo da expansão.',
    efeitos: ['cd', 'dano', 'negacao_rd'].map((tipo) => ({ ...novoEfeitoDominio(), id: `paulina_${tipo}`, tipo })),
    acertoGarantido: { ativo: true, tipo: 'feiticos', escopo: 'Habilidades de técnica do Rei dos Magos',
      referencias: c.feiticos.filter((f) => f.tipo === 'dano').map((f) => f.id), letalidade: 'letal',
      descricao: 'Ars Almadel Salomonis ultrapassa formas de anulação conforme a decisão do mestre. Imunidade é reduzida a resistência pelo domínio, não ignorada universalmente.' },
  });
  c.dominios = [dominio];
  return c;
}
