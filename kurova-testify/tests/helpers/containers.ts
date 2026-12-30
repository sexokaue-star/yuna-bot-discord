/** Anything with `components`, so this works on a V2 container and on plain rows alike. */
interface Rendered {
	components?: readonly unknown[];
	embeds?: readonly unknown[];
}

function walk(rendered: Rendered, visit: (node: Record<string, unknown>) => void): void {
	const descend = (node: unknown): void => {
		if (node === null || typeof node !== "object") return;
		const record = node as Record<string, unknown>;

		visit(record);
		for (const value of Object.values(record)) {
			if (Array.isArray(value)) value.forEach(descend);
			else if (typeof value === "object") descend(value);
		}
	};

	for (const component of rendered.components ?? []) {
		const asBuilder = component as { toJSON?: () => unknown };
		descend(typeof asBuilder.toJSON === "function" ? asBuilder.toJSON() : component);
	}
}

/** Every custom ID in a rendered message, whichever component style it uses and however deeply nested. */
export function idsOf(rendered: Rendered): string[] {
	const found: string[] = [];
	walk(rendered, (node) => {
		if (typeof node.custom_id === "string") found.push(node.custom_id);
	});
	return found;
}

export function duplicateIds(rendered: Rendered): string[] {
	const seen = new Set<string>();
	const repeated = new Set<string>();

	for (const id of idsOf(rendered)) {
		if (seen.has(id)) repeated.add(id);
		seen.add(id);
	}

	return [...repeated];
}

/** Every button in the container, in the order it appears. */
export function buttonsOf(rendered: Rendered): Record<string, unknown>[] {
	const found: Record<string, unknown>[] = [];
	walk(rendered, (node) => {
		if (node.type === 2) found.push(node);
	});
	return found;
}

/** Every component Discord counts towards its limit of 40: anything with a numeric `type`, the container included. */
export function componentCountOf(rendered: Rendered): number {
	let count = 0;
	walk(rendered, (node) => {
		if (typeof node.type === "number") count += 1;
	});
	return count;
}

/** All the rendered markdown, joined, so copy can be asserted on; embed text counts too. */
export function textOf(rendered: Rendered): string {
	const found: string[] = [];
	walk(rendered, (node) => {
		if (typeof node.content === "string") found.push(node.content);
	});
	for (const embed of rendered.embeds ?? []) {
		const data = (embed as { data?: Record<string, unknown> }).data ?? (embed as Record<string, unknown>);
		for (const key of ["title", "description"]) {
			if (typeof data[key] === "string") found.push(data[key]);
		}
		const fields = Array.isArray(data.fields) ? data.fields : [];
		for (const field of fields as { name?: unknown; value?: unknown }[]) {
			if (typeof field.name === "string") found.push(field.name);
			if (typeof field.value === "string") found.push(field.value);
		}
		const footer = data.footer as { text?: unknown } | undefined;
		if (typeof footer?.text === "string") found.push(footer.text);
	}
	return found.join("\n");
}
