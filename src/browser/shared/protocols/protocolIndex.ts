import { invalidCharacters } from "./manifest.ts";
import { createProtocolRegistry } from "./registry.ts";
import type { ProtocolIndex, ResolveResult } from "./types.ts";

export const denied = ( code: string, message: string ): ResolveResult => ({
	status: "denied",
	code,
	message
});
export const hasInvalidURLCharacters = invalidCharacters;

// Legacy navigation contract is a safe projection of the authoritative registry.
export const createProtocolIndex = (
	options: { baseURL: string; shellOrigin: string }
): ProtocolIndex => {
	const registry = createProtocolRegistry({
		...options,
		profileGeneration: 0
	});
	return Object.freeze({ resolveURL: registry.resolveURL });
};
