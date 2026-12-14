import Columns2 from "lucide-solid/icons/columns-2";
import Download from "lucide-solid/icons/download";
import Ellipsis from "lucide-solid/icons/ellipsis";
import ListFilter from "lucide-solid/icons/list-filter";
import RotateCcwClock from "lucide-solid/icons/rotate-ccw-clock";
import Search from "lucide-solid/icons/search";
import Settings from "lucide-solid/icons/settings";

export const TOOLBAR_ITEMS = {
	"tab-search": { label: "Search tabs", icon: ListFilter },
	find: { label: "Find in page", icon: Search },
	split: { label: "Split view", icon: Columns2 },
	"tab-actions": { label: "Tab actions", icon: Ellipsis },
	history: { label: "History", icon: RotateCcwClock },
	downloads: { label: "Downloads", icon: Download },
	settings: { label: "Settings", icon: Settings }
};
