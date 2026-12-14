import { type Shortcut, normalizeShortcutUrl } from "@browser/internalPages/newTabPreferences";
import Trash from "lucide-solid/icons/trash";
import X from "lucide-solid/icons/x";
import { Show, createSignal, onMount } from "solid-js";
import { IconButton } from "../IconButton";

export const ShortcutEditor = ( props: {
	kind?: "shortcut" | "bookmark";
	shortcut?: Shortcut;
	onSave: ( shortcut: Shortcut ) => void;
	onRemove: ( id: string ) => void;
	onClose: () => void;
}) => {
	const kind = () => props.kind ?? "shortcut";
	const [ name, setName ] = createSignal( props.shortcut?.name ?? "" );
	const [ url, setUrl ] = createSignal( props.shortcut?.url ?? "" );
	const [ error, setError ] = createSignal( "" );
	let dialog!: HTMLDialogElement;
	let urlInput!: HTMLInputElement;

	onMount(() => dialog.showModal() );

	const save = ( event: SubmitEvent ) => {
		event.preventDefault();
		const destination = normalizeShortcutUrl( url() );
		if ( !destination ) {
			setError( "Enter a valid HTTP or HTTPS website address." );
			urlInput.focus();
			return;
		}
		props.onSave({
			id: props.shortcut?.id ?? crypto.randomUUID(),
			name: name().trim() || new URL( destination ).hostname,
			url: destination
		});
		dialog.close();
	};

	return (
		<dialog
			ref={ dialog }
			class="new-tab-dialog"
			aria-label={ `${props.shortcut ? "Edit" : "Add"} ${kind()}` }
			onClose={ props.onClose }
			onClick={
				( event ) => {
					if ( event.target !== dialog ) return;
					const rect = dialog.getBoundingClientRect();
					if (
						event.clientX < rect.left
						|| event.clientX > rect.right
						|| event.clientY < rect.top
						|| event.clientY > rect.bottom
					) dialog.close();
				}
			}
		>
			<form onSubmit={ save }>
				<div class="new-tab-dialog-heading">
					<h2>
						{ `${props.shortcut ? "Edit" : "Add"} ${kind()}` }
					</h2>
					<IconButton
						title={ `Close ${kind()} editor` }
						onClick={() => dialog.close() }
					>
						<X size={ 16 } />
					</IconButton>
				</div>
				<label>
					Name
					<input
						value={ name() }
						onInput={( event ) => setName( event.currentTarget.value ) }
						placeholder="Website name"
						maxLength={ 60 }
						autofocus
					/>
				</label>
				<label>
					URL
					<input
						ref={ urlInput }
						value={ url() }
						onInput={
							( event ) => {
								setUrl( event.currentTarget.value );
								setError( "" );
							}
						}
						placeholder="https://example.com"
						required
						aria-invalid={ Boolean( error() ) }
					/>
				</label>
				<Show when={ error() }>
					<p class="new-tab-form-error" role="alert">
						{ error() }
					</p>
				</Show>
				<div class="new-tab-dialog-actions">
					<Show when={ props.shortcut }>
						<button
							type="button"
							class="new-tab-remove"
							onClick={
								() => {
									props.onRemove( props.shortcut!.id );
									dialog.close();
								}
							}
						>
							<Trash size={ 14 } /> Remove
						</button>
					</Show>
					<button
						type="button"
						class="new-tab-secondary"
						onClick={() => dialog.close() }
					>
						Cancel
					</button>
					<button type="submit" class="new-tab-primary">
						{ `Save ${kind()}` }
					</button>
				</div>
			</form>
		</dialog>
	);
};
