// Central de ajuda da Kurova — container Components V2 SEM accent
// (container padrão do Discord, sem cor nenhuma — pedido do Vitor,
// 2026-12-11). A Kurova é um bot geral, não só economia: as
// categorias seguem um padrão estruturado (Economia, Jogos, Níveis,
// Social, Utilidades, Moderação, Administração) e o hub usa os
// recursos V2 de verdade: media gallery com o banner, sections com
// botão de accessory, separators e thumbnail do avatar.
//
// Telas (o parâmetro `vista` de containerAjuda):
//   null              → hub: saudação, primeira vez, como usar um
//                       comando, lista completa e menu de categorias.
//   'primeiros-passos'→ tour rápido de primeiros passos.
//   <categoria>       → lista os comandos da categoria (7 categorias
//                       cobrindo os 38 comandos, uma vez cada).
//   <comando>         → detalhe do comando: descrição, como usar,
//                       opções e subcomandos reais (lidos do
//                       SlashCommandBuilder do próprio comando, nada
//                       inventado), cooldown e nota verificada.
//
// Navegação — CONTRATO COM src/events/interactionCreate.js (que NÃO
// pode ser mudado daqui):
//   - O menu é sempre `menu_ajuda`. O handler só aceita valores que
//     existem em CATEGORIAS, por isso os 35 nomes de comando também
//     são chaves de CATEGORIAS (tipo 'comando'); a vista de detalhe
//     usa o nome do comando, SEM ':', porque o handler de Atualizar
//     lê só resto[0] do customId (um ':' a mais quebraria a volta).
//   - Os botões são os mesmos de antes: btn_ajuda_voltar (volta ao
//     hub), btn_ajuda_atualizar:<vista> e btn_ajuda_fechar.
//   - O executor viaja no customId (menu_ajuda:<executorId>,
//     btn_ajuda_voltar:<executorId>,
//     btn_ajuda_atualizar:<vista>:<executorId>,
//     btn_ajuda_fechar:<executorId>), no padrão da /loja: só o
//     executor navega; outro usuário recebe rejeição efêmera em
//     interactionCreate.js. Painéis antigos (sem executor no
//     customId) continuam sem restrição, porque não há como saber
//     quem abriu. Sem executor (usuario sem id, ex.: testes), o
//     customId sai no formato antigo, sem sufixo.
//
// Regras V2 seguidas aqui: Section sempre com acessório (miniatura
// do avatar da Kurova); container com no máximo 10 componentes;
// nenhuma edição usa o campo legado `content`; descrições de comando
// começam com emoji Unicode (vêm do próprio comando) e, dentro dos
// painéis, emojis personalizados via emojiText()/emojiOption() com
// nomes que existem em src/utils/emojis.js.
const path = require('node:path');
const {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  MessageFlags,
  SectionBuilder,
  SeparatorBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
} = require('discord.js');
const { emojiText, emojiOption } = require('./emojis');
const { nomeMoeda } = require('../database/config');
const { COOLDOWN_MS } = require('./cooldowns');

// Página pública da Kurova (lista completa de comandos). Não existe
// servidor de suporte — não inventar um aqui.
const URL_PAGINA_PUBLICA = 'https://muse.ai/s/pagina-da-yuna-wq6xjx0fzz1xim/BCj06an_7RHt6WOIzELo-IYDGgXv3hvSYU8y5FIwAZM';
const VISTA_PRIMEIROS_PASSOS = 'primeiros-passos';

// Banner da Kurova no topo do hub (media gallery V2). Vai como anexo
// da mensagem (attachment://) — payloadAjuda cuida de anexar no hub
// e de limpar o anexo nas outras vistas.
const NOME_BANNER = 'kurova-banner.png';
const CAMINHO_BANNER = path.join(__dirname, '..', '..', 'assets', NOME_BANNER);

// Nome da moeda do servidor, para os textos do painel não fixarem
// "moedas" quando o servidor renomeou a moeda (/config → Personalização).
// Sem guild (DM ou testes), volta o padrão "moedas".
function moedaDaGuild(guildId) {
  return nomeMoeda(guildId);
}

// Troca "moedas"/"Moedas" no texto pelo nome configurado da moeda,
// mantendo a maiúscula inicial quando o original tinha.
function comMoeda(texto, moeda) {
  if (!texto || moeda === 'moedas') return texto;
  return texto.replace(/\b[Mm]oedas\b/g, (m) =>
    m[0] === 'M' ? moeda[0].toUpperCase() + moeda.slice(1) : moeda,
  );
}

// Os comandos reais do bot (verificado contra src/commands/*/*.js).
// /inventario e /banner NÃO existem mais — estão dentro de /loja.
// Comando novo entra aqui com categoria, exemplo, detalhe e emoji;
// sem entrada em CATEGORIA_DO_COMANDO ele cai em Utilidades e nunca some.
const COMANDOS_ESPERADOS = [
  'afk', 'ajuda', 'antiraid', 'apostar', 'autorole', 'avatar', 'ban', 'bio',
  'caçar', 'caixa', 'casar', 'cblock', 'cla', 'clear', 'config', 'crime', 'daily', 'divorciar',
  'depositar', 'extrato', 'investir', 'kick', 'leaderboard', 'lock', 'loja',
  'mensal', 'minerar', 'missoes', 'pd', 'perfil', 'pescar', 'pet', 'ping', 'rank', 'rep',
  'roleta', 'roubar', 'sacar', 'saldo', 'semanal', 'serverinfo',
  'painel', 'solicitar', 'tempban', 'ticket', 'top', 'trabalhar', 'trabalhos', 'transferir',
  'unban', 'unlock', 'userinfo', 'warn',
];

// Comandos registrados mas ocultos: fora do /ajuda, das categorias e
// da contagem pública. /dono é só do dono da aplicação.
const COMANDOS_OCULTOS = ['dono'];

// Categoria de cada comando — 7 categorias estruturadas cobrindo os
// 53 comandos exatamente uma vez (22+1+2+9+5+8+6). O resto (nome,
// descrição, exemplo) é puxado ao vivo de client.commands — comando
// novo sem entrada aqui cai em Utilidades e nunca some do painel.
const CATEGORIA_DO_COMANDO = {
  // Economia (22)
  daily: 'economia',
  semanal: 'economia',
  mensal: 'economia',
  crime: 'economia',
  roubar: 'economia',
  roleta: 'economia',
  pescar: 'economia',
  'caçar': 'economia',
  minerar: 'economia',
  caixa: 'economia',
  saldo: 'economia',
  depositar: 'economia',
  sacar: 'economia',
  transferir: 'economia',
  solicitar: 'economia',
  extrato: 'economia',
  top: 'economia',
  trabalhar: 'economia',
  trabalhos: 'economia',
  loja: 'economia',
  investir: 'economia',
  missoes: 'economia',
  // Jogos (1)
  apostar: 'jogos',
  // Níveis (2)
  rank: 'niveis',
  leaderboard: 'niveis',
  // Social (9)
  perfil: 'social',
  bio: 'social',
  avatar: 'social',
  rep: 'social',
  pet: 'social',
  casar: 'social',
  divorciar: 'social',
  cla: 'social',
  pd: 'social',
  // Utilidades (5)
  afk: 'utilidades',
  ajuda: 'utilidades',
  ping: 'utilidades',
  serverinfo: 'utilidades',
  userinfo: 'utilidades',
  // Moderação (8)
  ban: 'moderacao',
  kick: 'moderacao',
  clear: 'moderacao',
  warn: 'moderacao',
  unban: 'moderacao',
  lock: 'moderacao',
  unlock: 'moderacao',
  tempban: 'moderacao',
  // Administração (6)
  config: 'administracao',
  ticket: 'administracao',
  painel: 'administracao',
  autorole: 'administracao',
  cblock: 'administracao',
  antiraid: 'administracao',
};

// Emoji personalizado (nome em src/utils/emojis.js) de cada comando,
// usado nos menus de detalhe. Nenhum nome aqui é inventado.
const EMOJI_DO_COMANDO = {
  afk: 'relogio',
  ajuda: 'robo',
  ping: 'raquete',
  serverinfo: 'mundo',
  avatar: 'quadro',
  userinfo: 'usuario',
  ban: 'martelo',
  config: 'engrenagem',
  autorole: 'escudo',
  cblock: 'cadeado',
  kick: 'bota',
  clear: 'vassoura',
  apostar: 'espada',
  daily: 'calendario',
  depositar: 'banco',
  extrato: 'lista',
  sacar: 'dinheiro',
  saldo: 'moeda',
  solicitar: 'msg',
  top: 'trofeu',
  trabalhar: 'maleta',
  trabalhos: 'caixa',
  transferir: 'moeda',
  loja: 'presente',
  leaderboard: 'coroa',
  rank: 'estrela',
  perfil: 'sorriso',
  bio: 'msg',
  semanal: 'calendario',
  mensal: 'calendario_mais',
  crime: 'cadeado_aberto',
  roubar: 'dinheiro',
  roleta: 'alvo',
  pescar: 'peixe',
  'caçar': 'pata',
  minerar: 'picareta',
  caixa: 'presente',
  rep: 'coracao',
  investir: 'grafico',
  pet: 'pata',
  antiraid: 'escudo',
  warn: 'aviso',
  unban: 'martelo',
  lock: 'cadeado',
  unlock: 'cadeado_aberto',
  tempban: 'relogio',
  missoes: 'alvo',
  casar: 'coracao',
  divorciar: 'cadeado_aberto',
  cla: 'escudo',
  pd: 'coracao',
  ticket: 'msg',
  painel: 'quadro',
};

const CATEGORIAS = {
  economia: { tipo: 'categoria', label: 'Economia', emoji: 'moeda', descricao: 'Banco, recompensas, trabalhos e transferências' },
  jogos: { tipo: 'categoria', label: 'Jogos', emoji: 'controle', descricao: 'Duelos da Arena para a comunidade' },
  niveis: { tipo: 'categoria', label: 'Níveis', emoji: 'estrela', descricao: 'XP, nível e ranking separados em cada servidor' },
  social: { tipo: 'categoria', label: 'Social', emoji: 'sorriso', descricao: 'Perfil, pet, casamento, clã, PD e reputação' },
  utilidades: { tipo: 'categoria', label: 'Utilidades', emoji: 'lampada', descricao: 'Informações e ferramentas do dia a dia' },
  moderacao: { tipo: 'categoria', label: 'Moderação', emoji: 'escudo', descricao: 'Punições e limpeza para manter a ordem' },
  administracao: { tipo: 'categoria', label: 'Administração', emoji: 'engrenagem', descricao: 'Configure os sistemas da Kurova no servidor' },
};

// Vista de detalhe por comando: o nome do comando é chave de CATEGORIAS
// para o handler de interactionCreate.js aceitar o valor do menu e da
// Atualizar. O menu do hub e o resumo só listam tipo 'categoria'.
for (const nome of COMANDOS_ESPERADOS) {
  CATEGORIAS[nome] = { tipo: 'comando', categoria: CATEGORIA_DO_COMANDO[nome] ?? 'utilidades' };
}

function ehCategoria(valor) {
  return CATEGORIAS[valor]?.tipo === 'categoria';
}

function ehComando(valor) {
  return CATEGORIAS[valor]?.tipo === 'comando';
}

// Exemplo real de uso de cada comando — todas as opções do exemplo
// existem no comando, nada inventado.
const EXEMPLOS = {
  afk: '/afk motivo:Almoço tempo:30m',
  ajuda: '/ajuda',
  ping: '/ping',
  serverinfo: '/serverinfo',
  avatar: '/avatar usuario:@Kurova',
  userinfo: '/userinfo usuario:@Kurova',
  ban: '/ban usuario:@alguém motivo:Quebrou as regras',
  config: '/config',
  autorole: '/autorole',
  cblock: '/cblock',
  kick: '/kick usuario:@alguém motivo:Spam',
  clear: '/clear quantidade:10',
  apostar: '/apostar duelo adversario:@alguém',
  daily: '/daily',
  depositar: '/depositar valor:500',
  extrato: '/extrato tipo:enviadas periodo:7dias',
  sacar: '/sacar valor:500',
  saldo: '/saldo usuario:@Kurova',
  solicitar: '/solicitar usuario:@alguém valor:100',
  top: '/top',
  trabalhar: '/trabalhar',
  trabalhos: '/trabalhos',
  transferir: '/transferir usuario:@alguém valor:100',
  loja: '/loja',
  leaderboard: '/leaderboard',
  rank: '/rank usuario:@Kurova',
  perfil: '/perfil usuario:@Kurova',
  bio: '/bio definir texto:Olá!',
  semanal: '/semanal',
  mensal: '/mensal',
  crime: '/crime',
  roubar: '/roubar usuario:@alguém',
  roleta: '/roleta valor:100 cor:vermelho',
  pescar: '/pescar',
  'caçar': '/caçar',
  minerar: '/minerar',
  caixa: '/caixa',
  rep: '/rep usuario:@alguém',
  investir: '/investir',
  pet: '/pet',
  antiraid: '/antiraid',
  warn: '/warn aplicar usuario:@alguém motivo:Spam',
  unban: '/unban usuario_id:123456789012345678',
  lock: '/lock',
  unlock: '/unlock',
  tempban: '/tempban usuario:@alguém motivo:Quebrou as regras',
  missoes: '/missoes',
  casar: '/casar usuario:@alguém',
  divorciar: '/divorciar',
  cla: '/cla',
  pd: '/pd',
  ticket: '/ticket',
  painel: '/painel',
};

// Nota curta por comando, só com fatos verificados no código do comando
// (ou do sistema que ele usa). Nada aqui é inventado.
const DETALHES = {
  afk: 'Marca você como ausente neste servidor. Motivo e tempo são opcionais (tempo como 30m, 2h ou 1d, até 7d; sem tempo, até você voltar). Quem mencionar você recebe um aviso curto. Você sai do AFK ao mandar qualquer mensagem no servidor ou usando /afk de novo.',
  ajuda: 'Esta central de ajuda. Escolha uma categoria no menu ou use /ajuda comando:<nome> para ver o detalhe de um comando.',
  ping: 'Latência da API, tempo de resposta e status da database, só para você.',
  serverinfo: 'Informações do servidor.',
  avatar: 'Mostra avatar, banner e informações públicas; navega no mesmo painel.',
  userinfo: 'Informações completas. "Entrou no servidor em" só aparece quando a pessoa está no servidor.',
  perfil: 'Seu perfil neste servidor: banner, decoração, bio, moedas (carteira + banco), nível e XP, sequência do daily e mensagens. Tema, cor de fundo, fundo animado, pet, casamento e clã aparecem aqui; a personalização (e os presets do visual) vem da /loja.',
  bio: 'A frase aparece no /perfil. Máximo de 100 caracteres, sem menções em massa nem links. /bio remover volta à frase padrão.',
  ban: 'Bane o membro do servidor, com confirmação antes. O motivo é opcional e dá pra apagar as mensagens recentes dele (até 7 dias). Quem é banido recebe uma mensagem direta com o motivo, quando possível.',
  config: 'Central única de configurações do servidor: 8 seções (Boas-vindas, Despedidas, Logs, Moderação, Avisos e automações, Personalização, Transferências, Configurações gerais). Boas-vindas, logs, avisos e automações, nome da moeda e limites de transferências são configurados aqui, em containers com menus. Só para administradores ou quem tem Gerenciar Servidor.',
  autorole: 'Cargos que quem entra no servidor recebe automaticamente. Ative ou desative e adicione ou remova até 10 cargos. Só para administradores ou quem tem Gerenciar Servidor.',
  cblock: 'Com o bloqueio ativado, os comandos só funcionam nos canais ou categorias permitidos. Cargos e membros que ignoram, administradores e o dono da Kurova usam em qualquer canal; /cblock e /config sempre funcionam. Só para administradores ou quem tem Gerenciar Servidor.',
  kick: 'Expulsa o membro do servidor, com confirmação antes. O motivo é opcional e quem é expulso recebe uma mensagem direta com o motivo, quando possível.',
  clear: 'Apaga de 1 a 500 mensagens do canal, com confirmação antes. Filtros: só bots, só links, só imagens ou só de um usuário. Só apaga mensagens com menos de 14 dias.',
  apostar: 'Arena: duelos de 5 perguntas, campeonatos, ranking e conquistas. Recompensas em XP — sem moedas. Categorias: Conhecimentos gerais, Matemática, História, Geografia, Ciências, Tecnologia, Cultura pop, Português. Dificuldades: Fácil, Médio, Difícil.',
  daily: '+100 moedas e +15–25 XP. A sequência continua se resgatar em até 48h e dá +5% a cada 3º dia. O botão Definir lembrete avisa neste canal.',
  depositar: 'Moedas da carteira vão para o banco. O banco rende 1% ao dia sobre o saldo do início do dia (teto de 500 por dia), creditado na primeira interação do dia. Moedas no banco não entram em transferências; saque com /sacar para usá-las.',
  extrato: 'Extrato de transferências neste servidor, com filtros de tipo e período.',
  sacar: 'Moedas do banco voltam para a carteira.',
  saldo: 'Suas moedas na carteira, no banco e o total. O banco rende 1% ao dia (teto de 500 por dia).',
  solicitar: 'O pedido expira em 24h; quem recebe aceita ou recusa.',
  top: 'Os 10 membros com mais moedas do servidor.',
  trabalhar: 'Cooldown de 1h por servidor, compartilhado entre as profissões. A profissão é escolhida em /trabalhos e algumas exigem nível. O botão Definir lembrete avisa neste canal.',
  trabalhos: 'Profissões: Organizador de Estoque (nível 0), Atendente (nível 5), Cozinheiro (nível 10), Mecânico (nível 15), Programador (nível 20), Gerente (nível 30), Empresário (nível 50).',
  transferir: 'Confirmação antes de enviar, moedas saem da carteira. O banco não entra em transferências.',
  loja: 'Hub único com categorias: Temas, Banners e Decorações numa vitrine (navegue entre os itens, filtre, veja a prévia no seu perfil, compre e use), Personalizados (fundos animados, banner próprio, cor de fundo e cores do perfil), Presets, Inventário e Ração do pet. Temas a partir de 500 moedas (o Padrão é grátis); banners prontos e decorações também têm opção grátis. Fundos animados: 11 opções de 1.200 a 2.500 moedas, equipáveis no /perfil. Banner próprio: 150 moedas por mudança, cooldown de 1h. Presets guardam seu visual inteiro para aplicar depois: salvar e aplicar é grátis nos slots que você tem, e cada slot extra custa 1.000 moedas (até 8 presets). Ração do pet: 1 por 30, 5 por 120 ou 10 por 200 moedas, guardada no inventário. Cor de fundo, cor da barra de XP e cor do círculo do avatar: grátis, cooldown de 5 min.',
  leaderboard: 'Os 10 membros com maior nível e XP do servidor. O XP é por servidor.',
  rank: 'Seu nível, XP, progresso e posição no ranking do servidor.',
  semanal: '+700 moedas a cada 7 dias, direto na carteira. O botão Definir lembrete avisa neste canal.',
  mensal: '+3.000 moedas a cada 30 dias, direto na carteira. O botão Definir lembrete avisa neste canal.',
  crime: 'Cooldown de 1h. Sucesso rende 50–300 moedas; falha cobra multa de 50–150 da carteira e prende por 15 minutos (sem /crime e sem /roubar). O banco é intocável. O botão Definir lembrete avisa neste canal.',
  roubar: 'Cooldown de 2h. Sucesso rouba 5–15% da carteira da vítima (teto de 500; a vítima precisa ter pelo menos 100 na carteira). Falha paga 100 de multa pra vítima e prende por 15 minutos. O banco não pode ser roubado. O botão Definir lembrete avisa neste canal.',
  roleta: 'Aposta de 10 a 10.000 moedas da carteira. Vermelho e preto pagam 2×, verde (o zero) paga 14×, com as probabilidades justas da roleta.',
  pescar: 'Cooldown de 30 minutos. O peixe é sorteado por raridade (comum a lendário), vendido na hora e o valor cai na carteira. O botão Definir lembrete avisa neste canal.',
  'caçar': 'Cooldown de 30 minutos. O animal é sorteado por raridade (comum a lendário), vendido na hora e o valor cai na carteira. O botão Definir lembrete avisa neste canal.',
  minerar: 'Cooldown de 30 minutos. O minério é sorteado por raridade (comum a lendário), vendido na hora e o valor cai na carteira. O botão Definir lembrete avisa neste canal.',
  caixa: 'Três níveis no menu: Comum (250 moedas, prêmio de 50 a 2.000), Rara (1.000, prêmio de 300 a 8.000) e Lendária (5.000, prêmio de 1.500 a 30.000), mais XP do nível. Limite de uma caixa a cada 6h, qualquer nível. O botão Definir lembrete avisa neste canal.',
  rep: '+1 de reputação para outro usuário, uma vez por dia. Não pode para si mesmo nem para bot. O botão Definir lembrete avisa neste canal.',
  investir: 'Bolsa da Kurova: compre e venda cotas com moedas da carteira (mínimo de 10). O preço muda a cada hora; você pode vender quando quiser, sem taxa. Nunca perde mais do que aplicou.',
  pet: 'Adote 1 pet grátis, dê um nome e cuide dele: alimentar consome 1 ração comprada na /loja, brincar é grátis. Fome e felicidade caem com o tempo e o pet sobe de nível com o cuidado. Dá pra equipar o pet no seu /perfil e ele nunca morre.',
  warn: 'Advertências com histórico por servidor: /warn aplicar registra e avisa a pessoa por mensagem direta, /warn historico mostra as advertências e permite remover. Sem punição automática.',
  unban: 'Desbane pelo ID do usuário, com confirmação antes. O motivo é opcional.',
  lock: 'Tranca o canal para o @everyone não enviar mensagens. As permissões atuais são guardadas e restauradas no /unlock.',
  unlock: 'Destranca o canal e restaura as permissões de antes do /lock.',
  tempban: 'Bane por tempo determinado (1 hora a 30 dias), com confirmação antes, e desbane sozinho no prazo. Quem é banido recebe uma mensagem direta com a duração, quando possível.',
  missoes: '3 missões por dia, sorteadas pra você: o progresso conta sozinho ao usar os comandos (trabalhar, pescar, apostar e outros) e cada missão completa paga moedas + XP no resgate. Novas missões à meia-noite.',
  casar: 'Peça alguém em casamento: custa 1.000 moedas da carteira de quem pede, só debitadas se a pessoa aceitar (o pedido vale 5 minutos). Casados ganham +1 de reputação por dia um para o outro no /rep e o casamento aparece no /perfil.',
  divorciar: 'Encerra seu casamento atual, com confirmação. Sem custo; a outra pessoa é avisada por mensagem direta, quando possível.',
  cla: 'Crie um clã por 5.000 moedas ou entre em um por convite: até 20 membros, tesouro comum com depósitos, ranking de clãs e o clã aparece no /perfil. O líder expulsa, transfere a liderança ou dissolve.',
  pd: 'PD/Lady do servidor: quem tem permissão escolhe 1 PD e ele recebe o cargo configurado. O administrador ativa o sistema e define o cargo e quem pode adicionar. Trocar ou remover o PD tira o cargo do anterior.',
  ticket: 'Tickets de atendimento configuráveis por servidor: painel público com banner próprio e um botão por categoria (Suporte, Denúncia, Parceria e as que você criar, com emoji e cor do botão editáveis), cargos de equipe gerais e por categoria, limite de tickets por usuário, textos do painel e da mensagem inicial editáveis. Cada ticket é um canal privado; a equipe pode assumir, fechar com transcrição (canal e/ou DM de quem abriu), reabrir e excluir. Só para administradores ou quem tem Gerenciar Servidor.',
  painel: 'Mensagens formatadas do servidor enviadas pela Kurova: boas-vindas, regras, novidades e suporte, com banner próprio, botões e textos editáveis por servidor. Escolha o canal de cada uma e reenvie para atualizar a mesma mensagem, sem duplicar. O suporte envia o painel de tickets configurado no /ticket. Só para administradores ou quem tem Gerenciar Servidor.',
  antiraid: 'Proteção do servidor: idade mínima da conta pra entrar, limite de entradas por minuto e menções em massa (apaga e dá timeout). Desligado por padrão; nunca bane e nunca age em bots ou administradores. Só para administradores ou quem tem Gerenciar Servidor.',
};

function comandosDaCategoria(client, categoria) {
  return [...client.commands.values()]
    .filter((cmd) => !COMANDOS_OCULTOS.includes(cmd.data.name))
    .filter((cmd) => (CATEGORIA_DO_COMANDO[cmd.data.name] ?? 'utilidades') === categoria)
    .sort((a, b) => a.data.name.localeCompare(b.data.name));
}

// Tira o emoji Unicode inicial da descrição do comando (o menu já tem
// o emoji personalizado como ícone da opção).
function descricaoLimpa(descricao) {
  return String(descricao ?? '').replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, '').trim();
}

function menuCategorias(selecionada, executorId, moeda = 'moedas') {
  const menu = new StringSelectMenuBuilder()
    .setCustomId(`menu_ajuda${executorId ? `:${executorId}` : ''}`)
    .setPlaceholder('Escolha uma categoria de comandos')
    .addOptions(
      Object.entries(CATEGORIAS)
        .filter(([, cat]) => cat.tipo === 'categoria')
        .map(([valor, cat]) =>
          new StringSelectMenuOptionBuilder()
            .setLabel(cat.label)
            .setValue(valor)
            .setDescription(comMoeda(cat.descricao, moeda))
            .setEmoji(emojiOption(cat.emoji))
            .setDefault(valor === selecionada),
        ),
    );
  return new ActionRowBuilder().addComponents(menu);
}

// Menu de comandos de uma categoria (usado na vista da categoria e na
// de detalhe, para trocar de comando sem voltar ao hub). O valor é o
// nome do comando — o handler aceita porque o nome é chave de
// CATEGORIAS. Máximo de 25 opções: a maior categoria (Economia) tem 21.
function menuComandos(client, categoria, selecionado, executorId) {
  const comandos = comandosDaCategoria(client, categoria);
  const menu = new StringSelectMenuBuilder()
    .setCustomId(`menu_ajuda${executorId ? `:${executorId}` : ''}`)
    .setPlaceholder('Escolha um comando para ver detalhes')
    .addOptions(
      comandos.map((cmd) =>
        new StringSelectMenuOptionBuilder()
          .setLabel(`/${cmd.data.name}`)
          .setValue(cmd.data.name)
          .setDescription(descricaoLimpa(cmd.data.description).slice(0, 100))
          .setEmoji(emojiOption(EMOJI_DO_COMANDO[cmd.data.name] ?? 'robo'))
          .setDefault(cmd.data.name === selecionado),
      ),
    );
  return new ActionRowBuilder().addComponents(menu);
}

// Botões do painel: Começar agora (verde) e Ver no site (link para
// a página pública), mais a navegação de sempre — Voltar fora do hub, Atualizar (o customId carrega a
// vista: menu, categoria, comando ou primeiros-passos) e Fechar.
// Máximo de 5 botões por linha.
function botoesAjuda(vista, executorId) {
  const suf = executorId ? `:${executorId}` : '';
  const row = new ActionRowBuilder();
  if (vista) {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`btn_ajuda_voltar${suf}`)
        .setLabel('Voltar')
        .setStyle(ButtonStyle.Secondary)
        .setEmoji(emojiOption('seta_esq')),
    );
  }
  if (vista !== VISTA_PRIMEIROS_PASSOS) {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`btn_ajuda_passos${suf}`)
        .setLabel('Começar agora')
        .setStyle(ButtonStyle.Success)
        .setEmoji(emojiOption('ola')),
    );
  }
  row.addComponents(
    new ButtonBuilder()
      .setLabel('Ver no site')
      .setStyle(ButtonStyle.Link)
      .setURL(URL_PAGINA_PUBLICA)
      .setEmoji(emojiOption('mundo')),
    new ButtonBuilder()
      .setCustomId(`btn_ajuda_atualizar:${vista ?? 'menu'}${suf}`)
      .setLabel('Atualizar')
      .setStyle(ButtonStyle.Secondary)
      .setEmoji(emojiOption('atualizar')),
    new ButtonBuilder()
      .setCustomId(`btn_ajuda_fechar${suf}`)
      .setLabel('Fechar')
      .setStyle(ButtonStyle.Danger)
      .setEmoji(emojiOption('status_off')),
  );
  return row;
}

function rodapeAjuda(usuario) {
  const quem = usuario?.id
    ? `<@${usuario.id}>`
    : (usuario?.displayName ?? usuario?.username ?? null);
  return new TextDisplayBuilder().setContent(
    quem ? `-# Comando executado por: ${quem}` : '-# Kurova • Central de ajuda',
  );
}

// Container padrão, SEM accent_color: sem cor nenhuma em todas as
// vistas do /ajuda (pedido do Vitor). A cor configurável dos painéis
// do /config não é afetada.
function novoContainerAjuda() {
  return new ContainerBuilder();
}

function cabecalho(container, client, titulo, subtitulo) {
  const avatar = client.user.displayAvatarURL({ size: 128 });
  container.addSectionComponents(
    new SectionBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(titulo),
        new TextDisplayBuilder().setContent(subtitulo),
      )
      .setThumbnailAccessory(new ThumbnailBuilder().setURL(avatar)),
  );
  container.addSeparatorComponents(new SeparatorBuilder());
}

function containerHub(client, usuario, guildId, opcoes = {}) {
  const container = novoContainerAjuda();
  // Contagem pública: registrados menos os ocultos (/dono).
  const total = [...client.commands.keys()].filter((n) => !COMANDOS_OCULTOS.includes(n)).length;
  const moeda = moedaDaGuild(guildId);
  const mencao = usuario?.id ? `<@${usuario.id}>` : 'por aqui';
  const suf = usuario?.id ? `:${usuario.id}` : '';
  // Banner no topo, em media gallery (o arquivo vai anexado na
  // mensagem — ver payloadAjuda). opcoes.banner === false monta o
  // hub sem a gallery: é o caminho de reserva quando o envio com
  // anexo falha ao vivo (o /ajuda precisa abrir de qualquer jeito).
  if (opcoes.banner !== false) container.addMediaGalleryComponents(
    new MediaGalleryBuilder().addItems(
      new MediaGalleryItemBuilder()
        .setURL(`attachment://${NOME_BANNER}`)
        .setDescription('Kurova'),
    ),
  );
  cabecalho(
    container,
    client,
    `## ${emojiText('robo')} Ajuda - Kurova`,
    `Oi, ${mencao}. Sou a Kurova, um bot completo para a sua comunidade — perfil, níveis, jogos, utilidades, moderação e muito mais. Meus **${total} comandos** estão divididos em **7 categorias**; escolha uma no menu para ver o que cada comando faz.`,
  );
  // Bloco diferencial da Kurova, com botão de accessory que abre a
  // categoria Administração (onde fica o /config).
  container.addSectionComponents(
    new SectionBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `${emojiText('engrenagem')} **Do seu jeito, em cada servidor**\n` +
          'Boas-vindas, logs, automod, avisos, nome da moeda e até o XP ligado ou desligado: cada servidor ajusta a Kurova no **/config**, os cargos de quem entra ficam no **/autorole**, o bloqueio de comandos no **/cblock**, e cada usuário personaliza o próprio perfil. Nada fica preso a um servidor só — e novos sistemas chegam sem você precisar trocar de bot.',
        ),
      )
      .setButtonAccessory(
        new ButtonBuilder()
          .setCustomId(`btn_ajuda_cat:administracao${suf}`)
          .setLabel('Administração')
          .setStyle(ButtonStyle.Secondary)
          .setEmoji(emojiOption('engrenagem')),
      ),
  );
  container.addSectionComponents(
    new SectionBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `${emojiText('ola')} **Novo por aqui?**\n` +
          'O botão ao lado mostra o caminho curto: montar o perfil, conhecer a comunidade, subir de nível e, para administradores, deixar o servidor pronto.',
        ),
      )
      .setButtonAccessory(
        new ButtonBuilder()
          .setCustomId(`btn_ajuda_passos_acc${suf}`)
          .setLabel('Começar agora')
          .setStyle(ButtonStyle.Success)
          .setEmoji(emojiOption('ola')),
      ),
  );
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `${emojiText('lampada')} **Usando os comandos**\n` +
      'Digite **/** no chat e escolha o comando na lista que o Discord mostra. Opção **obrigatória** precisa ser preenchida; opção **opcional** você usa só se quiser mudar o comportamento padrão.\n' +
      '-# Quer o detalhe de um comando específico? Use `/ajuda comando:perfil`.',
    ),
  );
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `${emojiText('mundo')} **Fora do Discord também**\n` +
      'A lista completa de comandos está na página pública da Kurova, no botão **Ver no site** abaixo. Ficou alguma dúvida dentro do servidor? Chame um administrador.',
    ),
  );
  container.addActionRowComponents(menuCategorias(null, usuario?.id, moeda));
  container.addActionRowComponents(botoesAjuda(null, usuario?.id));
  container.addTextDisplayComponents(rodapeAjuda(usuario));
  return container;
}

function containerPrimeirosPassos(client, usuario, guildId) {
  const container = novoContainerAjuda();
  const moeda = moedaDaGuild(guildId);
  cabecalho(
    container,
    client,
    `## ${emojiText('ola')} Ajuda - Começar agora`,
    'O caminho curto para usar a Kurova sem se perder.',
  );
  const passos = [
    '**1. Monte seu perfil** — `/perfil` mostra seu perfil; a frase muda com `/bio`, e temas, banner e cor de fundo ficam na `/loja`.',
    '**2. Conheça a comunidade** — `/userinfo` e `/serverinfo` mostram quem é quem, `/avatar` exibe o avatar de qualquer pessoa.',
    '**3. Suba de nível** — conversar no servidor rende XP; acompanhe em `/rank` e compare em `/leaderboard`. O XP é separado em cada servidor.',
    '**4. Desafie alguém** — `/apostar duelo` abre um duelo de perguntas da Arena, com campeonatos, ranking e conquistas.',
    `**5. Cuide das suas ${comMoeda('moedas', moeda)}** — \`/daily\` entrega a recompensa do dia, \`/semanal\` e \`/mensal\` rendem ainda mais, \`/pescar\`, \`/caçar\` e \`/minerar\` vendem o que você coletar — e o banco guarda tudo com segurança.`,
    '**6. Administra o servidor?** — `/config` concentra boas-vindas, despedidas, logs, automod e o restante das configurações; os cargos de quem entra ficam no `/autorole` e o bloqueio de comandos no `/cblock`, tudo por servidor.',
  ];
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(passos.join('\n\n')),
  );
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent('-# Voltando, o menu de categorias mostra todos os comandos com exemplo de uso.'),
  );
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(menuCategorias(null, usuario?.id, moeda));
  container.addActionRowComponents(botoesAjuda(VISTA_PRIMEIROS_PASSOS, usuario?.id));
  container.addTextDisplayComponents(rodapeAjuda(usuario));
  return container;
}

function containerCategoria(client, categoria, usuario, guildId) {
  const container = novoContainerAjuda();
  const cat = CATEGORIAS[categoria];
  const comandos = comandosDaCategoria(client, categoria);
  const moeda = moedaDaGuild(guildId);
  cabecalho(
    container,
    client,
    `## ${emojiText(cat.emoji)} Ajuda - ${cat.label}`,
    `${comMoeda(cat.descricao, moeda)} — **${comandos.length}** ${comandos.length === 1 ? 'comando' : 'comandos'}`,
  );
  const texto = comandos
    .map((cmd) => `**/${cmd.data.name}** — ${descricaoLimpa(cmd.data.description)}\n-# Exemplo: \`${EXEMPLOS[cmd.data.name] ?? `/${cmd.data.name}`}\``)
    .join('\n\n');
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(texto || 'Nenhum comando nesta categoria.'),
  );
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent('-# Escolha um comando no menu abaixo para ver descrição completa, opções e exemplo.'),
  );
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(menuComandos(client, categoria, null, usuario?.id));
  container.addActionRowComponents(botoesAjuda(categoria, usuario?.id));
  container.addTextDisplayComponents(rodapeAjuda(usuario));
  return container;
}

// Linhas de opções/subcomandos lidas do SlashCommandBuilder real do
// comando (toJSON): subcomando vira `/cmd sub` com as opções dele;
// opção vira `nome (obrigatório/opcional)` com as escolhas, quando há.
function linhasOpcoes(cmd) {
  const json = cmd.data.toJSON();
  const opcoes = json.options ?? [];
  if (opcoes.length === 0) return null;
  const linhas = [];
  const tipoOpcao = (o) => {
    if (o.required) return 'obrigatório';
    return 'opcional';
  };
  const formatarOpcao = (o) => {
    const escolhas = (o.choices ?? []).map((c) => c.name).join(', ');
    return `\`${o.name}\` (${tipoOpcao(o)}) — ${o.description}${escolhas ? ` (${escolhas})` : ''}`;
  };
  for (const o of opcoes) {
    if (o.type === 1) {
      linhas.push(`• \`/${json.name} ${o.name}\` — ${o.description}`);
      for (const sub of o.options ?? []) {
        linhas.push(`  ◦ ${formatarOpcao(sub)}`);
      }
    } else if (o.type === 2) {
      linhas.push(`• \`${o.name}\` — ${o.description}`);
    } else {
      linhas.push(`• ${formatarOpcao(o)}`);
    }
  }
  return linhas.join('\n');
}

function containerDetalheComando(client, nome, usuario, guildId) {
  const container = novoContainerAjuda();
  const cmd = client.commands.get(nome);
  if (!cmd) return containerComandoNaoEncontrado(client, nome, usuario, guildId);
  const cat = CATEGORIAS[CATEGORIA_DO_COMANDO[nome] ?? 'utilidades'];
  const emoji = EMOJI_DO_COMANDO[nome] ?? 'robo';
  const moeda = moedaDaGuild(guildId);
  cabecalho(
    container,
    client,
    `## ${emojiText(emoji)} Ajuda - /${nome}`,
    descricaoLimpa(cmd.data.description),
  );
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `**Categoria:** ${cat.label}\n**Como usar:** \`${EXEMPLOS[nome] ?? `/${nome}`}\`\n**Cooldown:** ${COOLDOWN_MS / 1000}s entre usos do mesmo comando`,
    ),
  );
  const opcoes = linhasOpcoes(cmd);
  if (opcoes) {
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`**Opções:**\n${opcoes}`),
    );
  }
  if (DETALHES[nome]) {
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(comMoeda(DETALHES[nome], moeda)),
    );
  }
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(
    menuComandos(client, CATEGORIA_DO_COMANDO[nome] ?? 'utilidades', nome, usuario?.id),
  );
  container.addActionRowComponents(botoesAjuda(nome, usuario?.id));
  container.addTextDisplayComponents(rodapeAjuda(usuario));
  return container;
}

// Aviso formal para /ajuda comando:<nome> com nome que não existe.
function containerComandoNaoEncontrado(client, nome, usuario, guildId) {
  const container = novoContainerAjuda();
  const moeda = moedaDaGuild(guildId);
  cabecalho(
    container,
    client,
    `## ${emojiText('status_off')} Ajuda - Kurova`,
    `Não encontrei nenhum comando chamado **/${nome}**. Confira o nome ou escolha uma categoria no menu abaixo.`,
  );
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent('-# Exemplo de uso: `/ajuda comando:daily`.'),
  );
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(menuCategorias(null, usuario?.id, moeda));
  container.addActionRowComponents(botoesAjuda(null, usuario?.id));
  container.addTextDisplayComponents(rodapeAjuda(usuario));
  return container;
}

function containerAjuda(client, vista = null, usuario = null, guildId = null, opcoes = {}) {
  if (vista === VISTA_PRIMEIROS_PASSOS) return containerPrimeirosPassos(client, usuario, guildId);
  if (vista && ehComando(vista)) return containerDetalheComando(client, vista, usuario, guildId);
  if (vista && ehCategoria(vista)) return containerCategoria(client, vista, usuario, guildId);
  return containerHub(client, usuario, guildId, opcoes);
}

// Payload completo da mensagem do /ajuda (reply ou update): o hub
// leva o banner anexado para a media gallery; nas outras vistas
// files sai vazio para o anexo do hub não ficar sobrando na edição.
function payloadAjuda(client, vista = null, usuario = null, guildId = null, opcoes = {}) {
  const ehHub = !vista || (!ehCategoria(vista) && !ehComando(vista) && vista !== VISTA_PRIMEIROS_PASSOS);
  return {
    components: [containerAjuda(client, vista, usuario, guildId, opcoes)],
    files: ehHub && opcoes.banner !== false ? [new AttachmentBuilder(CAMINHO_BANNER, { name: NOME_BANNER })] : [],
    flags: MessageFlags.IsComponentsV2,
  };
}

module.exports = {
  CATEGORIAS,
  CATEGORIA_DO_COMANDO,
  COMANDOS_ESPERADOS,
  COMANDOS_OCULTOS,
  DETALHES,
  EMOJI_DO_COMANDO,
  EXEMPLOS,
  URL_PAGINA_PUBLICA,
  VISTA_PRIMEIROS_PASSOS,
  containerAjuda,
  payloadAjuda,
  NOME_BANNER,
  CAMINHO_BANNER,
  containerCategoria,
  containerComandoNaoEncontrado,
  containerDetalheComando,
  containerHub,
  containerPrimeirosPassos,
  menuCategorias,
  menuComandos,
  botoesAjuda,
  comandosDaCategoria,
};
