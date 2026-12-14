import type { Browser } from "@browser/createBrowser";
import { FeaturePanel } from "./FeaturePanel";
import Onboarding from "./Onboarding";

const BrowserOnboarding = ( props: {
	browser: Browser;
	request: number;
	onClose: () => void;
}) => (
	<Onboarding
		request={ props.request }
		renderFeature={
			( feature ) => (
				<FeaturePanel browser={ props.browser } feature={ feature } />
			)
		}
		onClose={ props.onClose }
	/>
);
export default BrowserOnboarding;
