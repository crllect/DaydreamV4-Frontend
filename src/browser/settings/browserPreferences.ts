import { type KeyboardPreferences, normalizeKeyboardPreferences } from "../shortcuts/keyboardShortcuts";

export type BrowserPreferences = {
	reducedMotion: boolean;
	keyboard: KeyboardPreferences;
};

export const normalizeBrowserPreferences = (
	value: unknown
): BrowserPreferences => {
	const saved = value && typeof value === "object"
		? value as Partial<BrowserPreferences>
		: undefined;
	return {
		reducedMotion: saved?.reducedMotion === true,
		keyboard: normalizeKeyboardPreferences( saved?.keyboard )
	};
};
