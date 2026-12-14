export const recommendedExtensions = [
	{
		id: "ddkjiahejlhfcafbddmgiahcphecmpfh",
		name: "uBlock Origin Lite",
		description: "Block ads and trackers for a quieter web.",
		icon: "ublockOriginLite"
	},
	{
		id: "nngceckbapebfimnlniiiahkandclblb",
		name: "Bitwarden",
		description: "Save and autofill your passwords and passkeys.",
		icon: "bitwarden"
	},
	{
		id: "eimadpbcbfnmbkopoojfekhnkhdbieeh",
		name: "Dark Reader",
		description: "Give bright websites a comfortable dark theme.",
		icon: "darkReader"
	}
] as const;

export type RecommendedExtensionId = (typeof recommendedExtensions)[number]["id"];
