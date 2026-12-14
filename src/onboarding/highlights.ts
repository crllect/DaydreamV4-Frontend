export const highlights = [
	{
		id: "tabs",
		title: "We've got lots of tabs!",
		description:
			"Below is a full isolated instance of the browser. Pin your essentials and collect related tabs into colored groups. Keep projects together, then collapse a group when you want a little more breathing room.",
		hint:
			"Try opening, selecting, or pinning a tab here. This practice browser stays separate from your real tabs."
	},
	{
		id: "vertical-tabs",
		title: "Give your tabs a little space",
		description:
			"Keep tabs across the top, or move them into a sidebar for a clearer view of their titles.",
		hint:
			"Choose Horizontal or Vertical. You can change your layout anytime."
	},
	{
		id: "themes",
		title: "Make it feel how you want",
		description:
			"Pick a theme or make your own with custom colors and a background image. Your look follows you through the browser and its built-in pages. You can install themes from the chrome web store as well",
		hint:
			"Choose a theme below. Your choice applies to Daydream, and you can change it again anytime."
	},
	{
		id: "buttons",
		title: "Your buttons, your way",
		description:
			"Choose the buttons you use and arrange your navigation controls in the order that feels right.",
		hint:
			"Rearrange or hide buttons below and watch the toolbar preview update. Your changes stay with your browser."
	},
	{
		id: "tools",
		title: "Keep your favorite tools close",
		description:
			"Make room for the tools you reach for most, from split view to history and downloads.",
		hint:
			"Show or hide tools, then drag to rearrange them. Hidden tools are always available in the browser menu."
	},
	{
		id: "layout",
		title: "Change your layout",
		description:
			"Keep bookmarks or hide them, change how newtab works, or compact the sidebar.",
		hint:
			"Adjust the layout below and watch the preview update. Your choices apply to your browser."
	},
	{
		id: "apps",
		title: "A little more in your browser",
		description:
			"Give your favorite built-in apps a place on the toolbar so they're always within reach.",
		hint:
			"Choose which apps appear below. Your choices apply to your browser."
	},
	{
		id: "extensions",
		title: "Choose your extensions",
		description:
			"Pick your favorite Chrome extensions to use with Daydream. You can also use the chrome web store!",
		hint:
			"Choose your extensions below. Your choices apply to your browser."
	}
] as const;

export type HighlightId = (typeof highlights)[number]["id"];
