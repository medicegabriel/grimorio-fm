# Bancada do Mapa (T-08): Canvas 2D e PixiJS pelo contrato C-21

Protótipo fora do pacote do site. Nada em `src/` o importa, o `vite build` do site não o enxerga e o
PixiJS não entra no `package.json`. Os números e o repasse para T-11 estão em [RELATORIO.md](RELATORIO.md).

## O que mede

A cena da seção 4.1 do plano, sempre a mesma (sai de um gerador com semente): imagem de 8192 x 8192
(JPEG de 5,8 MB, recortada em 21 blocos WEBP de 2048 px com os níveis reduzidos), 2.000 segmentos de
parede, 60 tokens, 20 luzes e névoa com memória. Visão e projeção rodam num Worker.

| Operação | O que faz |
|---|---|
| Arrastar | a câmera percorre o mapa em zoom 0,75 |
| Zoom | do mapa inteiro a 200% e de volta, a cada 4 s |
| Mover Token | o token anda, e a visão dele é recalculada no Worker a cada resposta |
| Seguir Token | o mesmo, com a câmera presa ao token, régua e ping |

O celular mede a **Versão para Jogadores** (`versao=jogadores`: o nível de 4096 px é o mais fino que a
tela pede, como manda a seção 4.1), e a imagem inteira de 8192 px fica ao lado, para comparar.

## Como rodar

O PixiJS e o build ficam fora do repositório. O Playwright vem do cache do npx.

```powershell
npm install --prefix "$env:TEMP\vtt-bench\deps" pixi.js@8.23.0
```

```powershell
$env:VTT_BENCH_DEPS="$env:TEMP\vtt-bench\deps"; npx vite build --config prototipos/vtt-render/vite.config.js --outDir "$env:TEMP\vtt-bench\dist" --emptyOutDir
```

```powershell
node prototipos/vtt-render/medir.mjs --dist "$env:TEMP\vtt-bench\dist" --saida "$env:TEMP\vtt-bench\resultado.json" --capturas "$env:TEMP\vtt-bench\capturas"
```

A corrida completa leva uns 20 minutos e abre janelas do Chrome. Deixe o computador sem outra carga.
A imagem do mapa é gerada na primeira corrida depois de cada build.

Sem navegador, a geometria e a escolha do desenhista:

```powershell
node prototipos/vtt-render/confere.mjs
```

## No Android

Os números "Android emulado" saem do computador com a tela de um celular e a CPU freada: servem de
indício, não de aprovação. Para medir o aparelho, depois do build e de uma corrida do roteiro (é ela
que gera a imagem), há dois caminhos.

**Pelo cabo, que mede tudo** (depuração USB ligada no celular, `adb` das Platform Tools no computador):

```powershell
adb reverse tcp:5391 tcp:5391
```

```powershell
adb forward tcp:9222 localabstract:chrome_devtools_remote
```

```powershell
node prototipos/vtt-render/medir.mjs --dist "$env:TEMP\vtt-bench\dist" --cdp http://localhost:9222 --saida "$env:TEMP\vtt-bench\android.json"
```

Essa corrida leva uns 20 minutos: mantenha a tela do celular ligada e o Chrome na frente. Para uma
prova rápida (uns 5 minutos), acrescente `--repeticoes 1 --segundos 2`.

O `--cdp` mede os perfis `androidReal` (Versão para Jogadores) e `androidRealInteira`. A memória da
aba (teto de 400 MB) não sai pelo navegador. Com a mesa aberta no celular e o zoom em movimento, some
o PSS de todos os processos do Chrome (aba, GPU e navegador):

```powershell
adb shell dumpsys meminfo | Select-String "chrome"
```

**Pela rede de casa, sem cabo.** Sirva a pasta para a rede e abra `http://<ip-do-computador>:5391`
no celular. Toque em Medir Tudo, espere a tabela e use Baixar JSON. O Windows pode pedir liberação do
Node no firewall. No toque o botão já mede a Versão para Jogadores (`&versao=inteira` no endereço
mede a outra). Sem HTTPS a coluna de memória fica vazia.

```powershell
node prototipos/vtt-render/servir.mjs "$env:TEMP\vtt-bench\dist" 5391 0.0.0.0
```

## Arquivos

| Arquivo | Papel |
|---|---|
| `src/desenhista-canvas.js`, `src/desenhista-pixi.js` | os dois Desenhistas de C-21 |
| `src/selecao.js` | Automático, escolha manual e queda para o Canvas 2D |
| `src/comum.js` | câmera, blocos da tela, sprite do token e cores, iguais nos dois |
| `src/blocos.js` | mídia no IndexedDB e a fonte de blocos |
| `src/visao.js`, `src/visao-worker.js` | visão, memória e o ciclo de projeção da medida |
| `src/cena.js` | a cena determinística, normalizada por C-02 |
| `src/bancada.js`, `src/principal.js`, `index.html` | as operações e a tela |
| `src/midia-geradora.js` | a imagem e os blocos |
| `medir.mjs`, `servir.mjs`, `confere.mjs` | roteiro, servidor e conferência sem navegador |
| `resultados/` | o JSON bruto de cada medição |
