import { type BrowserTab, type TabGroup } from "./tabTypes";

export type RetainedTabGroup = {
	group: TabGroup;
	members: BrowserTab[];
	beforeId?: string;
};

export const getRetainedTabGroups = (
	rail: BrowserTab[],
	groups: TabGroup[],
	movingIds: string[]
): RetainedTabGroup[] => {
	const moving = new Set( movingIds );
	const members = new Map<string, BrowserTab[]>();
	const byId = new Map( groups.map(( group ) => [ group.id, group ]) );
	const nextStationary = new Map<string, string | undefined>();
	let nextId: string | undefined;

	for ( let index = rail.length - 1; index >= 0; index-- ) {
		const tab = rail[index];
		nextStationary.set( tab.id, nextId );

		if ( !moving.has( tab.id ) ) nextId = tab.id;
	}

	for ( const tab of rail ) {
		if ( !tab.groupId ) continue;

		const group = members.get( tab.groupId ) ?? [];
		group.push( tab );
		members.set( tab.groupId, group );
	}

	return [ ...members ].flatMap(([ id, tabs ]) => {
		const group = byId.get( id );

		if ( !group || !tabs.every(( tab ) => moving.has( tab.id ) ) ) {
			return [];
		}

		return [{
			group,
			members: tabs,
			beforeId: nextStationary.get( tabs[tabs.length - 1].id )
		}];
	});
};

export const getEmptyTabGroups = (
	retained: RetainedTabGroup[],
	preview: BrowserTab[]
) => {
	const populated = new Set( preview.map(( tab ) => tab.groupId ) );

	return retained.filter(({ group }) => !populated.has( group.id ) );
};
