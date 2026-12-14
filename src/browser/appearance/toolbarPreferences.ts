export const TOOLBAR_ACTIONS = [
	"tab-search",
	"tab-actions",
	"split",
	"history",
	"downloads",
	"settings",
	"find"
] as const;

export type ToolbarAction = (typeof TOOLBAR_ACTIONS)[number];

export const TOOLBAR_BUTTONS = [
	"tabLayout",
	"back",
	"reload",
	"forward",
	"home"
] as const;

export type ToolbarButton = (typeof TOOLBAR_BUTTONS)[number];

export const APP_ACTIONS = [ "games", "nyxai", "music" ] as const;

export type AppAction = (typeof APP_ACTIONS)[number];

const BUTTON_DEFAULTS = {
	logo: true,
	tabLayout: true,
	tabLayoutTopLeft: false,
	newTabAtRight: false,
	home: true,
	extensions: true,
	devtools: true,
	profiles: false,
	back: true,
	forward: true,
	reload: true,
	bookmark: true,
	bookmarksBar: false
};

export type ToolbarPreferences = typeof BUTTON_DEFAULTS & {
	apps: AppAction[];
	buttonOrder: ToolbarButton[];
	order: ToolbarAction[];
	hidden: ToolbarAction[];
};

export const defaultToolbar = (): ToolbarPreferences => ({
	...BUTTON_DEFAULTS,
	apps: [],
	buttonOrder: [ ...TOOLBAR_BUTTONS ],
	order: [ ...TOOLBAR_ACTIONS ],
	hidden: [ "tab-search", "downloads", "find" ]
});

const normalizeActions = <T extends string>(
	value: unknown,
	allowed: readonly T[]
): T[] =>
	Array.isArray( value )
		? [
			...new Set(
				value.filter(( action ) => allowed.includes( action ) )
			)
		]
		: [];

export const normalizeToolbar = ( saved: any ): ToolbarPreferences => {
	const defaults = defaultToolbar();
	const order = normalizeActions( saved?.order, TOOLBAR_ACTIONS );
	const buttonOrder = normalizeActions( saved?.buttonOrder, TOOLBAR_BUTTONS );
	const hidden = Array.isArray( saved?.hidden )
		? normalizeActions( saved.hidden, TOOLBAR_ACTIONS )
		: defaults.hidden;
	if (
		saved?.tabSearch === false && !hidden.includes( "tab-search" )
	) hidden.push( "tab-search" );

	for (
		const key of Object.keys(
			BUTTON_DEFAULTS
		) as (keyof typeof BUTTON_DEFAULTS)[]
	) {
		const value = saved?.[key];

		if ( typeof value === "boolean" ) defaults[key] = value;
	}

	return {
		...defaults,
		apps: normalizeActions( saved?.apps, APP_ACTIONS ),
		buttonOrder: [
			...buttonOrder,
			...defaults.buttonOrder.filter(
				( button ) => !buttonOrder.includes( button )
			)
		],
		order: [
			...order,
			...defaults.order.filter(( action ) => !order.includes( action ) )
		],
		hidden
	};
};
