import type { SiteDataResetState } from "@browser/shared/data/createSiteDataReset";
import { For, Show, onMount } from "solid-js";

export const ResetDataDialog = ( props: {
	state: SiteDataResetState;
	onReset: () => void;
	onClose: () => void;
}) => {
	let dialog!: HTMLDialogElement;
	const clearing = () => props.state.phase === "clearing";
	const started = () => props.state.phase !== "idle";
	onMount(() => dialog.showModal() );
	return (
		<dialog
			ref={ dialog }
			class="new-tab-dialog reset-data-dialog"
			aria-labelledby="reset-data-title"
			aria-describedby="reset-data-description"
			aria-busy={ clearing() }
			onCancel={
				( event ) => {
					if ( started() ) event.preventDefault();
				}
			}
			onClose={ props.onClose }
		>
			<h2 id="reset-data-title">
				Reset all data?
			</h2>
			<p id="reset-data-description">
				Delete this workspace’s bookmarks, tabs, shortcuts, themes, and settings. Daydream
				will restart. This can’t be undone.
			</p>
			<p class="reset-data-limit">
				Preserved recovery workspaces, browser-protected cookies, and HTTP cache require
				your browser’s site-data controls.
			</p>
			<Show when={ props.state.phase === "failed" }>
				<div class="reset-data-error" role="alert">
					<p>
						Some data couldn’t be cleared. Close other Daydream tabs and retry.
					</p>
					<ul>
						<For each={ props.state.failures }>
							{
								( failure ) => (
									<li>
										{ failure }
									</li>
								)
							}
						</For>
					</ul>
				</div>
			</Show>
			<Show when={ clearing() }>
				<p role="status">
					Clearing site data…
				</p>
			</Show>
			<div class="new-tab-dialog-actions">
				<Show when={ !started() }>
					<button
						type="button"
						class="new-tab-secondary"
						autofocus
						onClick={() => dialog.close() }
					>
						Cancel
					</button>
				</Show>
				<button
					type="button"
					class="new-tab-primary reset-data-confirm"
					disabled={ clearing() }
					onClick={ props.onReset }
				>
					{ clearing() ? "Clearing…" : started() ? "Retry reset" : "Reset all data" }
				</button>
			</div>
		</dialog>
	);
};
