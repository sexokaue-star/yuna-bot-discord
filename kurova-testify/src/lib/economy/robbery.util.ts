import { randomInt } from "node:crypto";
import { ECONOMY } from "@config/constants";

/** How a robbery goes, as pure rules: which scene plays, what it says and how much money moves. */

type Roll = (max: number) => number;

type RobberyScene = "pickpocket" | "clean" | "jackpot" | "scraps" | "caught" | "fought" | "dog" | "slipped" | "dropped";

export interface SceneRule {
	scene: RobberyScene;
	success: boolean;
	/** Out of 100; the successes add up to `ECONOMY.robSuccessChance`. */
	weight: number;
	/** A success takes this share of the target's wallet, from the first figure to the second. */
	take?: readonly [number, number];
	/** A failure costs this share of the robber's own wallet. */
	fine?: number;
	/** Whether a fine goes to the person they tried to rob, rather than vanishing. */
	toTarget?: boolean;
	/** `{target}` and `{amount}` are filled in. */
	lines: readonly string[];
}

export const ROBBERY_SCENES: readonly SceneRule[] = [
	{
		scene: "pickpocket",
		success: true,
		weight: 18,
		take: [0.05, 0.15],
		lines: [
			"Você esbarrou em {target} no meio da multidão e saiu **{amount}** mais rico.",
			"Mão rápida no bolso de {target}, e **{amount}** é seu.",
			"{target} não sentiu nada. Você levou **{amount}**.",
		],
	},
	{
		scene: "clean",
		success: true,
		weight: 16,
		take: [0.15, 0.3],
		lines: [
			"Serviço limpo. Você saiu de fininho de perto de {target} com **{amount}**.",
			"Você esperou {target} olhar para o outro lado e pegou **{amount}**.",
			"Entrou e saiu antes de {target} perceber. **{amount}** roubados.",
		],
	},
	{
		scene: "jackpot",
		success: true,
		weight: 4,
		take: [0.3, 0.45],
		lines: [
			"Jackpot! {target} estava com a carteira cheia, e **{amount}** dela agora é seu.",
			"{target} deixou a carteira escancarada. Você limpou **{amount}**.",
		],
	},
	{
		scene: "scraps",
		success: true,
		weight: 2,
		take: [0.01, 0.05],
		lines: [
			"Você escapou, mas só com **{amount}** do trocado de {target}.",
			"{target} te viu no último segundo. Você escapou só com **{amount}**.",
		],
	},
	{
		scene: "caught",
		success: false,
		weight: 20,
		fine: ECONOMY.robFinePercent,
		lines: [
			"A polícia te pegou mexendo nos bolsos de {target}. Você levou uma multa de **{amount}**.",
			"{target} chamou ajuda e um guarda te pegou. Isso te custou **{amount}** em multas.",
			"Pego na câmera roubando {target}. A multa é de **{amount}**.",
		],
	},
	{
		scene: "fought",
		success: false,
		weight: 12,
		fine: 0.1,
		toTarget: true,
		lines: [
			"{target} revidou e levou **{amount}** de você.",
			"Você escolheu o alvo errado. {target} virou o jogo e te roubou **{amount}**.",
		],
	},
	{
		scene: "dog",
		success: false,
		weight: 8,
		fine: 0.08,
		lines: [
			"O cachorro de guarda de {target} te perseguiu pela rua. Se remendar custou **{amount}**.",
			"Um cachorro que você não viu te mordeu enquanto você ia para cima de {target}. O médico cobrou **{amount}**.",
		],
	},
	{
		scene: "slipped",
		success: false,
		weight: 12,
		lines: [
			"Você tropeçou nos próprios pés e {target} foi embora. Não ganhou nada, mas também não perdeu nada.",
			"{target} atravessou a rua antes de você chegar perto. De mãos vazias dessa vez.",
			"Você perdeu a coragem no último momento e deixou {target} em paz.",
		],
	},
	{
		scene: "dropped",
		success: false,
		weight: 8,
		lines: [
			"Você pegou a carteira de {target}, mas derrubou na fuga. Nada ganho.",
			"A carteira de {target} estava vazia, só com recibos. Você devolveu.",
		],
	},
];

interface RobberyPlan {
	rule: SceneRule;
	/** What was taken on a success, or lost on a failure; zero when nothing moved. */
	amount: number;
	/** The scene's line, with `{target}` and `{amount}` left for the caller to fill in. */
	line: string;
}

function pickScene(roll: Roll = randomInt): SceneRule {
	const total = ROBBERY_SCENES.reduce((sum, rule) => sum + rule.weight, 0);
	let point = roll(total);

	for (const rule of ROBBERY_SCENES) {
		if (point < rule.weight) return rule;
		point -= rule.weight;
	}
	return ROBBERY_SCENES[0]!;
}

/** Decides the robbery; the caller moves the money and fills in `{target}` and `{amount}`. */
export function planRobbery(wallets: { robber: number; target: number }, roll: Roll = randomInt): RobberyPlan {
	const rule = pickScene(roll);
	const line = rule.lines[roll(rule.lines.length)]!;

	if (rule.take !== undefined) {
		const [low, high] = rule.take;
		const least = Math.max(1, Math.floor(wallets.target * low));
		const most = Math.max(least, Math.floor(wallets.target * high));
		return { rule, amount: least + roll(most - least + 1), line };
	}

	return { rule, amount: Math.floor(wallets.robber * (rule.fine ?? 0)), line };
}
