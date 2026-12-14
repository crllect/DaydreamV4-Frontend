import ArrowLeft from "lucide-solid/icons/arrow-left";
import ArrowRight from "lucide-solid/icons/arrow-right";
import Bookmark from "lucide-solid/icons/bookmark";
import CodeXml from "lucide-solid/icons/code-xml";
import House from "lucide-solid/icons/house";
import PanelLeft from "lucide-solid/icons/panel-left";
import Puzzle from "lucide-solid/icons/puzzle";
import RotateCw from "lucide-solid/icons/rotate-cw";
import UserRound from "lucide-solid/icons/user-round";
import { Logo } from "../logo";

export const EXTENSIONS_ITEM = {
	id: "extensions",
	label: "Extensions",
	icon: Puzzle
} as const;

export const BUTTON_ITEMS = [
	{ id: "logo", label: "Logo", icon: Logo },
	{ id: "tabLayout", label: "Vertical tabs button", icon: PanelLeft },
	{ id: "home", label: "Home", icon: House },
	{ id: "back", label: "Back", icon: ArrowLeft },
	{ id: "forward", label: "Forward", icon: ArrowRight },
	{ id: "reload", label: "Reload", icon: RotateCw },
	{ id: "bookmark", label: "Bookmark button", icon: Bookmark },
	{ id: "devtools", label: "DevTools", icon: CodeXml },
	{ id: "profiles", label: "Profiles", icon: UserRound }
] as const;
