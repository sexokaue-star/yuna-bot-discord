import { cn } from "@/lib/cn";

/** The original Kurova logo, transparent, in every header. */
export function BotMark({
	size = 22,
	className,
}: {
	src?: string | null | undefined;
	name?: string | null;
	size?: number;
	className?: string;
}): React.JSX.Element {
	return (
		<img
			src="/favicon.png"
			alt=""
			width={size}
			height={size}
			className={cn("max-w-none shrink-0 bg-transparent object-contain", className)}
			style={{ width: size, height: size }}
		/>
	);
}
