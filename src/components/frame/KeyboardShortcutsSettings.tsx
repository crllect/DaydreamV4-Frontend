import { type KeyboardPreferences, type ShortcutAction, bindingFromEvent, bindingKey, bindingLabel, defaultKeyboardPreferences, shortcutActions } from "@browser/shortcuts/keyboardShortcuts";
import X from "lucide-solid/icons/x";
import { For, Show, createSignal } from "solid-js";
import { IconButton } from "../IconButton";

export const KeyboardShortcutsSettings = ( props: {
	preferences: KeyboardPreferences;
	onChange: ( value: KeyboardPreferences ) => void;
}) => {
	const [ recording, setRecording ] = createSignal<ShortcutAction>();
	const [ error, setError ] = createSignal( "" );
	const clear = ( action: ShortcutAction ) => {
		const bindings = { ...props.preferences.bindings };
		delete bindings[action];
		props.onChange({ ...props.preferences, bindings });
		setRecording( undefined );
		setError( "" );
	};
	const record = ( action: ShortcutAction, event: KeyboardEvent ) => {
		if ( recording() !== action ) return;
		event.stopPropagation();
		if ( event.key === "Tab" ) {
			setRecording( undefined );
			return;
		}
		event.preventDefault();
		if ( event.isComposing || event.repeat ) return;
		if ( event.key === "Escape" ) {
			setRecording( undefined );
			setError( "" );
			return;
		}
		if (
			!event.ctrlKey && !event.metaKey && !event
				.altKey && [ "Backspace", "Delete" ]
				.includes( event.key )
		) {
			clear( action );
			return;
		}
		const binding = bindingFromEvent( event );
		if ( !binding ) {
			if (
				![ "Control", "Meta", "Alt", "Shift" ].includes( event.key )
			) {
				setError( "Include Ctrl, Cmd, or Alt in your shortcut." );
			}
			return;
		}
		const conflict = shortcutActions.find(( item ) =>
			item.id !== action
			&& props.preferences.bindings[item.id]
			&& bindingKey( props.preferences.bindings[item.id]! )
				=== bindingKey( binding )
		);
		if ( conflict ) {
			setError(
				`Already used for ${conflict.label.toLowerCase()}. Choose another combination.`
			);
			return;
		}
		props.onChange({
			...props.preferences,
			bindings: { ...props.preferences.bindings, [action]: binding }
		});
		setRecording( undefined );
		setError( "" );
	};

	return (
		<>
			<p class="settings-section-description">
				Shortcuts are on by default and use Shift + Alt. Select a shortcut and press a new
				combination with Alt, Ctrl, or Cmd. Escape cancels; Backspace clears. Some
				combinations may be reserved by your browser and/or operating system.
			</p>
			<div class="settings-card keyboard-shortcuts-settings">
				<div class="settings-row">
					<span>
						Enable keyboard shortcuts
					</span>
					<button
						type="button"
						role="switch"
						class="toggle-switch"
						aria-label="Enable keyboard shortcuts"
						aria-checked={ props.preferences.enabled }
						onClick={
							() =>
								props.onChange({
									...props.preferences,
									enabled: !props
										.preferences
										.enabled
								})
						}
					>
						<span class="switch-thumb" />
					</button>
				</div>
				<For each={ shortcutActions }>
					{
						( action ) => (
							<div class="settings-row keyboard-shortcut-row">
								<span>
									{ action.label }
								</span>
								<button
									type="button"
									class="page-button shortcut-recorder"
									classList={
										{
											recording: recording() === action.id
										}
									}
									data-shortcut-recording={
										recording()
												=== action.id
											? ""
											: undefined
									}
									aria-label={ `Set shortcut for ${action.label.toLowerCase()}` }
									aria-pressed={ recording() === action.id }
									onClick={
										() => {
											setRecording( action.id );
											setError( "" );
										}
									}
									onKeyDown={( event ) => record( action.id, event ) }
									onBlur={
										() => {
											if ( recording() === action.id ) {
												setRecording( undefined );
												setError( "" );
											}
										}
									}
								>
									{
										recording() === action.id ? "Press shortcut…" : bindingLabel(
											props.preferences.bindings[action.id]
										)
									}
								</button>
								<IconButton
									title={ `Clear shortcut for ${action.label.toLowerCase()}` }
									disabled={
										!props
											.preferences
											.bindings[action.id]
									}
									onClick={() => clear( action.id ) }
								>
									<X size={ 14 } />
								</IconButton>
							</div>
						)
					}
				</For>
			</div>
			<Show when={ error() }>
				<p class="shortcut-error" role="alert">
					{ error() }
				</p>
			</Show>
			<p class="shortcut-status" role="status" aria-live="polite">
				{
					recording()
						? "Recording shortcut. Press Escape to cancel."
						: "Changes save automatically."
				}
			</p>
			<button
				type="button"
				class="page-button"
				onClick={
					() => {
						props.onChange({
							...defaultKeyboardPreferences(),
							enabled: props.preferences.enabled
						});
						setRecording( undefined );
						setError( "" );
					}
				}
			>
				Reset shortcuts
			</button>
		</>
	);
};
