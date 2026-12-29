import { MessageFlags } from "discord.js";
import { embed } from "@lib/discord/embeds.util";
import { reply, replyAsBuilt } from "@lib/discord/reply.util";
import { createMockInteraction } from "@tests/helpers/mocks";

describe("reply", () => {
	/** A second `reply()` edits instead, which avoids `InteractionAlreadyReplied`. */
	it("edits instead when something already replied", async () => {
		const interaction = createMockInteraction({ overrides: { replied: true } });
		await reply(interaction, { content: "second" });

		expect(interaction.editReply).toHaveBeenCalledWith(expect.objectContaining({ flags: MessageFlags.IsComponentsV2 }));
		expect(JSON.stringify(interaction.sent)).toContain("second");
		expect(interaction.reply).not.toHaveBeenCalled();
	});

	/** The door every command answer leaves by is where embeds become containers. */
	it("sends an embed as a black Components V2 container, never as an embed", async () => {
		const interaction = createMockInteraction();
		await reply(interaction, {
			embeds: [embed({ title: "Hi", description: "there" })],
			flags: MessageFlags.Ephemeral,
		});

		const sent = interaction.sent[0] as unknown as Record<string, unknown>;
		expect(sent.embeds).toBeUndefined();
		expect(sent.flags).toBe(MessageFlags.Ephemeral | MessageFlags.IsComponentsV2);
		expect(JSON.stringify(sent)).toContain("## Hi");
	});

	it("replyAsBuilt leaves a black embed as an embed", async () => {
		const interaction = createMockInteraction();
		await replyAsBuilt(interaction, { embeds: [embed({ colour: "#000000", description: "there" })] });

		const sent = interaction.sent[0] as unknown as { embeds?: { toJSON(): { color?: number } }[]; flags?: number };
		expect(sent.embeds?.[0]?.toJSON().color).toBe(0);
		expect(sent.flags).toBeUndefined();
	});
});
