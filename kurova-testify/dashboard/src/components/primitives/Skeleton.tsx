import { cn } from "@/lib/cn";

export function Skeleton({ className, label }: { className?: string; label?: string }): React.JSX.Element {
	if (label === undefined)
		return <div className={cn("bg-muted skeleton-sheen rounded-card", className)} aria-hidden="true" />;
	return (
		<div
			className={cn(
				"bg-muted skeleton-sheen rounded-card text-muted-foreground inline-flex items-center justify-center px-4 text-sm",
				className,
			)}
			aria-busy="true"
		>
			{label}
		</div>
	);
}
