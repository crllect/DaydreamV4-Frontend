import { createSignal } from "solid-js";
import { clearSiteData } from "./clearSiteData";
import { beginDataReset, completeDataReset } from "./dataResetLifecycle";

export type SiteDataResetState = {
	phase: "idle" | "clearing" | "failed";
	failures: string[];
};

export const createSiteDataReset = () => {
	const [ dataReset, setDataReset ] = createSignal<SiteDataResetState>({
		phase: "idle",
		failures: []
	});
	const resetAllData = async () => {
		if ( dataReset().phase === "clearing" ) return;
		setDataReset({ phase: "clearing", failures: [] });
		beginDataReset();
		try {
			const failures = await clearSiteData();
			if ( failures.length ) setDataReset({ phase: "failed", failures });
			else completeDataReset();
		} catch ( error ) {
			setDataReset({ phase: "failed", failures: [ String( error ) ]});
		}
	};
	return { dataReset, resetAllData };
};
