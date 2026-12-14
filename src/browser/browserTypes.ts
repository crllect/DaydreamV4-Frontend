import { type BrowserTab, type SplitView } from "./tabs/model/tabTypes";

export type Drag = {
	tab: BrowserTab;
	ids: string[];
	companions: {
		tab: BrowserTab;
		offsetX: number;
		offsetY: number;
		width: number;
		height: number;
	}[];
	groupId?: string;
	x: number;
	y: number;
	width: number;
	height: number;
	dropping: boolean;
};

export type Gesture = {
	id: string;
	ids: string[];
	groupId?: string;
	centerOffset: number;
	selectionSize: number;
	pointerId: number;
	startX: number;
	startY: number;
	pointerX: number;
	pointerY: number;
	offsetX: number;
	offsetY: number;
	rect: DOMRect;
	original: BrowserTab[];
	originalSplits: SplitView[];
	centers: number[];
	dirty: boolean;
	initialScroll: number;
	started: boolean;
	element: HTMLElement;
};

export type Menu = {
	kind:
		| "tab"
		| "new-tab"
		| "tab-layout"
		| "tab-strip"
		| "bookmarks-bar"
		| "split"
		| "group"
		| "edit-group"
		| "profile"
		| "browser"
		| "extensions"
		| "tab-search"
		| "site-info";
	trigger?:
		| "tab-actions"
		| "split"
		| "browser"
		| "extensions"
		| "profile"
		| "tab-search"
		| "site-info";
	id: string;
	x: number;
	y: number;
};

export type Resize = {
	pointerId: number;
	element: HTMLElement;
	left: number;
	width: number;
	originalRatio: number;
	pointerX: number;
	snap: boolean;
};
