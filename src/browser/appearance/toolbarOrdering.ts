export const moveToolbarItem = <T extends string>(
	order: T[],
	action: T,
	index: number,
	canMove: ( action: T ) => boolean = () => true
) => {
	if ( !canMove( action ) ) return order;

	const movable = order.filter( canMove );
	movable.splice( movable.indexOf( action ), 1 );
	movable.splice( index, 0, action );
	let position = 0;

	return order.map(( item ) => canMove( item ) ? movable[position++] : item );
};
