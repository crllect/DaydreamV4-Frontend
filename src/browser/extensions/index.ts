/** Metadata only. Extension loading and execution are not implemented. */
export interface ExtensionManifest {
	id: string;
	name: string;
	version: string;
	permissions: readonly string[];
}
