import { selectors } from "@playwright/test";
import assert from "node:assert/strict";

await selectors.register( "browser", () => ({
	query: ( root, selector ) =>
		( root === document ? window.testBrowserRoot : root )?.querySelector(
			selector
		),
	queryAll: (
		root,
		selector
	) => [
		...(( root === document ? window.testBrowserRoot : root )
			?.querySelectorAll( selector ) ?? [] )
	]
}), { contentScript: false });

export const exposeBrowserRoot = async ( page ) => {
	const client = await page.context().newCDPSession( page );
	const { root } = await client.send( "DOM.getDocument", {
		depth: -1,
		pierce: true
	});
	const findClosedRoot = ( node ) =>
		node.shadowRoots?.find(( root ) => root.shadowRootType === "closed" )
			?? [ ...( node.children ?? [] ), ...( node.shadowRoots ?? [] )]
				.map( findClosedRoot )
				.find( Boolean );
	const shadow = findClosedRoot( root );
	assert.ok( shadow, "Production chrome must have a closed shadow root" );
	const { object } = await client.send( "DOM.resolveNode", {
		backendNodeId: shadow.backendNodeId
	});
	await client.send( "Runtime.callFunctionOn", {
		objectId: object.objectId,
		functionDeclaration: "function() { this.ownerDocument.defaultView.testBrowserRoot = this; }"
	});
	await client.detach();
	assert.equal(
		await page.evaluate(() => document.getElementById( "root" ).shadowRoot ),
		null
	);
};
