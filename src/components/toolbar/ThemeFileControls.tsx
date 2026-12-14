import type { ThemeController } from "@browser/appearance/createThemeActions";
import { downloadThemeJson, readThemeJson } from "@browser/appearance/themeJson";
import { Show, createSignal, onCleanup } from "solid-js";

export const ThemeFileControls = ( props: { browser: ThemeController }) => {
	const [ importing, setImporting ] = createSignal( false );
	const [ error, setError ] = createSignal( "" );
	const [ status, setStatus ] = createSignal( "" );
	let input!: HTMLInputElement;
	let importVersion = 0;
	onCleanup(() => importVersion++ );
	const importTheme = async (
		event: Event & { currentTarget: HTMLInputElement }
	) => {
		const field = event.currentTarget;
		const file = field.files?.[0];
		if ( !file ) return;
		const version = ++importVersion;
		setImporting( true );
		setError( "" );
		setStatus( "" );
		try {
			const theme = await readThemeJson( file );
			if ( version !== importVersion ) return;
			props.browser.importCustomTheme( theme );
			setStatus( "Theme imported." );
		} catch ( error ) {
			if ( version === importVersion ) {
				setError(
					error instanceof Error ? error.message : "Could not import this theme."
				);
			}
		} finally {
			field.value = "";
			if ( version === importVersion ) setImporting( false );
		}
	};
	return (
		<div class="theme-file-controls">
			<input
				ref={ input }
				type="file"
				hidden
				accept="application/json,.json"
				aria-label="Import custom theme JSON"
				onChange={ importTheme }
			/>
			<div class="theme-file-actions">
				<button
					type="button"
					disabled={ importing() }
					onClick={() => input.click() }
				>
					Import JSON
				</button>
				<button
					type="button"
					disabled={ importing() }
					onClick={() => downloadThemeJson( props.browser.theme().custom ) }
				>
					Export JSON
				</button>
			</div>
			<Show when={ importing() }>
				<p role="status">
					Importing theme…
				</p>
			</Show>
			<Show when={ error() }>
				<p role="alert">
					{ error() }
				</p>
			</Show>
			<Show when={ status() }>
				<p role="status">
					{ status() }
				</p>
			</Show>
		</div>
	);
};
