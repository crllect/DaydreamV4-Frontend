import type { Browser } from "@browser/createBrowser";
import { uiActiveElement, uiRoot } from "@browser/shared/ui/uiRoot";
import { IconButton } from "@components/IconButton";
import ChevronDown from "lucide-solid/icons/chevron-down";
import ChevronUp from "lucide-solid/icons/chevron-up";
import Search from "lucide-solid/icons/search";
import X from "lucide-solid/icons/x";
import { onMount } from "solid-js";

export const FindBar = ( props: {
	browser: Browser;
	tabId: string;
	tabTitle: string;
	query: string;
	onQueryChange: ( query: string ) => void;
}) => {
	let input!: HTMLInputElement;
	onMount(() => {
		if ( uiActiveElement()?.tagName !== "IFRAME" ) input.focus();
	});
	const close = () => {
		props.browser.setFindOpen( false );
		uiRoot()
			.querySelector<HTMLButtonElement>( "[data-menu-trigger=\"find\"]" )
			?.focus();
	};
	return (
		<div
			class="find-bar"
			role="search"
			aria-label="Find in page"
			aria-description={ `Search ${props.tabTitle}` }
			data-find-tab-id={ props.tabId }
			onKeyDown={
				( event ) => {
					if (
						event.key === "Escape"
					) {
						event.preventDefault();
						close();
					}
				}
			}
		>
			<Search size={ 16 } />
			<input
				ref={ input }
				aria-label="Find in page"
				placeholder="Find in page"
				value={ props.query }
				onInput={( event ) => props.onQueryChange( event.currentTarget.value ) }
			/>
			<span class="find-status" aria-live="polite">
				{ props.query ? "0 / 0" : "" }
			</span>
			<IconButton title="Previous match" disabled>
				<ChevronUp size={ 16 } />
			</IconButton>
			<IconButton title="Next match" disabled>
				<ChevronDown size={ 16 } />
			</IconButton>
			<IconButton title="Close find in page" onClick={ close }>
				<X size={ 16 } />
			</IconButton>
		</div>
	);
};
