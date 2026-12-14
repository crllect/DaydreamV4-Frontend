export const getListNavigationIndex = (
	key: string,
	current: number,
	count: number
): number | undefined => {
	if ( !count ) return undefined;
	switch ( key ) {
		case "Home":
			return 0;
		case "End":
			return count - 1;
		case "ArrowDown":
			return current < 0 ? 0 : ( current + 1 ) % count;
		case "ArrowUp":
			return current < 0 ? count - 1 : ( current - 1 + count ) % count;
		default:
			return undefined;
	}
};

export const focusListByKey = (
	event: KeyboardEvent,
	items: readonly HTMLElement[]
) => {
	if ( event.defaultPrevented || event.isComposing ) return false;
	const current = items.findIndex(( item ) => item === item.ownerDocument.activeElement );
	const next = getListNavigationIndex( event.key, current, items.length );
	if ( next === undefined ) return false;
	event.preventDefault();
	items[next].focus();
	return true;
};
