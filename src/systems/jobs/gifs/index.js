// GIFs escuros do /trabalhar (opção 2 aprovada pelo Vitor em
// 2026-12-11, preview trabalho-opcao-2.png): GIFs reais do Giphy em
// visual escuro/preto e branco, um por profissão (programador tem
// dois, sorteados sem repetir o último). URL direta do CDN
// (media.giphy.com, sem parâmetro que expire) embutida na media
// gallery do container — sem anexo, sem arquivo local.
//
// Cada URL foi verificada na escolha (curl -I: HTTP 200,
// content-type image/gif) e o quadro do meio foi conferido
// visualmente (tema da profissão, escuro ou P&B, sem meme
// colorido). Os GIFs locais antigos (chibi roxa em
// assets/gifs/jobs/) não são mais usados pelo comando.
//
// Se a profissão não tiver GIF no catálogo, usa o de outra
// profissão; catálogo vazio devolve null e o comando segue sem
// imagem — nunca trava. Se o Discord recusar a URL na hora de
// editar, o /trabalhar tenta de novo sem o GIF.

const GIFS_POR_PROFISSAO = {
  // Empilhadeira cinza/amarela sobre fundo preto (Jungheinrich).
  organizador: [
    { nome: 'organizador-1.gif', url: 'https://media.giphy.com/media/3w7ST7AbQ4jEtGOyV8/giphy.gif' },
  ],
  // Barista preparando café na máquina de espresso (Klatch Coffee).
  atendente: [
    { nome: 'atendente-1.gif', url: 'https://media.giphy.com/media/kzsUhK60FJ0FdjdLys/giphy.gif' },
  ],
  // Gato chef em preto e branco (MAJASBOK) — fundo branco, o mais
  // fraco do conjunto; não achei chef escuro sem meme/texto.
  cozinheiro: [
    { nome: 'cozinheiro-1.gif', url: 'https://media.giphy.com/media/fAQN9WLg46TtCQ0CFb/giphy.gif' },
  ],
  // Soldagem com faíscas em oficina escura (audreyobscura).
  mecanico: [
    { nome: 'mecanico-1.gif', url: 'https://media.giphy.com/media/Kd5uWrNKjhRGfopdHJ/giphy.gif' },
  ],
  // Editor de código escuro (slater) e "EAT SLEEP CODE" preto.
  programador: [
    { nome: 'programador-1.gif', url: 'https://media.giphy.com/media/xT9IgzoKnwFNmISR8I/giphy.gif' },
    { nome: 'programador-2.gif', url: 'https://media.giphy.com/media/USV0ym3bVWQJJmNu3N/giphy.gif' },
  ],
  // Espiral "OFFICE TIME" em preto e branco (9 Pandas).
  gerente: [
    { nome: 'gerente-1.gif', url: 'https://media.giphy.com/media/qhp1YSZRghaJhqQPoS/giphy.gif' },
  ],
  // Aperto de mão em preto e branco, filme vintage (Laff).
  empresario: [
    { nome: 'empresario-1.gif', url: 'https://media.giphy.com/media/3TmNJPfiOsn06ftihE/giphy.gif' },
  ],
};

function listarGifs(profissaoId) {
  return (GIFS_POR_PROFISSAO[profissaoId] ?? []).map((g) => ({ ...g, profissao: profissaoId }));
}

// Sorteia um GIF da profissão, sem repetir o último do usuário
// (ultimoGif guarda o nome, como antes). Sem GIF na profissão, usa
// o de outra qualquer; sem nenhum, devolve null.
function escolherGif(profissaoId, ultimoGif) {
  const daProfissao = listarGifs(profissaoId);
  const candidatos = daProfissao.length > 1
    ? daProfissao.filter((g) => g.nome !== ultimoGif)
    : daProfissao;
  if (candidatos.length > 0) {
    return candidatos[Math.floor(Math.random() * candidatos.length)];
  }
  const outras = Object.keys(GIFS_POR_PROFISSAO)
    .filter((id) => id !== profissaoId)
    .flatMap((id) => listarGifs(id));
  if (outras.length === 0) return null;
  return outras[Math.floor(Math.random() * outras.length)];
}

module.exports = { GIFS_POR_PROFISSAO, listarGifs, escolherGif };
