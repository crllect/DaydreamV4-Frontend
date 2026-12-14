import type { Browser } from "@browser/createBrowser";
import Puzzle from "lucide-solid/icons/puzzle";
import { IconButton } from "../IconButton";

const ToolbarExtensions = ( props: { browser: Browser }) => (
	<IconButton
		ref={( element ) => props.browser.registerMenuAnchor( "extensions", element ) }
		title="Extensions"
		class="toolbar-extensions"
		menuTrigger="extensions"
		pressed={ props.browser.menu()?.kind === "extensions" }
		onClick={
			( event ) =>
				props.browser.openMenu(
					"extensions",
					"extensions",
					event,
					"extensions"
				)
		}
	>
		<Puzzle size={ 16 } />
	</IconButton>
);

export default ToolbarExtensions;
