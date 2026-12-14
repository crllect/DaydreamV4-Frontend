import { builtInPages, isInternalPage } from "@browser/shared/protocols/builtins";
import type { InternalPageId } from "@browser/shared/protocols/types";
import Bookmark from "lucide-solid/icons/bookmark";
import Download from "lucide-solid/icons/download";
import Earth from "lucide-solid/icons/earth";
import FolderOpen from "lucide-solid/icons/folder-open";
import History from "lucide-solid/icons/rotate-ccw-clock";
import Settings from "lucide-solid/icons/settings";

const icons = {
	newtab: Earth,
	directory: FolderOpen,
	settings: Settings,
	history: History,
	downloads: Download,
	bookmarks: Bookmark
};
export const internalPages = builtInPages.map(( page ) => ({
	...page,
	icon: icons[page.id]
}));

export type {
	InternalPageId
} from "@browser/shared/protocols/types";
export {
	isInternalPage
};

export const pageDetails = ( page: InternalPageId ) =>
	internalPages.find(( item ) => item.id === page )!;

export const pagePath = ( page: InternalPageId, query = "" ) =>
	`${import.meta.env.BASE_URL}pages/${page}.html${
		query ? `?q=${encodeURIComponent( query )}` : ""
	}`;

export const pageFromPath = ( value: string ) =>
	internalPages.find(( page ) => value === pagePath( page.id ) )?.id;
