import { createStorageName } from "./names";

/** Call explicitly when a feature needs storage; importing this module writes nothing. */
export async function openStorageDirectory (): Promise<FileSystemDirectoryHandle> {
	if ( !navigator.storage?.getDirectory ) {
		throw new Error( "OPFS is unavailable in this browser or context." );
	}
	const root = await navigator.storage.getDirectory();
	return root.getDirectoryHandle( "daydream", { create: true });
}

/** The caller owns the returned handle and must retain its name for later lookup. */
export async function createStoredFile ( directory: FileSystemDirectoryHandle ) {
	for ( let attempt = 0; attempt < 8; attempt++ ) {
		const name = await createStorageName();
		try {
			await directory.getFileHandle( name );
			continue;
		} catch ( error ) {
			if ( !( error instanceof DOMException ) || error.name !== "NotFoundError" ) throw error;
		}
		const handle = await directory.getFileHandle( name, { create: true });
		return { name, handle };
	}
	throw new Error( "Could not allocate a unique storage name." );
}
