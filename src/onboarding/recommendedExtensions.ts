import bitwardenIcon from "./assets/bitwarden.png";
import darkReaderIcon from "./assets/dark-reader.png";
import ublockOriginLiteIcon from "./assets/ublock-origin-lite.png";

export const recommendedExtensions = [
	{
		id: "ddkjiahejlhfcafbddmgiahcphecmpfh",
		name: "uBlock Origin Lite",
		description: "Block ads and trackers for a quieter web.",
		icon: ublockOriginLiteIcon
	},
	{
		id: "nngceckbapebfimnlniiiahkandclblb",
		name: "Bitwarden",
		description: "Save and autofill your passwords and passkeys.",
		icon: bitwardenIcon
	},
	{
		id: "eimadpbcbfnmbkopoojfekhnkhdbieeh",
		name: "Dark Reader",
		description: "Give bright websites a comfortable dark theme.",
		icon: darkReaderIcon
	}
] as const;

export type RecommendedExtensionId =
	(typeof recommendedExtensions)[number]["id"];
