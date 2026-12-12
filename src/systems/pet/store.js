// Pet por usuário (global, 1 por pessoa): adoção grátis, fome e
// felicidade 0–100 com decaimento pelo tempo decorrido, calculado
// na leitura (sem timer). Negligência nunca mata: no mínimo o pet
// fica triste. Fica em pet.json via database/db.js.
//
// pet.json: { userId: {
//   especie, nome, xp, nivel, fome, felicidade,
//   atualizadoEm, ultimoAlimentar, ultimoBrincar, adotadoEm,
//   equipadoPerfil (bool; ausente = desequipado, pets antigos)
// } }
// Alimentar consome 1 ração do estoque da loja (loja.json, campo
// racoes — comprada na /loja, seção Ração do pet); não debita
// moedas na hora. Equipar no perfil mostra o pet no cartão PNG
// do /perfil (botão no /pet, padrão desequipado).
// xp é o progresso dentro do nível atual (como database/levels.js):
// subir de nível exige 100 × nível atual e desconta esse valor.
// ultimoAlimentar/ultimoBrincar são timestamps ou null (nunca fez).
const { read, write } = require('../../database/db');
const { consumirRacao } = require('../loja/store');

const ARQUIVO = 'pet.json';

// Espécies adotáveis; emoji é chave existente de utils/emojis.js.
const ESPECIES = {
  cachorro: { nome: 'Cachorro', emoji: 'cachorro', descricao: 'Companheiro fiel e brincalhão.' },
  peixe: { nome: 'Peixe', emoji: 'peixe', descricao: 'Calmo, vive no aquário dele.' },
  dragao: { nome: 'Dragão', emoji: 'dragao', descricao: 'Pequeno agora, lendário depois.' },
  robo: { nome: 'Robô', emoji: 'robo', descricao: 'Bipes, luzes e muita bateria.' },
  estrelinha: { nome: 'Estrelinha', emoji: 'estrela', descricao: 'Brilha até nos dias nublados.' },
  fenix: { nome: 'Fênix', emoji: 'fenix', descricao: 'Renasce das cinzas, sempre.' },
};

const FOME_INICIAL = 80;
const FELICIDADE_INICIAL = 80;
const DECAIMENTO_FOME_POR_HORA = 2;
const DECAIMENTO_FELICIDADE_POR_HORA = 1.5;

const ALIMENTAR_FOME = 35;
const ALIMENTAR_FELICIDADE = 5;
const ALIMENTAR_XP = 10;
const ALIMENTAR_COOLDOWN_MS = 10 * 60 * 1000;
const FOME_CHEIA = 95; // alimentar é recusado com fome >= 95

const BRINCAR_FELICIDADE = 25;
const BRINCAR_FOME = -5;
const BRINCAR_XP = 15;
const BRINCAR_COOLDOWN_MS = 30 * 60 * 1000;

const NOME_MIN = 2;
const NOME_MAX = 20;

function limitar(valor) {
  return Math.min(100, Math.max(0, valor));
}

function xpParaProximoNivel(nivel) {
  return 100 * nivel;
}

function estagioDoNivel(nivel) {
  if (nivel >= 20) return 'Lendário';
  if (nivel >= 10) return 'Adulto';
  if (nivel >= 5) return 'Jovem';
  return 'Filhote';
}

// Humor em texto conforme os medidores (já com decaimento aplicado).
function humorDoPet(pet) {
  if (pet.fome <= 15 && pet.felicidade <= 15) return 'Muito triste';
  if (pet.fome <= 25) return 'Com muita fome';
  if (pet.felicidade <= 25) return 'Triste';
  if (pet.fome >= 70 && pet.felicidade >= 70) return 'Feliz';
  if (pet.fome >= 45 && pet.felicidade >= 45) return 'Contente';
  return 'Normal';
}

// Aplica o decaimento pelo tempo desde atualizadoEm. Muta e devolve
// o próprio pet; sem tempo decorrido (ou relógio para trás), nada muda.
function aplicarDecaimento(pet, agora = Date.now()) {
  const horas = (agora - (pet.atualizadoEm ?? agora)) / 3_600_000;
  if (horas > 0) {
    pet.fome = limitar(pet.fome - DECAIMENTO_FOME_POR_HORA * horas);
    pet.felicidade = limitar(pet.felicidade - DECAIMENTO_FELICIDADE_POR_HORA * horas);
    pet.atualizadoEm = agora;
  }
  return pet;
}

function ganharXp(pet, quantidade) {
  pet.xp += quantidade;
  let subiu = false;
  while (pet.xp >= xpParaProximoNivel(pet.nivel)) {
    pet.xp -= xpParaProximoNivel(pet.nivel);
    pet.nivel += 1;
    subiu = true;
  }
  return subiu;
}

function getDados() {
  return read(ARQUIVO);
}

function saveDados(dados) {
  write(ARQUIVO, dados);
  return dados;
}

// Pet atual do usuário (ou null), já com o decaimento aplicado e
// persistido — a próxima leitura parte do valor novo.
function getPet(userId, agora = Date.now()) {
  const dados = getDados();
  const pet = dados[userId] ?? null;
  if (!pet) return null;
  const antes = pet.atualizadoEm;
  aplicarDecaimento(pet, agora);
  if (pet.atualizadoEm !== antes) saveDados(dados);
  return pet;
}

// Adoção grátis, 1 pet por usuário. Nome padrão é o da espécie.
function adotarPet(userId, especie, agora = Date.now()) {
  if (!ESPECIES[especie]) return { ok: false, erro: 'Essa espécie não existe. Escolha uma do menu.' };
  const dados = getDados();
  if (dados[userId]) return { ok: false, erro: 'Você já tem um pet. Cuide bem dele!' };
  dados[userId] = {
    especie,
    nome: ESPECIES[especie].nome,
    xp: 0,
    nivel: 1,
    fome: FOME_INICIAL,
    felicidade: FELICIDADE_INICIAL,
    atualizadoEm: agora,
    ultimoAlimentar: null,
    ultimoBrincar: null,
    adotadoEm: agora,
    equipadoPerfil: false,
  };
  saveDados(dados);
  return { ok: true, pet: dados[userId] };
}

function restanteCooldown(ultimo, cooldownMs, agora) {
  if (!ultimo) return 0;
  return Math.max(0, cooldownMs - (agora - ultimo));
}

function textoEspera(ms) {
  const minutos = Math.ceil(ms / 60_000);
  return minutos === 1 ? '1 minuto' : `${minutos} minutos`;
}

// Alimentar: consome 1 ração do estoque da /loja, +35 fome,
// +5 felicidade, +10 XP, cooldown de 10min. Recusado em cooldown,
// com fome >= 95 ou sem ração (nesses casos nada é consumido nem
// debitado — a ordem das checagens garante isso).
function alimentarPet(userId, agora = Date.now()) {
  const dados = getDados();
  const pet = dados[userId] ?? null;
  if (!pet) return { ok: false, erro: 'Você ainda não tem um pet. Adote um no /pet.' };
  aplicarDecaimento(pet, agora);

  const espera = restanteCooldown(pet.ultimoAlimentar, ALIMENTAR_COOLDOWN_MS, agora);
  if (espera > 0) {
    saveDados(dados);
    return { ok: false, erro: `Calma, ele acabou de comer. Tente de novo em ${textoEspera(espera)}.`, restanteMs: espera };
  }
  if (pet.fome >= FOME_CHEIA) {
    saveDados(dados);
    return { ok: false, erro: `${pet.nome} já está de barriga cheia.` };
  }
  const consumo = consumirRacao(userId);
  if (!consumo.ok) {
    saveDados(dados);
    return { ok: false, motivo: 'sem_racao', racoes: 0, erro: 'Você não tem ração. Compre na /loja, na seção Ração do pet.' };
  }
  pet.fome = limitar(pet.fome + ALIMENTAR_FOME);
  pet.felicidade = limitar(pet.felicidade + ALIMENTAR_FELICIDADE);
  const subiuNivel = ganharXp(pet, ALIMENTAR_XP);
  pet.ultimoAlimentar = agora;
  pet.atualizadoEm = agora;
  saveDados(dados);
  return { ok: true, pet, racoes: consumo.racoes, subiuNivel };
}

// Brincar: grátis, cooldown de 30min, +25 felicidade, -5 fome, +15 XP.
function brincarPet(userId, agora = Date.now()) {
  const dados = getDados();
  const pet = dados[userId] ?? null;
  if (!pet) return { ok: false, erro: 'Você ainda não tem um pet. Adote um no /pet.' };
  aplicarDecaimento(pet, agora);

  const espera = restanteCooldown(pet.ultimoBrincar, BRINCAR_COOLDOWN_MS, agora);
  if (espera > 0) {
    saveDados(dados);
    return { ok: false, erro: `${pet.nome} está descansando da brincadeira. Tente de novo em ${textoEspera(espera)}.`, restanteMs: espera };
  }

  pet.felicidade = limitar(pet.felicidade + BRINCAR_FELICIDADE);
  pet.fome = limitar(pet.fome + BRINCAR_FOME);
  const subiuNivel = ganharXp(pet, BRINCAR_XP);
  pet.ultimoBrincar = agora;
  pet.atualizadoEm = agora;
  saveDados(dados);
  return { ok: true, pet, subiuNivel };
}

// Pet equipado no /perfil: estado persistente por usuário, padrão
// desequipado (pets adotados antes do recurso não têm o campo).
// Equipado, o cartão PNG do /perfil mostra o pet num canto.
function petEquipadoPerfil(pet) {
  return pet?.equipadoPerfil === true;
}

function setPetEquipadoPerfil(userId, valor) {
  const dados = getDados();
  const pet = dados[userId] ?? null;
  if (!pet) return { ok: false, erro: 'Você ainda não tem um pet. Adote um no /pet.' };
  pet.equipadoPerfil = !!valor;
  saveDados(dados);
  return { ok: true, pet, equipado: pet.equipadoPerfil };
}

function alternarPetEquipadoPerfil(userId) {
  const pet = getDados()[userId] ?? null;
  if (!pet) return { ok: false, erro: 'Você ainda não tem um pet. Adote um no /pet.' };
  return setPetEquipadoPerfil(userId, !petEquipadoPerfil(pet));
}

// Nome do pet: 2–20 caracteres, sem menção nem link (o nome é
// repetido pela Kurova no painel e no /perfil).
function validarNomePet(texto) {
  const nome = String(texto ?? '').replace(/\s+/g, ' ').trim();
  if (nome.length < NOME_MIN || nome.length > NOME_MAX) {
    return { ok: false, erro: `O nome precisa ter de ${NOME_MIN} a ${NOME_MAX} caracteres.` };
  }
  if (/@everyone|@here|<@[!&]?\d+>|<#\d+>/i.test(nome)) {
    return { ok: false, erro: 'O nome não pode ter menções.' };
  }
  if (/https?:\/\/|www\.|discord\.gg\//i.test(nome)) {
    return { ok: false, erro: 'O nome não pode ter links.' };
  }
  return { ok: true, nome };
}

function renomearPet(userId, texto, agora = Date.now()) {
  const dados = getDados();
  const pet = dados[userId] ?? null;
  if (!pet) return { ok: false, erro: 'Você ainda não tem um pet. Adote um no /pet.' };
  const validacao = validarNomePet(texto);
  if (!validacao.ok) return validacao;
  aplicarDecaimento(pet, agora);
  pet.nome = validacao.nome;
  pet.atualizadoEm = agora;
  saveDados(dados);
  return { ok: true, pet };
}

module.exports = {
  ARQUIVO,
  ESPECIES,
  FOME_INICIAL,
  FELICIDADE_INICIAL,
  DECAIMENTO_FOME_POR_HORA,
  DECAIMENTO_FELICIDADE_POR_HORA,
  ALIMENTAR_FOME,
  ALIMENTAR_FELICIDADE,
  ALIMENTAR_XP,
  ALIMENTAR_COOLDOWN_MS,
  FOME_CHEIA,
  BRINCAR_FELICIDADE,
  BRINCAR_FOME,
  BRINCAR_XP,
  BRINCAR_COOLDOWN_MS,
  NOME_MIN,
  NOME_MAX,
  xpParaProximoNivel,
  estagioDoNivel,
  humorDoPet,
  aplicarDecaimento,
  ganharXp,
  getPet,
  adotarPet,
  alimentarPet,
  brincarPet,
  petEquipadoPerfil,
  setPetEquipadoPerfil,
  alternarPetEquipadoPerfil,
  validarNomePet,
  renomearPet,
};
