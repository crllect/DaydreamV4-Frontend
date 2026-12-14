import type { InternalPageId } from "@browser/shared/protocols/types";
import type { BrowserTab } from "./tabTypes";

export const getTabPresentation = ( tab: BrowserTab ): {
	title: string;
	page?: InternalPageId;
	icon: "internal" | "external";
	url: string;
} => {
	const entry = tab.navigation.entries[tab.navigation.index];
	return {
		title: tab.title,
		...( entry.target.kind === "internal" ? { page: entry.target.page } : {}),
		icon: entry.target.kind,
		url: entry.target.url
	};
};
