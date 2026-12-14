import type { LogicalTarget } from "@browser/shared/protocols/types";
export type {
	LogicalTarget
} from "@browser/shared/protocols/types";

export type HistoryEntry = { id: string; target: LogicalTarget; title: string };
export type SavedNavigation = { entries: HistoryEntry[]; index: number };
export type ContextBinding = { tabId: string; contextId: string };
export type DocumentBinding = ContextBinding & { documentId: string };
export type NavigationCommand = DocumentBinding & {
	navigationId: string;
	entryId: string;
	target: LogicalTarget;
	mode: "push" | "replace" | "traverse" | "reload" | "restore";
	index: number;
	/** Exact-generation trusted guest-link initiator; absent means browser-owned. */
	initiatorURL?: string;
};
export type NavigationResult = { status: "accepted"; navigationId: string } | {
	status: "denied" | "unavailable";
	code: string;
	message: string;
};
export type RuntimeEvent =
	& DocumentBinding
	& { navigationId: string; entryId: string }
	& (
		| { type: "accepted" }
		| {
			type: "commit" | "same-document";
			target: LogicalTarget;
			title: string;
		}
		| { type: "metadata"; title: string }
		| { type: "complete" }
		| { type: "failure"; code: string; message: string }
	);
export type NavigationSnapshot = {
	committed: HistoryEntry;
	pending?: NavigationCommand;
	loading: boolean;
	retainingDocument: boolean;
	error?: { code: string; message: string; target?: LogicalTarget };
	canGoBack: boolean;
	canGoForward: boolean;
	canReload: boolean;
};
