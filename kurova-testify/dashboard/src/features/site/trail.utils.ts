import { type TFunction } from "i18next";
import { docPage } from "@/features/docs/docs.pages";

export function trailLabel(pathname: string, t: TFunction): string {
	const page = docPage(/^\/docs\/([^/]+)/.exec(pathname)?.[1]);
	return page === undefined ? t("docs.title") : t(page.titleKey);
}
