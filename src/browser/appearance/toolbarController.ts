import type { ToolbarPreferences } from "@browser/appearance/toolbarPreferences";
import type { Accessor } from "solid-js";

export type ToolbarController = {
	toolbar: Accessor<ToolbarPreferences>;
	setToolbar: (
		update: ( current: ToolbarPreferences ) => ToolbarPreferences
	) => void;
};
