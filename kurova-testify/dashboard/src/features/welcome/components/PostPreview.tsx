import { type ReactNode } from "react";
import { DiscordPreview } from "@/components/primitives";
import { useBotLook } from "@/features/auth/useBot";
import { markSpans, type MarkSpan } from "@/features/welcome/welcome.utils";
import { BUILT_IN_BOT_NAME } from "@/lib/brand";
import { cn } from "@/lib/cn";

export function PostPreview({
	text,
	style = "text",
	empty,
	children,
}: {
	text: string;
	style?: string;
	empty?: string;
	children?: ReactNode;
}): React.JSX.Element {
	const bot = useBotLook();
	const blank = text.trim() === "";

	return (
		<DiscordPreview name={bot.name ?? BUILT_IN_BOT_NAME} avatarUrl={bot.avatarUrl}>
			<div
				className={cn(
					"mt-1 text-sm break-words",
					style === "embed" && "border-primary bg-card rounded-r-field border-l-4 p-3",
					style === "container" && "rounded-field border border-black bg-black p-3 text-white shadow-sm",
				)}
			>
				{blank && empty !== undefined ? (
					<p className="text-muted-foreground">{empty}</p>
				) : (
					<p className="whitespace-pre-wrap">
						<MarkedText text={text} />
					</p>
				)}
				{children}
			</div>
		</DiscordPreview>
	);
}

export function MarkedText({ text }: { text: string }): React.JSX.Element {
	return (
		<>
			{markSpans(text).map((span, index) => (
				<Marked key={index} span={span} />
			))}
		</>
	);
}

/** A custom emoji as Discord draws it, so the bot's own kv_* set shows in previews instead of its raw code. */
function withEmojis(text: string): ReactNode[] {
	return text.split(/(<a?:[A-Za-z0-9_]+:\d+>)/g).map((part, index) => {
		const emoji = /^<(a)?:([A-Za-z0-9_]+):(\d+)>$/.exec(part);
		if (emoji === null) return part;
		return (
			<img
				key={index}
				src={`https://cdn.discordapp.com/emojis/${emoji[3]}.${emoji[1] === "a" ? "gif" : "webp"}?size=44`}
				alt={`:${emoji[2]}:`}
				title={`:${emoji[2]}:`}
				className="inline-block h-[1.375em] w-[1.375em] align-[-0.35em]"
				loading="lazy"
			/>
		);
	});
}

function Marked({ span }: { span: MarkSpan }): React.JSX.Element {
	if (span.marks.includes("code"))
		return <code className="bg-muted rounded-chip px-1 py-0.5 font-mono">{span.text}</code>;

	return (
		<span
			className={cn(
				span.marks.includes("bold") && "font-bold",
				span.marks.includes("italic") && "italic",
				span.marks.includes("underline") && "underline",
				span.marks.includes("strike") && "line-through",
			)}
		>
			{withEmojis(span.text)}
		</span>
	);
}
