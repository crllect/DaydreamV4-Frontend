import { onCleanup } from "solid-js";

export const registerElement = (
	registry: Map<string, HTMLElement>,
	id: string,
	element: HTMLElement
) => {
	registry.set( id, element );
	onCleanup(() => {
		if ( registry.get( id ) === element ) registry.delete( id );
	});
};
