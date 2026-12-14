import { pagePath } from "@browser/internalPages/internalPages";
import { Wordmark } from "../Wordmark";

export const InternalBrand = ( props: { onOpenDirectory: () => void }) => (
	<a
		href={ pagePath( "directory" ) }
		class="internal-page-brand"
		aria-label="Daydream"
		onClick={
			( event ) => {
				event.preventDefault();
				props.onOpenDirectory();
			}
		}
	>
		<Wordmark />
	</a>
);
