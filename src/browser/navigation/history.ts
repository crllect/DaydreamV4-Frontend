import type { LogicalTarget } from "@browser/shared/protocols/types";
import type { HistoryEntry, NavigationCommand, SavedNavigation } from "./types";

export const createInitialNavigation = (
	target: LogicalTarget,
	title: string
): SavedNavigation => ({
	entries: [{ id: crypto.randomUUID(), target: { ...target }, title }],
	index: 0
});

export const cloneNavigation = (
	value: SavedNavigation
): SavedNavigation => ({
	entries: value.entries.map(( entry ) => ({
		...entry,
		id: crypto.randomUUID(),
		target: { ...entry.target }
	})),
	index: value.index
});

export const commitNavigation = (
	value: SavedNavigation,
	command: NavigationCommand,
	entry: HistoryEntry
): SavedNavigation => {
	const entries = value.entries.map(( item ) => ({
		...item,
		target: { ...item.target }
	}));
	if ( command.mode === "push" ) {
		return {
			entries: [ ...entries.slice( 0, value.index + 1 ), entry ],
			index: value.index + 1
		};
	}
	entries[command.index] = entry;
	return { entries, index: command.index };
};
