import { createInitialNavigation } from "@browser/navigation/history";
import type { SavedNavigation } from "@browser/navigation/types";
import { pageMetadata } from "@browser/shared/protocols/builtins";

export type BrowserTab = {
	id: string;
	title: string;
	navigation: SavedNavigation;
	pinned?: boolean;
	bookmarked?: boolean;
	groupId?: string;
};

export const GROUP_COLORS = [
	"gray",
	"blue",
	"green",
	"orange",
	"purple"
] as const;

export type GroupColor = (typeof GROUP_COLORS)[number];

export type TabGroup = {
	id: string;
	name: string;
	color: GroupColor;
	collapsed: boolean;
};

export type SplitView = {
	left: string;
	right: string;
	ratio: number;
};

export type SplitPair = Pick<SplitView, "left" | "right">;

export const createTab = ( groupId?: string ): BrowserTab => ({
	id: crypto.randomUUID(),
	title: pageMetadata( "newtab" ).title,
	navigation: createInitialNavigation({
		kind: "internal",
		page: "newtab",
		url: "ddx://newtab/"
	}, pageMetadata( "newtab" ).title ),
	...( groupId === undefined ? {} : { groupId })
});
