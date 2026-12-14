import { type CustomizationPreferences, defaultCustomization, normalizeCustomization } from "@browser/appearance/customizationPreferences";
import { type ThemePreferences, defaultTheme, normalizeTheme } from "@browser/appearance/themes";
import { type ToolbarPreferences, defaultToolbar, normalizeToolbar } from "@browser/appearance/toolbarPreferences";
import { type NewTabPreferences, normalizeNewTab } from "@browser/internalPages/newTabPreferences";
import { createInitialNavigation } from "@browser/navigation/history";
import { type BrowserPreferences, normalizeBrowserPreferences } from "@browser/settings/browserPreferences";
import { isInternalPage, pageMetadata } from "@browser/shared/protocols/builtins";
import { createProtocolIndex, hasInvalidURLCharacters } from "@browser/shared/protocols/protocolIndex";
import { alignSplitTabs, organizeTabs } from "@browser/tabs/model/tabGroups";
import { canSplitTabs } from "@browser/tabs/model/tabSplit";
import { type BrowserTab, type SplitView, type TabGroup, GROUP_COLORS, createTab } from "@browser/tabs/model/tabTypes";
import { SIDEBAR_WIDTHS, normalizeSidebarWidth } from "@browser/tabs/sidebarSizing";

export type BrowserSession = {
	tabs: BrowserTab[];
	groups: TabGroup[];
	activeId: string;
	vertical: boolean;
	compactSidebar: boolean;
	sidebarWidth: number;
	toolbar: ToolbarPreferences;
	theme: ThemePreferences;
	customization: CustomizationPreferences;
	newTab: NewTabPreferences;
	preferences: BrowserPreferences;
	splits: SplitView[];
};

export type SessionRecord = {
	version: 1;
	migration: "none" | "v4-local-v1";
	session: BrowserSession;
};

export const createDefaultSession = (): BrowserSession => {
	const tab = createTab();
	return {
		tabs: [ tab ],
		groups: [],
		splits: [],
		activeId: tab.id,
		vertical: false,
		compactSidebar: false,
		sidebarWidth: SIDEBAR_WIDTHS.default,
		toolbar: defaultToolbar(),
		theme: defaultTheme(),
		customization: defaultCustomization(),
		newTab: normalizeNewTab( undefined ),
		preferences: normalizeBrowserPreferences( undefined )
	};
};

const invalid = (): never => {
	throw new Error( "Invalid browser session" );
};
const record = ( value: unknown ): Record<string, any> => {
	if (
		!value || typeof value !== "object" || Array
			.isArray( value ) || Object
				.getPrototypeOf( value ) !== Object.prototype
	) invalid();
	return value as Record<string, any>;
};
const keys = ( value: Record<string, any>, allowed: string[] ) => {
	if ( Object.keys( value ).some(( key ) => !allowed.includes( key ) ) ) {
		invalid();
	}
};
const id = ( value: unknown ): value is string => typeof value === "string" && value.length > 0;
const sameJSON = ( left: any, right: any ): boolean => {
	if ( left === right ) return true;
	if ( Array.isArray( left ) !== Array.isArray( right ) ) return false;
	if (
		!left || !right || typeof left !== "object" || typeof right !== "object"
	) return false;
	const a = Object.keys( left ), b = Object.keys( right );
	return a.length === b.length
		&& a.every(( key ) => Object.hasOwn( right, key ) && sameJSON( left[key], right[key]) );
};

// A detached, JSON-safe payload. Undefined object options are omitted, never
// passed to the repository's intentionally stricter lossless-JSON boundary.
const jsonSnapshot = ( value: unknown ): unknown => {
	const seen = new Set<object>();
	const visit = ( item: unknown ): unknown => {
		if (
			item === null
			|| typeof item === "string"
			|| typeof item === "boolean"
		) return item;
		if ( typeof item === "number" && Number.isFinite( item ) ) return item;
		if ( !item || typeof item !== "object" || seen.has( item ) ) {
			return invalid();
		}
		seen.add( item );
		let result: unknown;
		if ( Array.isArray( item ) ) {
			if ( Object.keys( item ).length !== item.length ) invalid();
			result = item.map( visit );
		} else {
			record( item );
			if (
				Reflect.ownKeys( item ).length !== Object.keys( item ).length
			) invalid();
			result = Object.fromEntries(
				Object
					.entries( Object.getOwnPropertyDescriptors( item ) )
					.flatMap(([ key, descriptor ]) => {
						if ( !( "value" in descriptor ) ) return invalid();
						return descriptor.value === undefined
							? []
							: [[ key, visit( descriptor.value ) ]];
					})
			);
		}
		seen.delete( item );
		return result;
	};
	const snapshot = visit( value );
	if (
		new TextEncoder().encode( JSON.stringify( snapshot ) ).byteLength
			> 16 * 1024 * 1024
	) invalid();
	return snapshot;
};

// Deliberately no shell aliases: persisted targets must already be canonical.
const canonicalIndex = createProtocolIndex({
	baseURL: "/",
	shellOrigin: "https://session.invalid"
});

export const validateSession = ( value: unknown ): BrowserSession => {
	const saved = record( jsonSnapshot( value ) );
	keys( saved, [
		"tabs",
		"groups",
		"activeId",
		"vertical",
		"compactSidebar",
		"sidebarWidth",
		"toolbar",
		"theme",
		"customization",
		"newTab",
		"preferences",
		"splits"
	]);
	if (
		!Array.isArray( saved.tabs ) || !saved.tabs.length || !Array
			.isArray( saved.groups ) || !Array
			.isArray( saved.splits )
	) invalid();
	const tabIds = new Set<string>(),
		entryIds = new Set<string>(),
		groupIds = new Set<string>();
	for ( const raw of saved.groups ) {
		const group = record( raw );
		keys( group, [ "id", "name", "color", "collapsed" ]);
		if (
			!id( group.id ) || groupIds.has( group.id ) || typeof group
					.name !== "string" || !GROUP_COLORS
				.includes( group.color ) || typeof group
					.collapsed !== "boolean"
		) invalid();
		groupIds.add( group.id );
	}
	for ( const raw of saved.tabs ) {
		const tab = record( raw );
		keys( tab, [
			"id",
			"title",
			"navigation",
			"pinned",
			"bookmarked",
			"groupId"
		]);
		if (
			!id( tab.id ) || tabIds.has( tab.id ) || typeof tab
					.title !== "string"
		) invalid();
		tabIds.add( tab.id );
		for ( const option of [ "pinned", "bookmarked" ] ) {
			if (
				tab[option] !== undefined && typeof tab[option] !== "boolean"
			) invalid();
		}
		if (
			tab.groupId !== undefined
			&& ( !groupIds.has( tab.groupId ) || tab.pinned )
		) invalid();
		const navigation = record( tab.navigation );
		keys( navigation, [ "entries", "index" ]);
		if (
			!Array.isArray( navigation.entries )
			|| !navigation.entries.length
			|| !Number.isInteger( navigation.index )
			|| navigation.index < 0
			|| navigation.index >= navigation.entries.length
		) invalid();
		for ( const rawEntry of navigation.entries ) {
			const entry = record( rawEntry );
			keys( entry, [ "id", "target", "title" ]);
			if (
				!id( entry.id ) || entryIds.has( entry.id ) || typeof entry
						.title !== "string"
			) invalid();
			entryIds.add( entry.id );
			const target = record( entry.target );
			keys(
				target,
				target.kind === "internal" ? [ "kind", "page", "url" ] : [ "kind", "url" ]
			);
			if ( typeof target.url !== "string" ) invalid();
			if ( target.kind === "external" ) {
				let url: URL;
				try {
					url = new URL( target.url );
				} catch {
					return invalid();
				}
				if (
					!/^https?:$/.test( url.protocol ) || !url.hostname || url
						.username || url
						.password || hasInvalidURLCharacters(
							target.url
						) || url.href !== target.url
				) invalid();
			} else {
				const resolved = canonicalIndex.resolveURL( target.url );
				if (
					resolved.status !== "resolved"
					|| !sameJSON( resolved.target, target )
				) invalid();
			}
		}
	}
	if (
		!tabIds.has( saved.activeId )
		|| typeof saved.vertical !== "boolean"
		|| typeof saved.compactSidebar !== "boolean"
	) invalid();
	if (
		typeof saved.sidebarWidth !== "number"
		|| saved.sidebarWidth !== normalizeSidebarWidth(
				saved.sidebarWidth
			)
	) invalid();
	for (
		const [ key, normalize ] of Object.entries({
			toolbar: normalizeToolbar,
			theme: normalizeTheme,
			customization: normalizeCustomization,
			newTab: normalizeNewTab,
			preferences: normalizeBrowserPreferences
		})
	) {
		if (
			!sameJSON( saved[key], jsonSnapshot( normalize( saved[key]) ) )
		) invalid();
	}
	const paired = new Set<string>();
	for ( const raw of saved.splits ) {
		const split = record( raw );
		keys( split, [ "left", "right", "ratio" ]);
		if (
			!canSplitTabs( saved.tabs, split.left, split.right )
			|| paired.has( split.left )
			|| paired.has( split.right )
			|| typeof split.ratio !== "number"
			|| split.ratio < 0.2
			|| split.ratio > 0.8
		) invalid();
		const left = saved.tabs.find(( tab: BrowserTab ) => tab.id === split.left )!;
		const right = saved.tabs.find(( tab: BrowserTab ) => tab.id === split.right )!;
		if (
			Boolean( left.pinned ) !== Boolean( right.pinned )
			|| left.groupId !== right.groupId
		) invalid();
		paired.add( split.left );
		paired.add( split.right );
	}
	return saved as BrowserSession;
};

// The old V4 parser's repair/default policy is confined to this explicit entry.
// New or partially migrated records must not silently lose navigation history.
export const normalizeLegacySession = (
	saved: any
): BrowserSession | undefined => {
	const rawTabs: any[] = Array.isArray( saved?.tabs ) ? saved.tabs : [];
	if (
		!rawTabs.length || !rawTabs.every(( tab ) =>
			tab
			&& typeof tab.id === "string"
			&& typeof tab.title === "string"
			&& !Object.hasOwn( tab, "navigation" )
		)
	) return undefined;
	const tabIds = new Set( rawTabs.map(( tab ) => tab.id ) );
	if ( tabIds.size !== rawTabs.length ) return undefined;
	const seenGroups = new Set<string>();
	const rawGroups: any[] = Array.isArray( saved.groups ) ? saved.groups : [];
	const groups: TabGroup[] = rawGroups.flatMap(( group ) => {
		if (
			!group || typeof group.id !== "string" || typeof group
					.name !== "string" || !GROUP_COLORS
				.includes( group.color ) || seenGroups
				.has( group.id )
		) return [];
		seenGroups.add( group.id );
		return [{
			id: group.id,
			name: group.name,
			color: group.color,
			collapsed: group.collapsed === true
		}];
	});
	const organized = organizeTabs(
		rawTabs.map(( tab ) => {
			const page = isInternalPage( tab.page ) ? tab.page : "newtab";
			const url = new URL( `ddx://${page}/` );
			if (
				isInternalPage( tab.page )
				&& typeof tab.query === "string"
				&& tab.query
			) url.searchParams.set( "q", tab.query );
			const title = pageMetadata( page ).title;
			return {
				id: tab.id,
				title,
				navigation: createInitialNavigation({
					kind: "internal",
					page,
					url: url.href
				}, title ),
				pinned: tab.pinned === true,
				bookmarked: tab.bookmarked === true,
				...( typeof tab.groupId === "string" ? { groupId: tab.groupId } : {})
			};
		}),
		groups
	);
	const pairedIds = new Set<string>();
	const rawSplits: any[] = Array.isArray( saved.splits )
		? saved.splits
		: saved.split
		? [ saved.split ]
		: [];
	const splits: SplitView[] = rawSplits.flatMap(( pair ) => {
		if (
			!pair || typeof pair.left !== "string" || typeof pair
					.right !== "string" || pairedIds
				.has( pair.left ) || pairedIds
				.has( pair.right ) || !canSplitTabs(
					organized,
					pair.left,
					pair.right
				)
		) return [];
		pairedIds.add( pair.left );
		pairedIds.add( pair.right );
		return [{
			left: pair.left,
			right: pair.right,
			ratio: typeof pair
							.ratio === "number" && Number.isFinite( pair.ratio )
				? Math.max( 0.2, Math.min( 0.8, pair.ratio ) )
				: 0.5
		}];
	});
	const tabs = splits.reduce(
		( current, pair ) => alignSplitTabs( current, groups, pair ),
		organized
	);
	const usedGroups = new Set( tabs.map(( tab ) => tab.groupId ) );
	try {
		return validateSession({
			tabs,
			groups: groups.filter(( group ) => usedGroups.has( group.id ) ),
			splits,
			activeId: tabs.some(( tab ) => tab.id === saved.activeId )
				? saved.activeId
				: tabs[0].id,
			vertical: saved.vertical === true,
			compactSidebar: saved.compactSidebar === true,
			sidebarWidth: normalizeSidebarWidth( saved.sidebarWidth ),
			toolbar: normalizeToolbar( saved.toolbar ),
			theme: normalizeTheme( saved.theme ),
			customization: normalizeCustomization( saved.customization ),
			newTab: normalizeNewTab( saved.newTab ),
			preferences: normalizeBrowserPreferences( saved.preferences )
		});
	} catch {
		return undefined;
	}
};
