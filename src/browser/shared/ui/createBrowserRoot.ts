import { DelegatedEvents, delegateEvents } from "solid-js/web";
import { setUiRoot } from "./uiRoot";

export const createBrowserRoot = ( host: HTMLElement ) => {
	const probe = document.createElement( "iframe" );
	probe.hidden = true;
	let shadow: ShadowRoot;
	try {
		document.documentElement.append( probe );
		const realm = probe.contentWindow as (Window & typeof globalThis) | null;
		if ( !realm ) throw new Error( "Cannot verify a closed browser root" );
		// Dev keeps the root open so the UI can be driven by tooling; the
		// shipped build stays closed and keeps verifying that.
		const mode = import.meta.env.DEV ? "open" : "closed";
		shadow = realm.Element.prototype.attachShadow.call( host, {
			mode
		});
		if ( mode === "open" ) return shadow;
		const modeDescriptor = Object.getOwnPropertyDescriptor(
			realm.ShadowRoot.prototype,
			"mode"
		);
		const exposed = Object.getOwnPropertyDescriptor(
			realm.Element.prototype,
			"shadowRoot"
		);
		if (
			modeDescriptor?.get?.call( shadow ) !== "closed"
			|| exposed?.get?.call( host ) !== null
		) {
			throw new Error( "Browser root must remain closed" );
		}
	} finally {
		probe.remove();
	}
	const content = document.createElement( "div" );
	content.className = "ui-body";
	shadow.append( content );
	setUiRoot( shadow, content );

	// Solid types its event target as Document, but its dispatcher also supports shadow roots.
	delegateEvents([ ...DelegatedEvents ], shadow as unknown as Document );
	for ( const type of DelegatedEvents ) {
		shadow.addEventListener( type, ( event ) => {
			// Restore native retargeting before Solid's event leaves the closed tree.
			Reflect.deleteProperty( event, "target" );
			Reflect.deleteProperty( event, "currentTarget" );
		});
	}
	return content;
};
