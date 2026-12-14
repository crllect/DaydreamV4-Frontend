export const sourceLimits = {
	lines: 500,
	ruleDepth: 5,
	minimumBlock: 4,
	runLength: 6,
	copies: 2,
	important: {
		"src/styles/_shared.scss": 6,
		"src/styles/_drag.scss": 10,
		"src/styles/_bookmarkDrag.scss": 1
	}
};

export const entryLimits = {
	"src/styles.scss": { bytes: 54000, gzip: 10100, selectors: 600 },
	"src/internalPage.scss": { bytes: 15000, gzip: 3600, selectors: 170 },
	"src/styles/internalViews.scss": {
		bytes: 28000,
		gzip: 5500,
		selectors: 290
	},
	"src/browser/onboarding/onboarding.scss": {
		bytes: 21000,
		gzip: 4400,
		selectors: 215
	},
	"src/styles/_toolbarCustomization.scss": {
		bytes: 7000,
		gzip: 1800,
		selectors: 80
	},
	"src/styles/_themeCustomization.scss": {
		bytes: 7500,
		gzip: 1850,
		selectors: 80
	}
};

export const selectorLimits = { nodes: 20, length: 200 };

export const runtimeMetrics = {
	popoverEdge: "8px",
	popoverGap: "4px",
	popoverPadding: "6px",
	suggestionsHeight: "380px",
	submenuOpenDelay: "120ms",
	submenuCloseDelay: "160ms",
	typeaheadDelay: "600ms",
	tooltipDelay: "500ms",
	tooltipOffset: "18px"
};

export const geometryProperties = [
	"--leftEdgeGutter",
	"--rightEdgeGutter",
	"--bookmarksGutter",
	"--sidebarGutter",
	"--splitGutter",
	"--customizationGutter"
];
