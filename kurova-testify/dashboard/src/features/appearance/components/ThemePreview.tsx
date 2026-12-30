import { type LucideIcon } from "lucide-react";
import { type Theme } from "@/hooks/useTheme";
import { cn } from "@/lib/cn";

function Mock({ scheme }: { scheme: "light" | "dark" }): React.JSX.Element {
	return (
		<div data-scheme={scheme} className="bg-background forced-color-adjust-none flex h-full w-full gap-1 p-1.5">
			<div className="bg-card border-border flex w-1/4 flex-col gap-1 rounded-chip border p-1">
				<span className="bg-primary h-1 w-full rounded-full" />
				<span className="bg-muted h-1 w-3/4 rounded-full" />
				<span className="bg-muted h-1 w-2/3 rounded-full" />
			</div>
			<div className="flex flex-1 flex-col gap-1">
				<span className="bg-foreground/80 h-1.5 w-1/2 rounded-full" />
				<div className="bg-card border-border flex-1 rounded-chip border p-1">
					<span className="bg-accent block h-1 w-1/3 rounded-full" />
				</div>
			</div>
		</div>
	);
}

/** One theme as a clickable card: the sample, its name and what choosing it does. */
export function ThemePreview({
	theme,
	icon: Icon,
	label,
	hint,
	selected,
	onSelect,
}: {
	theme: Theme;
	icon: LucideIcon;
	label: string;
	hint: string;
	selected: boolean;
	onSelect: (theme: Theme) => void;
}): React.JSX.Element {
	return (
		<button
			type="button"
			aria-pressed={selected}
			aria-label={`${label}: ${hint}`}
			onClick={() => onSelect(theme)}
			className={cn(
				"rounded-card flex flex-col gap-2 border p-2 text-left transition duration-150",
				"hover:-translate-y-0.5 hover:shadow-md",
				"focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2",
				selected ? "border-primary ring-primary/30 bg-primary/5 ring-2" : "border-border hover:border-foreground/40",
			)}
		>
			<span className="rounded-card block h-20 w-full overflow-hidden border border-border">
				{theme === "system" ? (
					<span className="relative block h-full">
						<Mock scheme="light" />
						<span className="absolute inset-0 block [clip-path:polygon(100%_0,100%_100%,35%_100%)]">
							<Mock scheme="dark" />
						</span>
					</span>
				) : (
					<Mock scheme={theme} />
				)}
			</span>
			<span className="flex items-center gap-2 text-sm font-medium">
				<Icon size={14} aria-hidden="true" />
				{label}
			</span>
			<span className="text-muted-foreground text-xs">{hint}</span>
		</button>
	);
}
