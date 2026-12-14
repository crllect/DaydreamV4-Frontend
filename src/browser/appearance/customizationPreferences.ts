export const customizationSections = {
	layout: "Tab layout",
	buttons: "Buttons",
	tools: "Tools",
	apps: "Apps",
	extensions: "Extensions",
	themes: "Themes"
} as const;

export type CustomizationSectionId = keyof typeof customizationSections;

export const customizationOrder = [
	"layout",
	"buttons",
	"tools",
	"apps",
	"extensions",
	"themes"
] as const satisfies readonly CustomizationSectionId[];

export type CustomizationPreferences = {
	collapsed: CustomizationSectionId[];
};

export const defaultCustomization = (): CustomizationPreferences => ({
	collapsed: []
});

export const normalizeCustomization = (
	saved: unknown
): CustomizationPreferences => {
	const defaults = defaultCustomization();

	if ( !saved || typeof saved !== "object" ) return defaults;

	const value = saved as Record<string, unknown>;
	const normalizeIds = ( ids: unknown ): CustomizationSectionId[] => {
		if ( !Array.isArray( ids ) ) return [];

		return [
			...new Set( ids
				.filter(( id ): id is CustomizationSectionId =>
					typeof id === "string"
					&& customizationOrder.includes(
						id as CustomizationSectionId
					)
				) )
		];
	};
	return { collapsed: normalizeIds( value.collapsed ) };
};
