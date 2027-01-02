import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { cn } from "@/lib/cn";

/** Rises into place the first time it scrolls into view; still under reduced motion. */
export function Reveal({
	children,
	className,
	delayMs = 0,
	as: Tag = "div",
}: {
	children: ReactNode;
	className?: string;
	delayMs?: number;
	as?: "div" | "li" | "section";
}): React.JSX.Element {
	const ref = useRef<HTMLElement | null>(null);
	const [shown, setShown] = useState(false);

	useEffect(() => {
		const node = ref.current;
		if (node === null || prefersReducedMotion() || typeof IntersectionObserver === "undefined") {
			setShown(true);
			return;
		}
		const observer = new IntersectionObserver(
			(entries) => {
				if (entries.some((entry) => entry.isIntersecting)) {
					setShown(true);
					observer.disconnect();
				}
			},
			{ rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
		);
		observer.observe(node);
		return () => {
			observer.disconnect();
		};
	}, []);

	return (
		<Tag
			ref={ref as never}
			data-shown={shown}
			className={cn("reveal", className)}
			style={{ "--reveal-delay": `${String(delayMs)}ms` } as CSSProperties}
		>
			{children}
		</Tag>
	);
}
