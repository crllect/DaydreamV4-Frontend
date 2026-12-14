import type { BookmarkFolder } from "@browser/bookmarks/bookmarkLibrary";
import { folderDescendants, folderPath, folderRows } from "@browser/bookmarks/bookmarkTree";
import { IconButton } from "@components/IconButton";
import X from "lucide-solid/icons/x";
import { For, createSignal, onMount } from "solid-js";
import { PageSelect } from "./PageSelect";
export const BookmarkFolderEditor = (
	props: {
		folder?: BookmarkFolder;
		folders: BookmarkFolder[];
		parentId?: string;
		onSave: ( name: string, parentId?: string ) => void;
		onClose: () => void;
	}
) => {
	let dialog!: HTMLDialogElement;
	const [ name, setName ] = createSignal( props.folder?.name ?? "" );
	const [ parentId, setParentId ] = createSignal(
		props.folder?.parentId ?? props.parentId ?? ""
	);
	const excluded = () =>
		props.folder ? folderDescendants( props.folders, props.folder.id ) : new Set<string>();
	onMount(() => dialog.showModal() );
	return (
		<dialog
			ref={ dialog }
			class="new-tab-dialog"
			aria-label={ props.folder ? "Rename folder" : "New folder" }
			onClose={ props.onClose }
		>
			<form
				onSubmit={
					( event ) => {
						event.preventDefault();
						if ( name().trim() ) {
							const parent = props
									.folders
									.some(( folder ) => folder.id === parentId() )
									&& !excluded().has( parentId() )
								? parentId()
								: undefined;
							props.onSave( name().trim(), parent );
							dialog.close();
						}
					}
				}
			>
				<div class="new-tab-dialog-heading">
					<h2>
						{ props.folder ? "Rename folder" : "New folder" }
					</h2>
					<IconButton
						title="Close folder editor"
						onClick={() => dialog.close() }
					>
						<X size={ 16 } />
					</IconButton>
				</div>
				<label>
					Name<input
						value={ name() }
						onInput={( event ) => setName( event.currentTarget.value ) }
						required
						maxlength={ 60 }
						autofocus
					/>
				</label>
				<label>
					Parent folder<PageSelect
						aria-label="Parent folder"
						onChange={( event ) => setParentId( event.currentTarget.value ) }
					>
						<option value="" selected={ !parentId() }>
							Top level
						</option>
						<For
							each={
								folderRows( props.folders ).filter((
									row
								) => !excluded().has( row.id ) )
							}
						>
							{
								( row ) => (
									<option
										value={ row.id }
										selected={ parentId() === row.id }
									>
										{
											folderPath( props.folders, row.id )
												.map(( folder ) => folder.name )
												.join( " / " )
										}
									</option>
								)
							}
						</For>
					</PageSelect>
				</label>
				<div class="new-tab-dialog-actions">
					<button
						type="button"
						class="new-tab-secondary"
						onClick={() => dialog.close() }
					>
						Cancel
					</button>
					<button type="submit" class="new-tab-primary">
						{ props.folder ? "Save folder" : "Create folder" }
					</button>
				</div>
			</form>
		</dialog>
	);
};
