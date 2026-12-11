> **Atualização 2026-12-11:** o Vitor escolheu GIFs escuros (opção 2) para o
> /trabalhar. O comando agora usa o catálogo remoto em
> `src/systems/jobs/gifs/index.js` (URLs do Giphy verificadas, um GIF escuro
> ou P&B por profissão). Os arquivos locais abaixo ficaram no repositório,
> mas não são mais usados pelo comando.

# GIFs de profissões — Yuna

Artes próprias da Yuna, geradas a partir da arte de referência do bot
(`assets/avatars/yuna1.png`): versão bonequinho/chibi fofa da Yuna
(cabelo roxo longo, olhos roxos grandes, moletom roxo) trabalhando em
cada profissão. Paleta roxo/preto, fundo lavanda limpo. **Nenhum GIF da
internet, nenhuma marca d'água.** As 7 artes originais (1600x1600 PNG)
estão guardadas em `assets/gifs/jobs/_origem/<profissao>.png`.

Cada GIF tem 12 frames (480x480, ~90 ms/frame, loop infinito), montado
com Python PIL a partir da arte da profissão, em 3 variantes de
movimento — `-1` zoom-in suave, `-2` pan lateral, `-3` balanço suave.
Verificados com PIL (cabeçalho GIF89a, `n_frames = 12`) e com o
carregador do bot (`src/systems/jobs/gifs/index.js`: 3 GIFs válidos por
profissão, `escolherGif` sorteando). Tamanho máximo por arquivo: 1,5 MB
(limite do bot: 8 MB).

Uso: `/trabalhar` escolhe um GIF aleatório da pasta da profissão do usuário.

## organizador — Yuna chibi de prancheta entre prateleiras com caixas

| Arquivo | Tamanho | Dimensões | Frames | Animação |
|---|---|---|---|---|
| `organizador-1.gif` | 1335 KB | 480x480 | 12 | zoom-in |
| `organizador-2.gif` | 1379 KB | 480x480 | 12 | pan lateral |
| `organizador-3.gif` | 1429 KB | 480x480 | 12 | balanço suave |

## atendente — Yuna chibi de avental roxo servindo café no balcão

| Arquivo | Tamanho | Dimensões | Frames | Animação |
|---|---|---|---|---|
| `atendente-1.gif` | 1279 KB | 480x480 | 12 | zoom-in |
| `atendente-2.gif` | 1361 KB | 480x480 | 12 | pan lateral |
| `atendente-3.gif` | 1351 KB | 480x480 | 12 | balanço suave |

## cozinheiro — Yuna chibi de chapéu de chef mexendo a panela

| Arquivo | Tamanho | Dimensões | Frames | Animação |
|---|---|---|---|---|
| `cozinheiro-1.gif` | 1246 KB | 480x480 | 12 | zoom-in |
| `cozinheiro-2.gif` | 1261 KB | 480x480 | 12 | pan lateral |
| `cozinheiro-3.gif` | 1300 KB | 480x480 | 12 | balanço suave |

## mecanico — Yuna chibi de macacão consertando o carrinho roxo

| Arquivo | Tamanho | Dimensões | Frames | Animação |
|---|---|---|---|---|
| `mecanico-1.gif` | 1406 KB | 480x480 | 12 | zoom-in |
| `mecanico-2.gif` | 1392 KB | 480x480 | 12 | pan lateral |
| `mecanico-3.gif` | 1465 KB | 480x480 | 12 | balanço suave |

## programador — Yuna chibi de fone digitando no notebook com código

| Arquivo | Tamanho | Dimensões | Frames | Animação |
|---|---|---|---|---|
| `programador-1.gif` | 1406 KB | 480x480 | 12 | zoom-in |
| `programador-2.gif` | 1423 KB | 480x480 | 12 | pan lateral |
| `programador-3.gif` | 1455 KB | 480x480 | 12 | balanço suave |

## gerente — Yuna chibi de blazer com tablet apontando o gráfico

| Arquivo | Tamanho | Dimensões | Frames | Animação |
|---|---|---|---|---|
| `gerente-1.gif` | 1127 KB | 480x480 | 12 | zoom-in |
| `gerente-2.gif` | 1197 KB | 480x480 | 12 | pan lateral |
| `gerente-3.gif` | 1189 KB | 480x480 | 12 | balanço suave |

## empresario — Yuna chibi de terno apertando a mão do parceiro

| Arquivo | Tamanho | Dimensões | Frames | Animação |
|---|---|---|---|---|
| `empresario-1.gif` | 1412 KB | 480x480 | 12 | zoom-in |
| `empresario-2.gif` | 1425 KB | 480x480 | 12 | pan lateral |
| `empresario-3.gif` | 1470 KB | 480x480 | 12 | balanço suave |

**Total: 21 arquivos** — 3 por profissão, 7 profissões (~28 MB no total).

Substituem os GIFs antigos do Tenor (removidos em 2026-12-09), que tinham
origens diversas e 2 arquivos com pequenas marcas d'água de origem.
