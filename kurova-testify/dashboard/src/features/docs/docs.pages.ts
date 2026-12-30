import { headingName, headingTexts, inlineText, sectionsOf, withoutMarkup } from "@/features/docs/markdown.utils";
import { type MarkdownSource } from "@/features/docs/markdownDoc.utils";
import { type TranslationKey } from "@/i18n";

export const DOC_FILES = [
	"docs/features.md",
	"docs/features.pt.md",
	"docs/comparison.md",
	"docs/comparison.pt.md",
	"docs/showcase.md",
	"docs/showcase.pt.md",
	"docs/commands.md",
	"docs/commands.pt.md",
	"docs/faq.md",
	"docs/faq.pt.md",
] as const;

type DocFile = (typeof DOC_FILES)[number];

export const LOADERS: Record<DocFile, () => Promise<string>> = {
	"docs/features.md": async () => (await import("@repo/docs/features.md?raw")).default,
	"docs/features.pt.md": async () => (await import("@repo/docs/features.pt.md?raw")).default,
	"docs/comparison.md": async () => (await import("@repo/docs/comparison.md?raw")).default,
	"docs/comparison.pt.md": async () => (await import("@repo/docs/comparison.pt.md?raw")).default,
	"docs/showcase.md": async () => (await import("@repo/docs/showcase.md?raw")).default,
	"docs/showcase.pt.md": async () => (await import("@repo/docs/showcase.pt.md?raw")).default,
	"docs/commands.md": async () => (await import("@repo/docs/commands.md?raw")).default,
	"docs/commands.pt.md": async () => (await import("@repo/docs/commands.pt.md?raw")).default,
	"docs/faq.md": async () => (await import("@repo/docs/faq.md?raw")).default,
	"docs/faq.pt.md": async () => (await import("@repo/docs/faq.pt.md?raw")).default,
};

export const DOC_GROUPS = ["use"] as const;
type DocGroup = (typeof DOC_GROUPS)[number];

export const GROUP_LABELS: Record<DocGroup, TranslationKey> = {
	use: "docs.groups.use",
};

interface PageBase {
	slug: string;
	group: DocGroup;
	titleKey: TranslationKey;
	summaryKey: TranslationKey;
}

export interface MarkdownPage extends PageBase {
	kind: "markdown";
	sources: readonly {
		file: DocFile;
		sections?: readonly string[];
		/** A link to the whole file lands here, though the page shows only these sections of it. */
		home?: true;
	}[];
}

interface ConfigurationPage extends PageBase {
	kind: "configuration";
}

interface GuidesPage extends PageBase {
	kind: "guides";
}

export type DocPage = MarkdownPage | ConfigurationPage | GuidesPage;

export const DOC_PAGES: readonly DocPage[] = [
	{
		slug: "features",
		group: "use",
		kind: "markdown",
		titleKey: "docs.pages.features",
		summaryKey: "docs.pages.featuresSummary",
		sources: [{ file: "docs/features.md", sections: ["Features"], home: true }],
	},
	{
		slug: "compared-with-mee6-dyno-and-carl-bot",
		group: "use",
		kind: "markdown",
		titleKey: "docs.pages.compared",
		summaryKey: "docs.pages.comparedSummary",
		sources: [{ file: "docs/comparison.md" }],
	},
	{
		slug: "showcase",
		group: "use",
		kind: "markdown",
		titleKey: "docs.pages.showcase",
		summaryKey: "docs.pages.showcaseSummary",
		sources: [{ file: "docs/showcase.md" }],
	},
	{
		slug: "commands",
		group: "use",
		kind: "markdown",
		titleKey: "docs.pages.commands",
		summaryKey: "docs.pages.commandsSummary",
		sources: [{ file: "docs/commands.md" }],
	},
	{
		slug: "slash-and-prefix",
		group: "use",
		kind: "markdown",
		titleKey: "docs.pages.slashAndPrefix",
		summaryKey: "docs.pages.slashAndPrefixSummary",
		sources: [{ file: "docs/features.md", sections: ["Slash and prefix", "Command categories"] }],
	},
	{
		slug: "guides",
		group: "use",
		kind: "guides",
		titleKey: "docs.pages.guides",
		summaryKey: "docs.pages.guidesSummary",
	},
	{
		slug: "faq",
		group: "use",
		kind: "markdown",
		titleKey: "docs.pages.faq",
		summaryKey: "docs.pages.faqSummary",
		sources: [{ file: "docs/faq.md", sections: ["Questions"], home: true }],
	},
	{
		slug: "troubleshooting",
		group: "use",
		kind: "markdown",
		titleKey: "docs.pages.troubleshooting",
		summaryKey: "docs.pages.troubleshootingSummary",
		sources: [{ file: "docs/faq.md", sections: ["Troubleshooting"] }],
	},
];

const PT_FILES: Partial<Record<DocFile, DocFile>> = {
	"docs/features.md": "docs/features.pt.md",
	"docs/comparison.md": "docs/comparison.pt.md",
	"docs/showcase.md": "docs/showcase.pt.md",
	"docs/commands.md": "docs/commands.pt.md",
	"docs/faq.md": "docs/faq.pt.md",
};

const PT_SECTIONS: Record<string, string> = {
	Features: "Recursos",
	"Slash and prefix": "Barra e prefixo",
	"Command categories": "Categorias de comandos",
	Questions: "Perguntas",
	Troubleshooting: "Solução de problemas",
};

export function docPage(slug: string | undefined): DocPage | undefined {
	return DOC_PAGES.find((page) => page.slug === slug);
}

export const PAGES_BY_FILE: Readonly<Record<string, string>> = Object.fromEntries(
	DOC_PAGES.flatMap((page) =>
		page.kind === "markdown"
			? page.sources
					.filter((source) => source.sections === undefined || source.home === true)
					.map((source) => [source.file, page.slug])
			: [],
	),
);

export const PAGES_BY_SECTION: Readonly<Record<string, string>> = Object.fromEntries(
	DOC_PAGES.flatMap((page) =>
		page.kind === "markdown"
			? page.sources.flatMap((source) =>
					(source.sections ?? []).map((name) => [`${source.file}#${headingName(name)}`, page.slug]),
				)
			: [],
	),
);

/** Every heading inside a section a page shows, so a link to one lands on that page rather than in the source browser. */
export async function pagesByHeading(
	load: (file: DocFile) => Promise<string> = (file) => LOADERS[file](),
): Promise<Record<string, string>> {
	const found = await Promise.all(
		DOC_PAGES.flatMap((page) =>
			page.kind === "markdown"
				? page.sources.map(async (source) => {
						if (source.sections === undefined) return [];
						const shown = sectionsOf(await load(source.file), source.sections);
						return shown.flatMap((section) =>
							section === null
								? []
								: headingTexts(withoutMarkup(section)).map(
										(text) => [`${source.file}#${headingName(inlineText(text))}`, page.slug] as const,
									),
						);
					})
				: [],
		),
	);
	return Object.fromEntries(found.flat());
}

export async function sourcesOf(
	page: MarkdownPage,
	language = "en",
	load: (file: DocFile) => Promise<string> = (file) => LOADERS[file](),
): Promise<MarkdownSource[]> {
	return Promise.all(
		page.sources.map(async (source) => {
			const file = language === "pt" ? (PT_FILES[source.file] ?? source.file) : source.file;
			const markdown = await load(file);
			const sections = language === "pt" ? source.sections?.map((name) => PT_SECTIONS[name] ?? name) : source.sections;
			// A file shown alone takes the page's title; beside others, its own title says where it starts.
			if (sections === undefined) return { file, markdown, dropTitle: page.sources.length === 1 };

			const found = sectionsOf(markdown, sections).filter((section): section is string => section !== null);
			return { file, markdown: found.join("\n\n"), dropTitle: sections.length === 1 };
		}),
	);
}
