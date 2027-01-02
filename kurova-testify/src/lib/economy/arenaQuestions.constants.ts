import type { KvEmoji } from "@config/emojis";

/**
 * Banco de perguntas da Arena (o /apostar antigo): 8 categorias × 3 dificuldades × 5 perguntas = 120.
 * Só habilidade, sem moedas: as recompensas são XP e medalhas, como no bot antigo.
 */

export type ArenaCategoryId =
	"geral" | "matematica" | "historia" | "geografia" | "ciencias" | "tecnologia" | "cultura" | "portugues";

export type ArenaDifficultyId = "facil" | "medio" | "dificil";

export interface ArenaCategory {
	id: ArenaCategoryId;
	nome: string;
	icone: KvEmoji;
}

export interface ArenaDifficulty {
	id: ArenaDifficultyId;
	nome: string;
	icone: KvEmoji;
}

/** p: pergunta, o: 4 opções, c: índice da correta. */
export interface ArenaQuestion {
	p: string;
	o: string[];
	c: number;
}

/** Uma pergunta sorteada para um duelo, com as opções já embaralhadas. */
export interface ArenaDrawnQuestion extends ArenaQuestion {
	chave: string;
	desempate: boolean;
}

export interface ArenaAchievement {
	id: string;
	nome: string;
	descricao: string;
	icone: KvEmoji;
}

export const ARENA_QUESTIONS_PER_DUEL = 5;
export const ARENA_MAX_QUESTIONS = 11;
export const ARENA_QUESTION_TIME_MS = 20_000;
export const ARENA_INVITE_EXPIRES_MS = 10 * 60_000;
export const ARENA_INACTIVITY_MAX_MS = 10 * 60_000;
export const ARENA_XP_WINNER = 50;
export const ARENA_XP_LOSER = 10;
export const ARENA_XP_DRAW = 25;
export const ARENA_XP_CHAMPION = 200;
export const ARENA_POINTS_WIN = 3;
export const ARENA_POINTS_DRAW = 1;
export const ARENA_CHAMPIONSHIP_SIZES = [4, 8, 16] as const;
export const ARENA_CHAMPIONSHIP_MIN = 4;

export const ARENA_ACHIEVEMENTS: readonly ArenaAchievement[] = [
	{
		id: "primeira_vitoria",
		nome: "Primeira Vitória",
		descricao: "Vença seu primeiro duelo na Arena.",
		icone: "trofeu",
	},
	{ id: "vitorias_10", nome: "Veterano da Arena", descricao: "Vença 10 duelos.", icone: "conquista" },
	{ id: "vitorias_50", nome: "Lenda da Arena", descricao: "Vença 50 duelos.", icone: "coroa" },
	{ id: "campeao", nome: "Campeão", descricao: "Vença um campeonato.", icone: "estrela" },
	{ id: "sequencia_5", nome: "Em Chamas", descricao: "Vença 5 duelos seguidos.", icone: "fogo" },
	{
		id: "especialista_geral",
		nome: "Especialista em Conhecimentos Gerais",
		descricao: "Acerte 20 perguntas de Conhecimentos gerais.",
		icone: "escola",
	},
];

export const ARENA_CATEGORIES = [
	{
		id: "geral",
		nome: "Conhecimentos gerais",
		icone: "mapa",
	},
	{
		id: "matematica",
		nome: "Matemática",
		icone: "grafico",
	},
	{
		id: "historia",
		nome: "História",
		icone: "livro",
	},
	{
		id: "geografia",
		nome: "Geografia",
		icone: "mapa",
	},
	{
		id: "ciencias",
		nome: "Ciências",
		icone: "escola",
	},
	{
		id: "tecnologia",
		nome: "Tecnologia",
		icone: "engrenagem",
	},
	{
		id: "cultura",
		nome: "Cultura pop",
		icone: "musica",
	},
	{
		id: "portugues",
		nome: "Português",
		icone: "lapis",
	},
] as const;

export const ARENA_DIFFICULTIES = [
	{
		id: "facil",
		nome: "Fácil",
		icone: "estrela",
	},
	{
		id: "medio",
		nome: "Médio",
		icone: "nivel",
	},
	{
		id: "dificil",
		nome: "Difícil",
		icone: "fogo",
	},
] as const;

export const ARENA_QUESTIONS: Record<ArenaCategoryId, Record<ArenaDifficultyId, readonly ArenaQuestion[]>> = {
	geral: {
		facil: [
			{
				p: "Qual é a capital do Brasil?",
				o: ["São Paulo", "Brasília", "Rio de Janeiro", "Salvador"],
				c: 1,
			},
			{
				p: "Quantos dias tem uma semana?",
				o: ["5", "6", "8", "7"],
				c: 3,
			},
			{
				p: "Qual é o maior planeta do Sistema Solar?",
				o: ["Marte", "Saturno", "Júpiter", "Netuno"],
				c: 2,
			},
			{
				p: "Qual animal é conhecido como o melhor amigo do homem?",
				o: ["Gato", "Cavalo", "Cachorro", "Papagaio"],
				c: 2,
			},
			{
				p: "Qual é a cor do céu em um dia claro?",
				o: ["Verde", "Azul", "Vermelho", "Amarelo"],
				c: 1,
			},
		],
		medio: [
			{
				p: "Qual é o maior oceano do mundo?",
				o: ["Atlântico", "Índico", "Ártico", "Pacífico"],
				c: 3,
			},
			{
				p: "Em que ano o homem pisou na Lua pela primeira vez?",
				o: ["1959", "1969", "1979", "1989"],
				c: 1,
			},
			{
				p: "Qual é o idioma com mais falantes nativos no mundo?",
				o: ["Inglês", "Espanhol", "Mandarim", "Hindi"],
				c: 2,
			},
			{
				p: "Quantos continentes existem na Terra?",
				o: ["5", "6", "7", "8"],
				c: 2,
			},
			{
				p: "Qual país é conhecido como a terra do sol nascente?",
				o: ["China", "Coreia", "Tailândia", "Japão"],
				c: 3,
			},
		],
		dificil: [
			{
				p: "Qual é o menor país do mundo?",
				o: ["Mônaco", "Vaticano", "San Marino", "Malta"],
				c: 1,
			},
			{
				p: "Qual rio é considerado o mais longo do mundo?",
				o: ["Amazonas", "Nilo", "Yangtzé", "Mississipi"],
				c: 1,
			},
			{
				p: "Quantos lados tem um dodecágono?",
				o: ["10", "11", "12", "14"],
				c: 2,
			},
			{
				p: "Qual é a capital da Austrália?",
				o: ["Sydney", "Melbourne", "Camberra", "Perth"],
				c: 2,
			},
			{
				p: "Em que ano foi fundada a ONU?",
				o: ["1919", "1939", "1945", "1950"],
				c: 2,
			},
		],
	},
	matematica: {
		facil: [
			{
				p: "Quanto é 7 × 8?",
				o: ["54", "56", "58", "64"],
				c: 1,
			},
			{
				p: "Quanto é 15 + 27?",
				o: ["40", "41", "43", "42"],
				c: 3,
			},
			{
				p: "Quanto é 100 ÷ 4?",
				o: ["20", "24", "25", "30"],
				c: 2,
			},
			{
				p: "Quanto é 9²?",
				o: ["18", "72", "99", "81"],
				c: 3,
			},
			{
				p: "Qual é o dobro de 25?",
				o: ["45", "50", "55", "60"],
				c: 1,
			},
		],
		medio: [
			{
				p: "Quanto é 12 × 12?",
				o: ["124", "132", "144", "154"],
				c: 2,
			},
			{
				p: "Qual é a raiz quadrada de 169?",
				o: ["11", "12", "14", "13"],
				c: 3,
			},
			{
				p: "Quanto é 15% de 200?",
				o: ["20", "25", "30", "35"],
				c: 2,
			},
			{
				p: "Qual é o próximo número da sequência 2, 4, 8, 16...?",
				o: ["24", "28", "30", "32"],
				c: 3,
			},
			{
				p: "Quanto é 3³?",
				o: ["9", "18", "27", "33"],
				c: 2,
			},
		],
		dificil: [
			{
				p: "Quanto é 17 × 19?",
				o: ["313", "323", "333", "343"],
				c: 1,
			},
			{
				p: "Qual é o valor de π com duas casas decimais?",
				o: ["3,12", "3,14", "3,16", "3,18"],
				c: 1,
			},
			{
				p: "Quanto é 144 ÷ 12 + 8?",
				o: ["18", "20", "22", "24"],
				c: 1,
			},
			{
				p: "Qual é o mínimo múltiplo comum de 4 e 6?",
				o: ["10", "12", "18", "24"],
				c: 1,
			},
			{
				p: "Se x + 7 = 15, quanto vale x?",
				o: ["6", "7", "8", "9"],
				c: 2,
			},
		],
	},
	historia: {
		facil: [
			{
				p: "Quem foi o primeiro presidente do Brasil?",
				o: ["Dom Pedro I", "Getúlio Vargas", "Deodoro da Fonseca", "Juscelino Kubitschek"],
				c: 2,
			},
			{
				p: "Em que ano os portugueses chegaram ao Brasil?",
				o: ["1400", "1450", "1500", "1550"],
				c: 2,
			},
			{
				p: "Quem pintou a Mona Lisa?",
				o: ["Van Gogh", "Picasso", "Leonardo da Vinci", "Michelangelo"],
				c: 2,
			},
			{
				p: "Qual império construiu o Coliseu?",
				o: ["Grego", "Egípcio", "Romano", "Persa"],
				c: 2,
			},
			{
				p: "Quem foi Dom Pedro I?",
				o: [
					"Primeiro presidente do Brasil",
					"Primeiro imperador do Brasil",
					"Descobridor do Brasil",
					"Primeiro governador-geral",
				],
				c: 1,
			},
		],
		medio: [
			{
				p: "Em que ano terminou a Segunda Guerra Mundial?",
				o: ["1943", "1944", "1945", "1946"],
				c: 2,
			},
			{
				p: "Quem escreveu a Declaração de Independência dos Estados Unidos?",
				o: ["George Washington", "Thomas Jefferson", "Abraham Lincoln", "Benjamin Franklin"],
				c: 1,
			},
			{
				p: "Em que ano foi proclamada a República no Brasil?",
				o: ["1822", "1889", "1930", "1964"],
				c: 1,
			},
			{
				p: "Qual civilização construiu as pirâmides de Gizé?",
				o: ["Maias", "Astecas", "Egípcios", "Gregos"],
				c: 2,
			},
			{
				p: "Em que século aconteceu a Revolução Industrial?",
				o: ["Século XVI", "Século XVII", "Século XVIII", "Século XIX"],
				c: 2,
			},
		],
		dificil: [
			{
				p: "Em que ano aconteceu a Revolução Russa?",
				o: ["1905", "1917", "1921", "1933"],
				c: 1,
			},
			{
				p: "Quem foi o primeiro imperador de Roma?",
				o: ["Júlio César", "Nero", "Augusto", "Calígula"],
				c: 2,
			},
			{
				p: "Em que ano foi assinada a Magna Carta na Inglaterra?",
				o: ["1066", "1215", "1348", "1492"],
				c: 1,
			},
			{
				p: "Qual foi a primeira capital do Brasil?",
				o: ["Rio de Janeiro", "Salvador", "São Paulo", "Recife"],
				c: 1,
			},
			{
				p: "Em que ano começou a Primeira Guerra Mundial?",
				o: ["1912", "1914", "1916", "1918"],
				c: 1,
			},
		],
	},
	geografia: {
		facil: [
			{
				p: "Qual é a capital da França?",
				o: ["Londres", "Paris", "Madri", "Roma"],
				c: 1,
			},
			{
				p: "Qual é o maior país do mundo em território?",
				o: ["China", "Estados Unidos", "Canadá", "Rússia"],
				c: 3,
			},
			{
				p: "Qual é a capital do Japão?",
				o: ["Seul", "Pequim", "Tóquio", "Bangkok"],
				c: 2,
			},
			{
				p: "Em que continente fica o Egito?",
				o: ["Ásia", "Europa", "África", "Oceania"],
				c: 2,
			},
			{
				p: "Qual é o maior deserto quente do mundo?",
				o: ["Gobi", "Saara", "Atacama", "Kalahari"],
				c: 1,
			},
		],
		medio: [
			{
				p: "Qual é a capital do Canadá?",
				o: ["Toronto", "Vancouver", "Ottawa", "Montreal"],
				c: 2,
			},
			{
				p: "Qual rio passa por Londres?",
				o: ["Sena", "Tâmisa", "Danúbio", "Reno"],
				c: 1,
			},
			{
				p: "Qual é a capital da Argentina?",
				o: ["Santiago", "Montevidéu", "Buenos Aires", "Lima"],
				c: 2,
			},
			{
				p: "Qual é a montanha mais alta da América do Sul?",
				o: ["Aconcágua", "Huayna Potosí", "Chimborazo", "Cotopaxi"],
				c: 0,
			},
			{
				p: "Qual é a capital da Turquia?",
				o: ["Istambul", "Ancara", "Izmir", "Antália"],
				c: 1,
			},
		],
		dificil: [
			{
				p: "Qual é a capital da Islândia?",
				o: ["Oslo", "Reiquiavique", "Helsinque", "Bergen"],
				c: 1,
			},
			{
				p: "Qual é o país com a maior população do mundo?",
				o: ["China", "Índia", "Estados Unidos", "Indonésia"],
				c: 1,
			},
			{
				p: "Qual é o menor continente do mundo?",
				o: ["Europa", "Oceania", "África", "Antártida"],
				c: 1,
			},
			{
				p: "Qual é a capital do Cazaquistão?",
				o: ["Tashkent", "Astana", "Bishkek", "Dushanbe"],
				c: 1,
			},
			{
				p: "Em que país fica o Monte Kilimanjaro?",
				o: ["Quênia", "Tanzânia", "Uganda", "Etiópia"],
				c: 1,
			},
		],
	},
	ciencias: {
		facil: [
			{
				p: "Qual é o planeta mais próximo do Sol?",
				o: ["Vênus", "Mercúrio", "Terra", "Marte"],
				c: 1,
			},
			{
				p: "Qual é a fórmula química da água?",
				o: ["CO2", "O2", "H2O", "NaCl"],
				c: 2,
			},
			{
				p: "Quantos ossos tem o corpo humano adulto?",
				o: ["106", "156", "206", "256"],
				c: 2,
			},
			{
				p: "Qual gás as plantas absorvem para fazer fotossíntese?",
				o: ["Oxigênio", "Nitrogênio", "Dióxido de carbono", "Hidrogênio"],
				c: 2,
			},
			{
				p: "Qual órgão bombeia o sangue pelo corpo?",
				o: ["Pulmão", "Fígado", "Rim", "Coração"],
				c: 3,
			},
		],
		medio: [
			{
				p: "Qual é o símbolo químico do ouro?",
				o: ["Ag", "Au", "Gd", "Or"],
				c: 1,
			},
			{
				p: "Qual é a velocidade da luz no vácuo?",
				o: ["150 mil km/s", "300 mil km/s", "500 mil km/s", "1 milhão de km/s"],
				c: 1,
			},
			{
				p: "Qual parte da célula guarda o material genético?",
				o: ["Citoplasma", "Núcleo", "Mitocôndria", "Vacúolo"],
				c: 1,
			},
			{
				p: "Qual é o maior órgão do corpo humano?",
				o: ["Fígado", "Coração", "Pele", "Pulmão"],
				c: 2,
			},
			{
				p: "Quantos cromossomos tem uma célula humana normal?",
				o: ["23", "44", "46", "48"],
				c: 2,
			},
		],
		dificil: [
			{
				p: "Qual é o elemento químico mais abundante no universo?",
				o: ["Oxigênio", "Carbono", "Hélio", "Hidrogênio"],
				c: 3,
			},
			{
				p: "Quem propôs a teoria da relatividade?",
				o: ["Isaac Newton", "Albert Einstein", "Niels Bohr", "Galileu Galilei"],
				c: 1,
			},
			{
				p: "Qual é o nome do processo de divisão celular que gera duas células iguais?",
				o: ["Meiose", "Mitose", "Fotossíntese", "Osmose"],
				c: 1,
			},
			{
				p: "Qual é a unidade de medida da força no Sistema Internacional?",
				o: ["Joule", "Watt", "Newton", "Pascal"],
				c: 2,
			},
			{
				p: "Qual é o valor do pH neutro?",
				o: ["0", "5", "7", "10"],
				c: 2,
			},
		],
	},
	tecnologia: {
		facil: [
			{
				p: 'O que significa "www" no endereço de um site?',
				o: ["World Wide Web", "World Web Window", "Wide World Web", "Web World Wide"],
				c: 0,
			},
			{
				p: "Qual empresa criou o sistema Android?",
				o: ["Apple", "Microsoft", "Google", "Samsung"],
				c: 2,
			},
			{
				p: "Para que serve o mouse do computador?",
				o: ["Digitar textos", "Apontar e clicar na tela", "Imprimir documentos", "Ligar o computador"],
				c: 1,
			},
			{
				p: "Qual é o nome da assistente virtual da Amazon?",
				o: ["Siri", "Cortana", "Alexa", "Google Assistente"],
				c: 2,
			},
			{
				p: 'O que significa "CPU"?',
				o: [
					"Unidade Central de Processamento",
					"Computador Pessoal Único",
					"Central de Programas Utilizados",
					"Controle de Processos Unidos",
				],
				c: 0,
			},
		],
		medio: [
			{
				p: "Qual linguagem define o estilo visual das páginas da web?",
				o: ["HTML", "Python", "CSS", "JavaScript"],
				c: 2,
			},
			{
				p: 'O que é um "bug" em programação?',
				o: ["Um vírus", "Um erro no código", "Um tipo de computador", "Um programa antivírus"],
				c: 1,
			},
			{
				p: "Qual empresa criou o iPhone?",
				o: ["Samsung", "Google", "Apple", "Motorola"],
				c: 2,
			},
			{
				p: 'O que significa "HTTP"?',
				o: [
					"Protocolo de transferência de hipertexto",
					"Sistema de arquivos da internet",
					"Programa de envio de e-mails",
					"Linguagem de programação web",
				],
				c: 0,
			},
			{
				p: "Qual é a unidade básica de informação digital?",
				o: ["Byte", "Bit", "Pixel", "Hertz"],
				c: 1,
			},
		],
		dificil: [
			{
				p: "Quem é considerado o pai da ciência da computação?",
				o: ["Alan Turing", "Bill Gates", "Steve Jobs", "Charles Babbage"],
				c: 0,
			},
			{
				p: "Em que ano foi lançado o primeiro iPhone?",
				o: ["2005", "2007", "2009", "2010"],
				c: 1,
			},
			{
				p: 'O que é "machine learning"?',
				o: ["Aprendizado de máquina", "Máquina de escrever digital", "Linguagem de programação", "Tipo de robô"],
				c: 0,
			},
			{
				p: "Qual protocolo é usado para enviar e-mails?",
				o: ["HTTP", "FTP", "SMTP", "DNS"],
				c: 2,
			},
			{
				p: "Quantos bits tem um byte?",
				o: ["4", "8", "16", "32"],
				c: 1,
			},
		],
	},
	cultura: {
		facil: [
			{
				p: 'Qual cantora é conhecida como "Rainha do Pop"?',
				o: ["Beyoncé", "Madonna", "Lady Gaga", "Britney Spears"],
				c: 1,
			},
			{
				p: "Em qual filme aparece um navio chamado Titanic?",
				o: ["Avatar", "Titanic", "Piratas do Caribe", "Náufrago"],
				c: 1,
			},
			{
				p: "Quem criou o Mickey Mouse?",
				o: ["Walt Disney", "Stan Lee", "Hayao Miyazaki", "Charles Schulz"],
				c: 0,
			},
			{
				p: "Qual série tem os personagens Ross e Rachel?",
				o: ["How I Met Your Mother", "The Big Bang Theory", "Friends", "Seinfeld"],
				c: 2,
			},
			{
				p: "Quem é o protagonista da saga Harry Potter?",
				o: ["Rony Weasley", "Harry Potter", "Neville Longbottom", "Draco Malfoy"],
				c: 1,
			},
		],
		medio: [
			{
				p: 'Quem interpretou o Coringa em "Batman: O Cavaleiro das Trevas"?',
				o: ["Joaquin Phoenix", "Heath Ledger", "Jack Nicholson", "Jared Leto"],
				c: 1,
			},
			{
				p: 'Qual banda cantou "Bohemian Rhapsody"?',
				o: ["The Beatles", "Queen", "Rolling Stones", "Pink Floyd"],
				c: 1,
			},
			{
				p: "Qual é o nome do planeta natal do Superman?",
				o: ["Krypton", "Marte", "Asgard", "Tatooine"],
				c: 0,
			},
			{
				p: 'Quem escreveu "Dom Casmurro"?',
				o: ["José de Alencar", "Machado de Assis", "Clarice Lispector", "Guimarães Rosa"],
				c: 1,
			},
			{
				p: "Qual filme ganhou o Oscar de melhor filme em 2020?",
				o: ["1917", "Coringa", "Era uma Vez em Hollywood", "Parasita"],
				c: 3,
			},
		],
		dificil: [
			{
				p: "Qual é o nome verdadeiro da cantora Lady Gaga?",
				o: ["Stefani Germanotta", "Robyn Fenty", "Beyoncé Knowles", "Katy Hudson"],
				c: 0,
			},
			{
				p: 'Quem dirigiu o filme "Pulp Fiction"?',
				o: ["Martin Scorsese", "Quentin Tarantino", "Steven Spielberg", "Christopher Nolan"],
				c: 1,
			},
			{
				p: "Qual jogo é o mais vendido da história?",
				o: ["Tetris", "GTA V", "Minecraft", "Wii Sports"],
				c: 2,
			},
			{
				p: 'Em que ano foi lançado o filme "De Volta para o Futuro"?',
				o: ["1982", "1985", "1989", "1990"],
				c: 1,
			},
			{
				p: 'Quem escreveu "O Senhor dos Anéis"?',
				o: ["C. S. Lewis", "J. K. Rowling", "J. R. R. Tolkien", "George R. R. Martin"],
				c: 2,
			},
		],
	},
	portugues: {
		facil: [
			{
				p: 'Qual é o plural de "casa"?',
				o: ["Casas", "Casais", "Casebres", "Casinhas"],
				c: 0,
			},
			{
				p: 'Qual é o antônimo de "quente"?',
				o: ["Morno", "Frio", "Ardente", "Tépido"],
				c: 1,
			},
			{
				p: "Quantas letras tem o alfabeto português?",
				o: ["23", "24", "25", "26"],
				c: 3,
			},
			{
				p: 'Qual é o sinônimo de "feliz"?',
				o: ["Triste", "Alegre", "Bravo", "Cansado"],
				c: 1,
			},
			{
				p: 'Qual é o feminino de "ator"?',
				o: ["Atora", "Atriz", "Atoressa", "Atrez"],
				c: 1,
			},
		],
		medio: [
			{
				p: 'Qual é o plural de "cidadão"?',
				o: ["Cidadões", "Cidadãos", "Cidadans", "Cidades"],
				c: 1,
			},
			{
				p: 'Em "O gato subiu no telhado", qual é o sujeito da frase?',
				o: ["O telhado", "Subiu", "O gato", "No telhado"],
				c: 2,
			},
			{
				p: 'Qual é o aumentativo de "casa"?',
				o: ["Casarão", "Casinha", "Casebre", "Casarinho"],
				c: 0,
			},
			{
				p: 'A que classe gramatical pertence a palavra "rapidamente"?',
				o: ["Adjetivo", "Substantivo", "Verbo", "Advérbio"],
				c: 3,
			},
			{
				p: 'Qual é o pretérito perfeito de "falar" na primeira pessoa do singular?',
				o: ["Falo", "Falei", "Falava", "Falarei"],
				c: 1,
			},
		],
		dificil: [
			{
				p: 'Qual é o plural de "pão"?',
				o: ["Pãos", "Pães", "Pões", "Panes"],
				c: 1,
			},
			{
				p: 'Qual figura de linguagem há em "Ele tem um coração de pedra"?',
				o: ["Ironia", "Metáfora", "Hipérbole", "Eufemismo"],
				c: 1,
			},
			{
				p: 'Na frase "Vou à praia", a crase está correta?',
				o: [
					"Sim, está correta",
					'Não, deveria ser "a praia"',
					'Não, deveria ser "á praia"',
					"Não, o verbo não pede preposição",
				],
				c: 0,
			},
			{
				p: 'Qual é o coletivo de "abelhas"?',
				o: ["Cardume", "Enxame", "Manada", "Bando"],
				c: 1,
			},
			{
				p: 'Qual é o superlativo absoluto sintético de "bom"?',
				o: ["Boníssimo", "Muito bom", "Ótimo", "Melhor"],
				c: 2,
			},
		],
	},
};

export function arenaCategory(id: string): ArenaCategory | null {
	return ARENA_CATEGORIES.find((category) => category.id === id) ?? null;
}

export function arenaDifficulty(id: string): ArenaDifficulty | null {
	return ARENA_DIFFICULTIES.find((difficulty) => difficulty.id === id) ?? null;
}

export function shuffleArena<T>(items: readonly T[]): T[] {
	const shuffled = [...items];
	for (let i = shuffled.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		const held = shuffled[i] as T;
		shuffled[i] = shuffled[j] as T;
		shuffled[j] = held;
	}
	return shuffled;
}

/**
 * Sorteia n perguntas da categoria/dificuldade sem repetir, embaralhando as 4 opções de cada uma.
 * `excluir` guarda as chaves já usadas no duelo, para o desempate nunca repetir uma pergunta.
 */
export function drawArenaQuestions(
	categoria: ArenaCategoryId,
	dificuldade: ArenaDifficultyId,
	n: number,
	excluir: ReadonlySet<string> = new Set(),
): ArenaDrawnQuestion[] {
	const disponiveis = ARENA_QUESTIONS[categoria][dificuldade]
		.map((question, index) => ({ question, chave: `${categoria}:${dificuldade}:${String(index)}` }))
		.filter((entry) => !excluir.has(entry.chave));
	return shuffleArena(disponiveis)
		.slice(0, n)
		.map(({ question, chave }) => {
			const ordem = shuffleArena([0, 1, 2, 3]);
			return {
				p: question.p,
				o: ordem.map((index) => question.o[index]!),
				c: ordem.indexOf(question.c),
				chave,
				desempate: false,
			};
		});
}
