import { uiRoot } from "@browser/shared/ui/uiRoot";
import { type Accessor, createMemo, onCleanup, onMount } from "solid-js";

export const shortcutActions = [
	{ id: "new-tab", label: "New tab", key: "t", shift: false },
	{ id: "close-tab", label: "Close current tab", key: "w", shift: false },
	{ id: "address", label: "Focus address bar", key: "l", shift: false },
	{ id: "find", label: "Find in page", key: "f", shift: false },
	{
		id: "bookmarks-bar",
		label: "Toggle bookmarks bar",
		key: "b",
		shift: true
	},
	{ id: "tab-layout", label: "Toggle vertical tabs", key: "y", shift: true },
	{ id: "settings", label: "Open settings", key: ",", shift: false },
	{ id: "next-tab", label: "Next tab", key: "pagedown", shift: false },
	{ id: "previous-tab", label: "Previous tab", key: "pageup", shift: false }
] as const;

export type ShortcutAction = (typeof shortcutActions)[number]["id"];
export type KeyBinding = {
	key: string;
	ctrl: boolean;
	meta: boolean;
	alt: boolean;
	shift: boolean;
};
export type KeyboardPreferences = {
	defaultsVersion: 2;
	enabled: boolean;
	bindings: Partial<Record<ShortcutAction, KeyBinding>>;
};

export const isShortcutAction = ( value: unknown ): value is ShortcutAction =>
	shortcutActions.some(( action ) => action.id === value );

export const bindingKey = ( binding: KeyBinding ) =>
	`${+binding.ctrl}${+binding.meta}${+binding.alt}${+binding
		.shift}:${binding.key}`;

export const bindingFromEvent = (
	event: Pick<
		KeyboardEvent,
		"key" | "code" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey" | "getModifierState"
	>
): KeyBinding | undefined => {
	const physical = /^(?:Key|Digit)([A-Z0-9])$/.exec( event.code );
	const key = event.altKey && physical
		? physical[1].toLowerCase()
		: event.altKey && event.code === "Comma"
		? ","
		: event.key.toLowerCase();
	if ( !event.ctrlKey && !event.metaKey && !event.altKey ) return;
	if (
		key.length !== 1
		&& !/^f(?:[1-9]|1\d|2[0-4])$/.test( key )
		&& ![
			"arrowup",
			"arrowdown",
			"arrowleft",
			"arrowright",
			"home",
			"end",
			"pageup",
			"pagedown",
			"enter",
			"backspace",
			"delete",
			" "
		]
			.includes( key )
	) return;
	if ( event.getModifierState( "AltGraph" ) ) return;
	return {
		key,
		ctrl: event.ctrlKey,
		meta: event.metaKey,
		alt: event.altKey,
		shift: event.shiftKey
	};
};

export const defaultKeyboardPreferences = (): KeyboardPreferences => {
	return {
		defaultsVersion: 2,
		enabled: true,
		bindings: Object.fromEntries(
			shortcutActions.map(( action ) => [ action.id, {
				key: action.key,
				ctrl: false,
				meta: false,
				alt: true,
				shift: true
			}])
		)
	};
};

export const normalizeKeyboardPreferences = (
	value: unknown
): KeyboardPreferences => {
	const defaults = defaultKeyboardPreferences();
	if ( !value || typeof value !== "object" ) return defaults;
	const saved = value as Partial<KeyboardPreferences>;
	if (
		saved.defaultsVersion !== 2 && shortcutActions.every(( action ) => {
			const binding = saved.bindings?.[action.id];
			return binding?.key === action.key
				&& binding.shift === action.shift
				&& !binding.alt
				&& ( binding.ctrl !== binding.meta );
		})
	) return { ...defaults, enabled: saved.enabled !== false };
	const bindings: KeyboardPreferences["bindings"] = {};
	const seen = new Set<string>();
	if ( !saved.bindings || typeof saved.bindings !== "object" ) {
		return {
			...defaults,
			enabled: saved.enabled !== false
		};
	}
	for ( const action of shortcutActions ) {
		const raw = saved.bindings[action.id];
		if ( !raw || typeof raw !== "object" || typeof raw.key !== "string" ) {
			continue;
		}
		const binding = bindingFromEvent({
			key: raw.key,
			code: "",
			ctrlKey: raw.ctrl === true,
			metaKey: raw.meta === true,
			altKey: raw.alt === true,
			shiftKey: raw.shift === true,
			getModifierState: () => false
		});
		if ( !binding || seen.has( bindingKey( binding ) ) ) continue;
		seen.add( bindingKey( binding ) );
		bindings[action.id] = binding;
	}
	return { defaultsVersion: 2, enabled: saved.enabled !== false, bindings };
};

export const bindingLabel = ( binding?: KeyBinding ) => {
	if ( !binding ) return "Not assigned";
	const names: Record<string, string> = {
		" ": "Space",
		arrowup: "↑",
		arrowdown: "↓",
		arrowleft: "←",
		arrowright: "→",
		pageup: "Page Up",
		pagedown: "Page Down",
		backspace: "Backspace",
		delete: "Delete",
		enter: "Enter",
		home: "Home",
		end: "End"
	};
	return [
		binding.ctrl && "Ctrl",
		binding.meta && "Cmd",
		binding.alt && "Alt",
		binding.shift && "Shift",
		names[binding.key]
			?? ( binding.key.length === 1 ? binding.key.toUpperCase() : binding.key )
	]
		.filter( Boolean )
		.join( " + " );
};

export const listenForShortcuts = (
	preferences: Accessor<KeyboardPreferences>,
	activate: ( action: ShortcutAction ) => void
) => {
	const settings = createMemo( preferences, undefined, {
		equals: ( previous, next ) =>
			previous === next || (
				previous.enabled === next.enabled
				&& shortcutActions.every(({ id }) => {
					const a = previous.bindings[id];
					const b = next.bindings[id];
					return a === b
						|| Boolean(
							a && b && bindingKey( a ) === bindingKey( b )
						);
				})
			)
	});
	const bindings = createMemo(() => {
		const current = settings();
		return new Map(
			current.enabled
				? shortcutActions.flatMap(( action ) => {
					const binding = current.bindings[action.id];
					return binding ? [[ bindingKey( binding ), action.id ] as const ] : [];
				})
				: []
		);
	});
	onMount(() => {
		const keyDown = ( event: KeyboardEvent ) => {
			if (
				!bindings().size || event.defaultPrevented || event.isComposing
			) return;
			const binding = bindingFromEvent( event );
			const action = binding && bindings().get( bindingKey( binding ) );
			if (
				!action
				|| uiRoot().querySelector(
					"dialog[open], [data-shortcut-recording]"
				)
			) return;
			event.preventDefault();
			if (
				event.repeat
				&& ![ "new-tab", "close-tab", "next-tab", "previous-tab" ]
					.includes( action )
			) return;
			activate( action );
		};
		window.addEventListener( "keydown", keyDown );
		onCleanup(() => window.removeEventListener( "keydown", keyDown ) );
	});
};
