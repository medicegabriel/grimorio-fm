/* O nome de cada fase da nuvem, no botão e no painel da Conta. Fora dos `.jsx` porque arquivo de componente exporta só
   componente (o recarregamento rápido do Vite pede). */
export const ROTULO_FASE = {
  pronta: "Sincronizado",
  enviando: "Enviando",
  sincronizando: "Sincronizando",
  entrando: "Entrando",
  erro: "Falha ao Sincronizar",
  cheia: "Nuvem Cheia", // a conta passou da cota: o que não subiu fica neste aparelho
};
