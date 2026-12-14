import type { InternalPageId } from "./types.ts";

export type Slot = "home" | "newtab";
export type RouteAddress = { scheme: string; authority: string; path: string };
export type ManifestTarget =
	| {
		kind: "internal";
		rendererId: InternalPageId;
		bridgeCapabilities: string[];
	}
	| { kind: "network"; url: string; policyId: string }
	| { kind: "extension"; extensionId: string; resource: string }
	| {
		kind: "action";
		url: string;
		handlerCapability: string;
		userGesture: true;
		confirmation: "required";
	};
export type ProtocolManifest = {
	schemaVersion: 1;
	id: string;
	owner: string;
	scheme: string;
	authority: string;
	path: string;
	title: string;
	iconId: string;
	target: ManifestTarget;
	requiredCapabilities: string[];
	availability: "available" | "unavailable";
	offline: "none" | "preferred";
	overrideSlots: Slot[];
	// Direct pointers to this declaration, not recursive rewrite targets.
	aliases?: RouteAddress[];
};
export type OwnerGrant = {
	id: string;
	kind: "custom" | "extension";
	extensionId?: string;
	schemes: string[];
	networkPolicies: string[];
	capabilities: string[];
};
export type RouteSelection = { owner: string; routeId: string };
export type RegistrySnapshot = {
	schemaVersion: 1;
	ownerEpoch: number;
	profileGeneration: number;
	profileId: string;
	revision: number;
	routes: ProtocolManifest[];
	selections: Partial<Record<Slot, RouteSelection>>;
	extensionApprovals: Record<Slot, RouteSelection[]>;
	blockedSlots: Slot[];
};
export type RegistryDelta = RegistrySnapshot & { baseRevision: number };

export const invalidCharacters = ( value: string ) =>
	/[\u0000-\u001f\u007f-\u009f\\]/.test( value )
	|| /%(?:0[0-9a-f]|1[0-9a-f]|7f)/i.test( value );
export const validPath = ( value: string, wildcard = false ): boolean => {
	if (
		value.length > 2048
		|| !value.startsWith( "/" )
		|| invalidCharacters( value )
		|| /[?#]/.test( value )
		|| /%(?![a-f\d]{2})/i.test( value )
		|| /%(?:2f|5c|25)/i.test( value )
	) return false;
	const path = wildcard && value.endsWith( "/*" )
		? value.slice( 0, -1 )
		: value;
	if ( path.includes( "*" ) ) return false;
	try {
		const decoded = decodeURIComponent( path );
		return !invalidCharacters( decoded )
			&& !decoded.split( "/" ).some(( part ) =>
				part === "." || part === ".."
			);
	} catch {
		return false;
	}
};
export const identifier = ( value: unknown ): value is string =>
	typeof value === "string"
	&& /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test( value );
export const denseArray = ( value: unknown ): value is unknown[] =>
	Array.isArray( value )
	&& Object.keys( value ).length === value.length;
export const strings = ( value: unknown ): value is string[] =>
	denseArray( value )
	&& value.length <= 64
	&& value.every( identifier )
	&& new Set( value ).size === value.length;
export const slots = ( value: unknown ): value is Slot[] =>
	denseArray( value )
	&& value.every(( item ) => item === "home" || item === "newtab" )
	&& new Set( value ).size === value.length;
export const record = ( value: unknown ): value is Record<string, unknown> =>
	value !== null
	&& typeof value === "object"
	&& Object.getPrototypeOf( value ) === Object.prototype;
const keys = ( value: Record<string, unknown>, names: string[] ) =>
	Object.keys( value ).length === names.length
	&& names.every(( name ) => Object.hasOwn( value, name ) );
export const safeHTTP = ( value: unknown ): value is string => {
	if (
		typeof value !== "string"
		|| value.length > 8192
		|| invalidCharacters( value )
		|| value !== value.trim()
		|| !/^https?:\/\//i.test( value )
		|| /%(?![a-f\d]{2})/i.test( value )
	) return false;
	try {
		const url = new URL( value );
		return !!url.hostname
			&& !url.username
			&& !url.password
			&& !value.match( /^https?:\/\/[^/?#]*@/i );
	} catch {
		return false;
	}
};
export const validManifest = ( value: unknown ): value is ProtocolManifest => {
	if (
		!record( value )
		|| !keys( value, [
			"schemaVersion",
			"id",
			"owner",
			"scheme",
			"authority",
			"path",
			"title",
			"iconId",
			"target",
			"requiredCapabilities",
			"availability",
			"offline",
			"overrideSlots",
			...( Object.hasOwn( value, "aliases" ) ? [ "aliases" ] : [] )
		])
	) return false;
	if (
		value.schemaVersion !== 1
		|| !identifier( value.id )
		|| !identifier( value.owner )
		|| typeof value.scheme !== "string"
		|| !/^[a-z][a-z\d+.-]{0,31}$/.test( value.scheme )
		|| typeof value.authority !== "string"
		|| !/^[a-z\d][a-z\d.-]{0,127}$/.test( value.authority )
		|| typeof value.path !== "string"
		|| !validPath( value.path, true )
		|| typeof value.title !== "string"
		|| !value.title
		|| value.title.length > 256
		|| invalidCharacters( value.title )
		|| !identifier( value.iconId )
		|| !strings( value.requiredCapabilities )
		|| !slots( value.overrideSlots )
		|| ![ "available", "unavailable" ].includes(
			value.availability as string
		)
		|| ![ "none", "preferred" ].includes( value.offline as string )
		|| !record( value.target )
	) return false;
	if (
		Object.hasOwn( value, "aliases" )
		&& ( !denseArray( value.aliases )
			|| value
					.aliases
					.length > 32
			|| ( value.aliases.length > 0 && value.path.includes( "*" ) )
			|| !value.aliases.every(( alias ) =>
				record( alias )
				&& keys( alias, [ "scheme", "authority", "path" ])
				&& typeof alias.scheme === "string"
				&& /^[a-z][a-z\d+.-]{0,31}$/.test( alias.scheme )
				&& typeof alias.authority === "string"
				&& /^[a-z\d][a-z\d.-]{0,127}$/.test( alias.authority )
				&& typeof alias.path === "string"
				&& validPath( alias.path )
			) )
	) return false;
	const target = value.target;
	switch ( target.kind ) {
		case "internal":
			return keys( target, [
				"kind",
				"rendererId",
				"bridgeCapabilities"
			])
				&& [
					"newtab",
					"directory",
					"settings",
					"history",
					"downloads",
					"bookmarks"
				]
					.includes( target.rendererId as string )
				&& strings( target.bridgeCapabilities );
		case "network":
			return keys( target, [ "kind", "url", "policyId" ])
				&& safeHTTP( target.url )
				&& identifier( target.policyId );
		case "extension":
			return keys( target, [ "kind", "extensionId", "resource" ])
				&& identifier( target.extensionId )
				&& typeof target.resource === "string"
				&& validPath( target.resource )
				&& !target.resource.startsWith( "//" );
		case "action":
			return keys( target, [
				"kind",
				"url",
				"handlerCapability",
				"userGesture",
				"confirmation"
			])
				&& typeof target.url === "string"
				&& /^(mailto|tel|sms|magnet):[^\s]+$/i.test( target.url )
				&& !invalidCharacters( target.url )
				&& identifier( target.handlerCapability )
				&& target.userGesture === true
				&& target.confirmation === "required";
		default:
			return false;
	}
};

export const routeAddresses = (
	route: ProtocolManifest
): RouteAddress[] => [ route, ...( route.aliases ?? [] )];
export const addressKey = ( route: RouteAddress ) =>
	`${route.scheme}://${route.authority}${route.path}`;

export const immutable = <T>( value: T ): T => {
	if ( value && typeof value === "object" ) {
		for ( const child of Object.values( value ) ) immutable( child );
		Object.freeze( value );
	}
	return value;
};
