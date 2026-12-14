import { builtInManifests, builtInPages } from "./builtins.ts";
import { addressKey, denseArray, identifier, immutable, invalidCharacters, record, routeAddresses, slots, strings, validManifest, validPath } from "./manifest.ts";
import type { ManifestTarget, OwnerGrant, ProtocolManifest, RegistryDelta, RegistrySnapshot, RouteSelection, Slot } from "./manifest.ts";
import type { ResolveResult } from "./types.ts";

export type ProtocolErrorCode =
	| "STALE_REVISION"
	| "COLLISION"
	| "RESERVED_ROUTE"
	| "OWNER_REVOKED"
	| "INVALID_MANIFEST"
	| "TARGET_UNAVAILABLE"
	| "INVALID_URL"
	| "INVALID_SLOT"
	| "UNKNOWN_INTERNAL_ROUTE"
	| "UNSUPPORTED_SCHEME"
	| "UNSUPPORTED_DOCUMENT_SCHEME"
	| "EXTERNAL_ACTION_UNAVAILABLE"
	| "INVALID_SENDER"
	| "RESYNC_REQUIRED"
	| "INVALID_SNAPSHOT";
export type ProtocolFailure = {
	status: "denied" | "unavailable";
	code: ProtocolErrorCode;
	message: string;
};
type Failure = ProtocolFailure;
type Mutation = { status: "committed"; revision: number } | Failure;
export type RegistryResolution = {
	status: "resolved" | "unavailable";
	target: ManifestTarget;
	requestedURL: string;
	logicalURL: string;
	routeId: string;
	owner: string;
	principal: string;
	bridgeCapabilities: string[];
	revision: number;
	ownerEpoch: number;
	profileGeneration: number;
	profileId: string;
	conflict?: boolean;
	code?: ProtocolErrorCode;
	message?: string;
} | Failure;
const failure = (
	code: ProtocolErrorCode,
	status: "denied" | "unavailable" = "denied"
): Failure => ({
	status,
	code,
	message: code === "UNSUPPORTED_SCHEME"
		? "Unsupported URL scheme"
		: code === "INVALID_URL"
		? "Invalid URL"
		: code === "UNKNOWN_INTERNAL_ROUTE"
		? "Unknown internal route"
		: code === "UNSUPPORTED_DOCUMENT_SCHEME"
		? "WebSocket URLs are not documents"
		: code === "EXTERNAL_ACTION_UNAVAILABLE"
		? "External actions are unavailable"
		: code.replaceAll( "_", " " )
});
const reserved = new Set([
	"ddx",
	"chrome",
	"http",
	"https",
	"ws",
	"wss",
	"file",
	"data",
	"javascript",
	"about",
	"blob",
	"mailto",
	"tel",
	"sms",
	"magnet"
]);
const same = ( a: RouteSelection, b: RouteSelection ) =>
	a.owner === b.owner && a.routeId === b.routeId;

export const createProtocolRegistry = ( options: {
	baseURL: string;
	shellOrigin: string;
	profileGeneration: number;
	profileId?: string;
	blockedSlots?: Slot[];
}) => {
	const origin = new URL( options.shellOrigin ).origin;
	const base = new URL( options.baseURL, origin );
	if (
		base.origin !== origin
		|| base.search
		|| base.hash
		|| !base.pathname.endsWith( "/" )
		|| !Number.isSafeInteger( options.profileGeneration )
		|| options.profileGeneration < 0
		|| !identifier( options.profileId ?? "default" )
		|| !slots( options.blockedSlots ?? [] )
	) throw new Error( "Invalid registry configuration" );
	const profileGeneration = options.profileGeneration;
	const profileId = options.profileId ?? "default";
	// Random instance fencing survives module/worker restarts without persisted authority.
	const epochBytes = crypto.getRandomValues( new Uint32Array( 2 ) );
	const ownerEpoch =
		( epochBytes[0] & 0x1fffff ) * 0x100000000 + epochBytes[1] || 1;
	const blockedSlots = [ ...( options.blockedSlots ?? [] )];
	let revision = 0;
	let closed = false;
	let routes: ProtocolManifest[] = structuredClone(
		builtInManifests
	) as ProtocolManifest[];
	const owners = new Map<string, { grant: OwnerGrant; revoked: boolean }>();
	const selections: Partial<Record<Slot, RouteSelection>> = {};
	const extensionApprovals: Record<Slot, RouteSelection[]> = {
		home: [],
		newtab: []
	};
	const listeners = new Set<( delta: RegistryDelta ) => void>();
	const issued = new WeakSet<object>();
	let notifying = false;
	const snapshot = (): RegistrySnapshot =>
		immutable( structuredClone({
			schemaVersion: 1,
			ownerEpoch,
			profileGeneration,
			profileId,
			revision,
			routes,
			selections,
			extensionApprovals,
			blockedSlots
		}) );
	const check = ( expected: number ) =>
		closed
			? failure( "OWNER_REVOKED" )
			: expected !== revision || notifying
			? failure( "STALE_REVISION" )
			: null;
	const commit = (): Mutation => {
		const baseRevision = revision++;
		const delta = immutable({ ...snapshot(), baseRevision });
		notifying = true;
		try {
			for ( const listener of [ ...listeners ] ) {
				try {
					void Promise.resolve( listener( delta ) ).catch(() => {});
				} catch { /* Observers cannot roll back committed state. */ }
			}
		} finally {
			notifying = false;
		}
		return { status: "committed", revision };
	};
	const find = ( selection: RouteSelection ) =>
		routes.find(( route ) =>
			route.owner === selection.owner && route.id === selection.routeId
		);
	const cleanSelections = () => {
		for ( const slot of [ "home", "newtab" ] as const ) {
			if (
				selections[slot]
				&& !find( selections[slot]! )?.overrideSlots.includes( slot )
			) {
				delete selections[slot];
			}
			extensionApprovals[slot] = extensionApprovals[slot].filter(
				( item ) => !!find( item )?.overrideSlots.includes( slot )
			);
		}
	};
	const resolution = (
		route: ProtocolManifest,
		requestedURL: string,
		logicalURL: string
	): RegistryResolution => {
		const target = structuredClone( route.target );
		const available = route.availability === "available"
			&& target.kind === "internal";
		const result = immutable({
			status: available ? "resolved" as const : "unavailable" as const,
			target,
			requestedURL,
			logicalURL,
			routeId: route.id,
			owner: route.owner,
			principal: target.kind === "internal"
				? "browser"
				: target.kind === "extension"
				? `extension:${target.extensionId}`
				: target.kind === "network"
				? `network:${new URL( target.url ).origin}`
				: "external-action",
			bridgeCapabilities: target
							.kind === "internal" && route.owner === "browser"
				? target.bridgeCapabilities
				: [],
			revision,
			ownerEpoch,
			profileGeneration,
			profileId,
			...( !available
				? {
					code: "TARGET_UNAVAILABLE" as const,
					message:
						"Target provider unavailable; select the default to recover"
				}
				: {})
		});
		issued.add( result );
		return result;
	};
	const identity = (
		result: RegistryResolution,
		requestedURL: string,
		logicalURL?: string
	): RegistryResolution => {
		if ( !( "target" in result ) ) return result;
		const updated = immutable({
			...result,
			requestedURL,
			logicalURL: logicalURL ?? result.logicalURL
		});
		issued.add( updated );
		return updated;
	};
	const resolveSlot = ( slot: Slot ): RegistryResolution => {
		if ( closed ) return failure( "OWNER_REVOKED" );
		if ( slot !== "home" && slot !== "newtab" ) {
			return failure( "INVALID_SLOT" );
		}
		const candidates = extensionApprovals[slot].map( find ).filter((
			route
		): route is ProtocolManifest =>
			!!route && route.overrideSlots.includes( slot )
		);
		const selected = selections[slot] && find( selections[slot]! );
		const route = !blockedSlots.includes( slot )
				&& (( selected && selected
					.overrideSlots
					.includes( slot ) && selected )
					|| ( candidates.length === 1 && candidates[0]))
			|| routes.find(( route ) =>
				route.owner === "browser"
				&& route.id === ( slot === "home" ? "directory" : "newtab" )
			)!;
		const result = resolution( route, `ddx://${slot}/`, `ddx://${slot}/` );
		if ( candidates.length > 1 && !selected && "target" in result ) {
			const conflict = immutable({ ...result, conflict: true });
			issued.add( conflict );
			return conflict;
		}
		return result;
	};
	const resolve = ( value: string ): RegistryResolution => {
		if ( closed ) return failure( "OWNER_REVOKED" );
		if (
			typeof value !== "string" || !value || value !== value
					.trim() || invalidCharacters( value ) || /%(?![a-f\d]{2})/i
				.test( value )
		) return failure( "INVALID_URL" );
		let url: URL;
		try {
			url = value.startsWith( "/" )
				? new URL( value, origin )
				: new URL( value );
		} catch {
			return failure( "INVALID_URL" );
		}
		const authority = value
			.match( /^(?:[a-z][a-z\d+.-]*:)?\/\/([^/?#]*)/i )
			?.[1];
		if ( url.username || url.password || authority?.includes( "@" ) ) {
			return failure( "INVALID_URL" );
		}
		const rawPath =
			value.match( /^(?:[a-z][a-z\d+.-]*:)?\/\/[^/?#]*([^?#]*)/i )?.[1]
				?? value.split( /[?#]/, 1 )[0];
		let scheme = url.protocol.slice( 0, -1 ).toLowerCase();
		const internal = scheme === "ddx" || scheme === "chrome";
		if ( scheme === "http" || scheme === "https" ) {
			if (
				!url.hostname || ( !value.startsWith( "/" ) && !/^https?:\/\//i
					.test( value ) )
			) return failure( "INVALID_URL" );
			const page = url.origin === origin
				&& builtInPages.find(( page ) =>
					rawPath === `${base.pathname}pages/${page.id}.html`
				);
			if ( page ) {
				return identity(
					resolve( `ddx://${page.id}/${url.search}${url.hash}` ),
					value
				);
			}
			// Direct network documents retain the existing LogicalTarget contract.
			const result = immutable({
				status: "resolved" as const,
				target: {
					kind: "network" as const,
					url: url.href,
					policyId: "default"
				},
				requestedURL: value,
				logicalURL: url.href,
				routeId: "network-document",
				owner: "browser",
				principal: `network:${url.origin}`,
				bridgeCapabilities: [],
				revision,
				ownerEpoch,
				profileGeneration,
				profileId
			});
			issued.add( result );
			return result;
		}
		if ([ "mailto", "tel", "sms", "magnet" ].includes( scheme ) ) {
			return failure( "EXTERNAL_ACTION_UNAVAILABLE", "unavailable" );
		}
		if ( scheme === "ws" || scheme === "wss" ) {
			return failure( "UNSUPPORTED_DOCUMENT_SCHEME" );
		}
		if (
			!internal
			&& !routes.some(( route ) =>
				routeAddresses( route ).some(( address ) =>
					address.scheme === scheme
				)
			)
		) {
			return failure( "UNSUPPORTED_SCHEME" );
		}
		const path = url.pathname || "/";
		if (
			!value.toLowerCase().startsWith( `${scheme}://` )
			|| url.port
			|| ( rawPath || "/" ) !== path
			|| !validPath( path )
		) {
			return failure(
				internal ? "UNKNOWN_INTERNAL_ROUTE" : "INVALID_URL"
			);
		}
		if ( scheme === "chrome" ) {
			if ( !builtInPages.some(( page ) => page.id === url.hostname ) ) {
				return failure( "UNKNOWN_INTERNAL_ROUTE" );
			}
			scheme = "ddx";
		}
		const host = url.hostname.toLowerCase();
		if (
			scheme === "ddx"
			&& ( host === "newtab" || host === "home" )
			&& path === "/"
		) {
			// Home is a slot, not a persisted internal page identity.
			const result = resolveSlot( host );
			if ( "target" in result && result.target.kind === "internal" ) {
				const rendererId = result.target.rendererId;
				return identity(
					result,
					value,
					`ddx://${rendererId}/${url.search}${url.hash}`
				);
			}
			return identity(
				result,
				value,
				`ddx://${host}/${url.search}${url.hash}`
			);
		}
		const matched = routes
			.flatMap(( route ) =>
				routeAddresses( route ).map(( address ) => ({
					route,
					address
				}))
			)
			.filter(({ address }) =>
				address.scheme === scheme
				&& address.authority === host
				&& ( address.path === path || ( address
					.path
					.endsWith( "/*" ) && path.startsWith( address
						.path
						.slice( 0, -1 ) ) ))
			)
			.sort(( a, b ) =>
				Number( b.address.path === path )
					- Number( a.address.path === path )
				|| b.address.path.length - a.address.path.length
			)[0];
		if ( !matched ) {
			return failure(
				internal ? "UNKNOWN_INTERNAL_ROUTE" : "UNSUPPORTED_SCHEME"
			);
		}
		const canonical = matched.address === matched.route
			? `${scheme}://${host}${path}`
			: addressKey( matched.route );
		return resolution(
			matched.route,
			value,
			`${canonical}${url.search}${url.hash}`
		);
	};
	const resolveURL = ( value: string ): ResolveResult => {
		const result = resolve( value );
		if ( result.status !== "resolved" || !( "target" in result ) ) {
			return {
				status: result.status === "denied" ? "denied" : "unavailable",
				code: result.code ?? "TARGET_UNAVAILABLE",
				message: result.message ?? "Target unavailable"
			};
		}
		if ( result.target.kind === "internal" ) {
			return {
				status: "resolved",
				target: {
					kind: "internal",
					page: result.target.rendererId,
					url: result.logicalURL
				}
			};
		}
		if ( result.target.kind === "network" ) {
			return {
				status: "resolved",
				target: { kind: "external", url: result.target.url }
			};
		}
		return failure( "TARGET_UNAVAILABLE", "unavailable" );
	};
	const select = (
		slot: Slot,
		selection: RouteSelection | null,
		expected: number,
		extension: boolean
	): Mutation => {
		const error = check( expected );
		if ( error ) return error;
		if ( slot !== "home" && slot !== "newtab" ) {
			return failure( "INVALID_MANIFEST" );
		}
		if (
			selection !== null
			&& ( !record( selection )
				|| !identifier(
					selection.owner
				)
				|| !identifier( selection.routeId )
				|| Object.keys( selection ).length !== 2 )
		) return failure( "INVALID_MANIFEST" );
		if ( selection ) {
			const route = find( selection );
			if (
				!route
				|| !route.overrideSlots.includes( slot )
				|| ( extension && owners
							.get( route.owner )
							?.grant
							.kind !== "extension" )
			) return failure( "INVALID_MANIFEST" );
		}
		if ( extension ) {
			if (
				selection
				&& !extensionApprovals[slot].some(( item ) =>
					same( item, selection )
				)
			) extensionApprovals[slot].push( structuredClone( selection ) );
			if ( !selection ) extensionApprovals[slot] = [];
		} else if ( selection ) selections[slot] = structuredClone( selection );
		else delete selections[slot];
		return commit();
	};
	return Object.freeze({
		get closed () {
			return closed;
		},
		close () {
			if ( closed ) return;
			closed = true;
			for ( const state of owners.values() ) state.revoked = true;
			routes = routes.filter(( route ) => route.owner === "browser" );
			cleanSelections();
			commit();
			listeners.clear();
		},
		resolve,
		resolveURL,
		resolveSlot,
		snapshot,
		capabilities: Object.freeze({
			offlineReady: false,
			extensionResources: false,
			externalActions: false,
			remoteOverrides: false
		}),
		isCurrent ( result: RegistryResolution ) {
			return !closed
				&& issued.has( result )
				&& "revision" in result
				&& result.revision === revision
				&& result.ownerEpoch === ownerEpoch
				&& result.profileGeneration === profileGeneration;
		},
		subscribe ( listener: ( delta: RegistryDelta ) => void ) {
			if ( closed ) {
				throw Object.assign( new Error( "Protocol registry revoked" ), {
					code: "OWNER_REVOKED"
				});
			}
			listeners.add( listener );
			return () => {
				listeners.delete( listener );
			};
		},
		selectSlot (
			slot: Slot,
			selection: RouteSelection | null,
			expected: number
		) {
			return select( slot, selection, expected, false );
		},
		approveExtensionSlot (
			slot: Slot,
			selection: RouteSelection | null,
			expected: number
		) {
			return select( slot, selection, expected, true );
		},
		bindOwner ( input: OwnerGrant ) {
			if ( closed ) {
				throw Object.assign( new Error( "Protocol registry revoked" ), {
					code: "OWNER_REVOKED"
				});
			}
			if (
				!record( input )
				|| !identifier( input.id )
				|| input
						.id === "browser"
				|| owners
					.has( input.id )
				|| ![ "custom", "extension" ]
					.includes( input.kind )
				|| !strings(
					input.schemes
				)
				|| !strings( input.networkPolicies )
				|| !strings(
					input.capabilities
				)
				|| input.schemes.some(( scheme ) =>
					reserved.has( scheme ) || !/^[a-z][a-z\d+.-]{0,31}$/
						.test( scheme )
				)
				|| ( input
							.kind === "extension" && !identifier(
						input.extensionId
					) )
			) throw new Error( "Invalid owner grant" );
			const state = {
				grant: immutable( structuredClone( input ) ),
				revoked: false
			};
			owners.set( input.id, state );
			const guard = ( expected: number ) =>
				state.revoked ? failure( "OWNER_REVOKED" ) : check( expected );
			const mutate = (
				value: unknown,
				expected: number,
				replace: boolean
			): Mutation => {
				const error = guard( expected );
				if ( error ) return error;
				if (
					!validManifest( value ) || value.owner !== state.grant.id
				) return failure( "INVALID_MANIFEST" );
				if (
					routeAddresses( value ).some(( address ) =>
						reserved.has( address.scheme )
					)
				) return failure( "RESERVED_ROUTE" );
				const target = value.target;
				if (
					!routeAddresses( value ).every(( address ) =>
						state.grant.schemes.includes( address.scheme )
					)
					|| target.kind === "internal"
					|| !value
						.requiredCapabilities
						.every(( cap ) =>
							state.grant.capabilities.includes( cap )
						)
					|| ( target.kind === "network" && !state
						.grant
						.networkPolicies
						.includes( target.policyId ) )
					|| ( target.kind === "extension"
						&& ( state.grant.kind !== "extension"
							|| target.extensionId
								!== state.grant.extensionId ))
					|| ( target.kind === "action" && !state
						.grant
						.capabilities
						.includes( target.handlerCapability ) )
				) return failure( "INVALID_MANIFEST" );
				const existing = routes.find(( route ) =>
					route.owner === value.owner && route.id === value.id
				);
				if (( replace && !existing ) || ( !replace && existing ) ) {
					return failure( "COLLISION" );
				}
				const addresses = routeAddresses( value ).map( addressKey );
				if (
					new Set( addresses ).size !== addresses.length
					|| routes.some(( route ) =>
						route !== existing && routeAddresses( route )
							.some(( address ) =>
								addresses.includes( addressKey( address ) )
							)
					)
				) return failure( "COLLISION" );
				if ( !replace && routes.length >= 4096 ) {
					return failure( "INVALID_MANIFEST" );
				}
				routes = [
					...routes.filter(( route ) => route !== existing ),
					structuredClone( value )
				];
				cleanSelections();
				return commit();
			};
			return Object.freeze({
				register ( value: unknown, expected: number ) {
					return mutate( value, expected, false );
				},
				replace ( value: unknown, expected: number ) {
					return mutate( value, expected, true );
				},
				unregister ( id: string, expected: number ): Mutation {
					const error = guard( expected );
					if ( error ) return error;
					if (
						!routes.some(( route ) =>
							route.owner === state.grant.id && route.id === id
						)
					) return failure( "INVALID_MANIFEST" );
					routes = routes.filter(( route ) =>
						!( route.owner === state.grant.id && route.id === id )
					);
					cleanSelections();
					return commit();
				},
				revoke ( expected: number ): Mutation {
					const error = guard( expected );
					if ( error ) return error;
					state.revoked = true;
					routes = routes.filter(( route ) =>
						route.owner !== state.grant.id
					);
					cleanSelections();
					return commit();
				}
			});
		}
	});
};

// Read-only replication. A trusted transport must bind sender; this grants no mutation APIs.
export const createProtocolSnapshotReceiver = (
	{ sender, profileGeneration, profileId = "default" }: {
		sender: string;
		profileGeneration: number;
		profileId?: string;
	}
) => {
	let current: RegistrySnapshot | null = null;
	const reject = ( code: ProtocolErrorCode ) => {
		current = null;
		return failure( code, "unavailable" );
	};
	const validSnapshot = ( input: unknown ): input is RegistrySnapshot => {
		if (
			!record( input )
			|| input.schemaVersion !== 1
			|| !Number.isSafeInteger( input.ownerEpoch )
			|| ( input.ownerEpoch as number ) < 1
			|| input.profileId !== profileId
			|| input.profileGeneration !== profileGeneration
			|| !Number.isSafeInteger( input.revision )
			|| ( input.revision as number ) < 0
			|| !denseArray( input.routes )
			|| input.routes.length > 4096
			|| !input.routes.every( validManifest )
			|| !record( input.selections )
			|| !record( input.extensionApprovals )
			|| !slots( input.blockedSlots )
		) return false;
		if (
			Object.keys( input ).some(( key ) =>
				![
					"schemaVersion",
					"ownerEpoch",
					"profileGeneration",
					"profileId",
					"revision",
					"routes",
					"selections",
					"extensionApprovals",
					"blockedSlots",
					"baseRevision"
				]
					.includes( key )
			)
		) return false;
		if (
			Object.hasOwn( input, "baseRevision" )
			&& ( !Number.isSafeInteger( input.baseRevision ) || ( input
						.baseRevision as number ) < 0 )
		) return false;
		const routes = input.routes as ProtocolManifest[];
		if (
			new Set( routes.map(( route ) => `${route.owner}:${route.id}` ) )
					.size !== routes.length
			|| new Set( routes
					.flatMap(( route ) =>
						routeAddresses( route ).map( addressKey )
					) )
					.size !== routes
					.reduce(( count, route ) =>
						count + routeAddresses( route )
							.length, 0 )
		) return false;
		if (
			routes.filter(( route ) => route.owner === "browser" ).length
				!== builtInManifests.length
			|| !builtInManifests.every(( builtin ) =>
				routes.some(( route ) =>
					JSON.stringify( route ) === JSON.stringify( builtin )
				)
			)
			|| routes.some(( route ) =>
				route.owner !== "browser" && ( routeAddresses( route )
					.some(( address ) => reserved.has( address.scheme ) )
					|| route.target.kind === "internal" )
			)
		) return false;
		const selection = ( value: unknown, slot: Slot ) =>
			record( value )
			&& Object.keys( value ).length === 2
			&& identifier( value.owner )
			&& identifier( value.routeId )
			&& routes.some(( route ) =>
				route.owner === value.owner
				&& route.id === value.routeId
				&& route.overrideSlots.includes( slot )
			);
		if (
			Object.keys( input.selections ).some(( key ) =>
				key !== "home" && key !== "newtab"
			)
			|| Object.keys( input.extensionApprovals ).length !== 2
			|| Object.keys( input.extensionApprovals ).some(( key ) =>
				key !== "home" && key !== "newtab"
			)
		) return false;
		const selected = input.selections;
		return ([ "home", "newtab" ] as const ).every(( slot ) =>
			( !Object.hasOwn( selected, slot )
				|| selection( selected[slot], slot ) )
			&& denseArray(
				( input.extensionApprovals as Record<string, unknown> )[slot]
			)
			&& (( input.extensionApprovals as Record<string, unknown> )[
				slot
			] as unknown[] )
				.every(( item ) => selection( item, slot ) )
		);
	};
	return Object.freeze({
		snapshot: () => current,
		restart () {
			current = null;
		},
		acceptSnapshot ( boundSender: string, input: unknown ) {
			if ( boundSender !== sender ) return failure( "INVALID_SENDER" );
			if (
				record( input )
				&& ( input.profileGeneration !== profileGeneration || input
							.profileId !== profileId )
			) return reject( "RESYNC_REQUIRED" );
			if ( !validSnapshot( input ) ) return reject( "INVALID_SNAPSHOT" );
			if (
				current && ( input.ownerEpoch !== current.ownerEpoch || input
							.revision < current.revision )
			) return reject( "RESYNC_REQUIRED" );
			current = immutable( structuredClone( input ) );
			return { status: "synchronized" as const };
		},
		acceptDelta ( boundSender: string, input: unknown ) {
			if ( boundSender !== sender ) return failure( "INVALID_SENDER" );
			if (
				!current || !record( input ) || input
						.baseRevision !== current.revision || input
						.revision !== current.revision + 1 || input
						.ownerEpoch !== current.ownerEpoch || input
						.profileGeneration !== profileGeneration || input
						.profileId !== profileId
			) return reject( "RESYNC_REQUIRED" );
			if ( !validSnapshot( input ) ) return reject( "INVALID_SNAPSHOT" );
			current = immutable( structuredClone( input ) );
			return { status: "synchronized" as const };
		}
	});
};

export type ProtocolRegistry = ReturnType<typeof createProtocolRegistry>;
export type BoundProtocolOwner = ReturnType<ProtocolRegistry["bindOwner"]>;
