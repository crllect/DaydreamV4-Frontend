import type { ProtocolManifest } from "./manifest.ts";
import { immutable } from "./manifest.ts";
import type { InternalPageId } from "./types";

// Serializable metadata only. Renderers and icons belong to the UI map.
export const builtInPages = Object.freeze(
	[
		Object.freeze({
			id: "newtab",
			title: "New tab",
			description: "Your Daydream start page"
		}),
		Object.freeze({
			id: "directory",
			title: "Directory",
			description: "Explore browser pages"
		}),
		Object.freeze({
			id: "settings",
			title: "Settings",
			description: "Browser preferences"
		}),
		Object.freeze({
			id: "history",
			title: "History",
			description: "Your browsing history"
		}),
		Object.freeze({
			id: "downloads",
			title: "Downloads",
			description: "Files and download activity"
		}),
		Object.freeze({
			id: "bookmarks",
			title: "Bookmarks",
			description: "Your saved pages"
		})
	] as const
);

export const settingsPaths = Object.freeze(
	[
		"appearance",
		"profiles",
		"search",
		"privacy",
		"tabs",
		"downloads",
		"accessibility",
		"keyboard",
		"help",
		"about"
	] as const
);

export const isInternalPage = ( value: unknown ): value is InternalPageId =>
	builtInPages.some(( page ) => page.id === value );

export const pageMetadata = ( page: InternalPageId ) =>
	builtInPages.find(( item ) => item.id === page )!;

// Single declaration projection for registry routes; no runtime renderer loading.
export const builtInManifests: readonly ProtocolManifest[] = immutable(
	builtInPages.flatMap(( page ) =>
		[
			"/",
			...( page.id === "settings"
				? settingsPaths.map(( path ) => `/${path}` )
				: [] )
		]
			.map(( path ) => ({
				schemaVersion: 1 as const,
				id: path === "/" ? page.id : `${page.id}.${path.slice( 1 )}`,
				owner: "browser",
				scheme: "ddx",
				authority: page.id,
				path,
				title: page.title,
				iconId: page.id,
				target: {
					kind: "internal" as const,
					rendererId: page.id,
					bridgeCapabilities: []
				},
				requiredCapabilities: [],
				availability: "available" as const,
				offline: "preferred" as const,
				overrideSlots: page.id === "newtab"
					? [ "newtab" as const ]
					: page.id === "directory"
					? [ "home" as const ]
					: []
			}))
	)
);
