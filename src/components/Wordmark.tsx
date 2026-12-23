import { activeTheme, activeThemeName } from "@browser/appearance/themes";
import { Logo, ThemeLogo } from "./logo";

export const Wordmark = ( props: { custom?: boolean }) => (
	<span
		class="daydream-wordmark"
		classList={
			{
				"custom-wordmark": props.custom && Boolean( activeTheme().customIcon )
			}
		}
		aria-hidden="true"
	>
		{ props.custom ? <ThemeLogo /> : <Logo /> }
		<span>
			{ props.custom ? activeThemeName().slice( 1 ) : "aydream" }
		</span>
	</span>
);
