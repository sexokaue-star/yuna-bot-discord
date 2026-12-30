import { Check } from "lucide-react";
import { type PresetAccent } from "@/hooks/useAccent";
import { cn } from "@/lib/cn";

export function AccentSwatch({
	accent,
	label,
	selected,
	onSelect,
}: {
	accent: PresetAccent;
	label: string;
	selected: boolean;
	onSelect: (next: PresetAccent) => void;
}): React.JSX.Element {
	return (
		<button
			type="button"
			data-accent={accent}
			aria-pressed={selected}
			onClick={() => {
				onSelect(accent);
			}}
			className={cn(
				"rounded-card group flex w-full cursor-pointer items-center gap-3 border px-3 py-2 text-sm transition duration-200 hover:border-primary/70 hover:shadow-lg motion-safe:hover:-translate-y-0.5 motion-safe:active:scale-[0.98]",
				"focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2",
				selected ? "border-primary bg-primary/10 shadow-md" : "border-border hover:bg-muted",
			)}
		>
			<span className="bg-primary forced-color-adjust-none flex size-6 shrink-0 items-center justify-center rounded-full transition duration-200 motion-safe:group-hover:scale-110 motion-safe:group-active:scale-95">
				{selected ? <Check size={14} className="text-primary-foreground" aria-hidden="true" /> : null}
			</span>
			<span className={selected ? "text-foreground" : "text-muted-foreground group-hover:text-foreground"}>
				{label}
			</span>
		</button>
	);
}
