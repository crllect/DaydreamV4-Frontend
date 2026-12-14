import type { Menu } from "@browser/browserTypes";
import { type Component, type JSX } from "solid-js";

export const IconButton: Component<{
	title: string;
	nativeTitle?: string;
	onClick?: ( event: MouseEvent ) => void;
	onContextMenu?: ( event: MouseEvent ) => void;
	children: JSX.Element;
	class?: string;
	pressed?: boolean;
	expanded?: boolean;
	hasPopup?: JSX.AriaAttributes["aria-haspopup"];
	menuTrigger?: Menu["trigger"];
	ref?: ( element: HTMLButtonElement ) => void;
	disabled?: boolean;
}> = ( props ) => (
	<button
		ref={ props.ref }
		type="button"
		class={ `icon-button ${props.class ?? ""}` }
		classList={{ pressed: props.pressed }}
		aria-label={ props.title }
		title={ props.nativeTitle }
		data-menu-trigger={ props.menuTrigger }
		disabled={ props.disabled }
		aria-pressed={ props.pressed }
		aria-expanded={ props.expanded }
		aria-haspopup={ props.hasPopup }
		onClick={ props.onClick }
		onContextMenu={ props.onContextMenu }
	>
		{ props.children }
	</button>
);
