import { createEffect, onCleanup } from "solid-js";
import type { BrowserStore } from "../createBrowserStore";

export const createTabScrolling = ( store: BrowserStore ) => {
	const {
		groups,
		activeId,
		vertical,
		compactSidebar,
		closeAnchor,
		closeOffset,
		closeScrollEnd,
		setScrollEdges,
		tabElements,
		tabStripLayout,
		refs
	} = store;
	let revealFrame = 0;
	let edgeFrame = 0;
	createEffect(() => {
		const id = activeId();
		vertical();
		cancelAnimationFrame( revealFrame );
		revealFrame = requestAnimationFrame(() =>
			tabElements
				.get( id )
				?.scrollIntoView({ block: "nearest", inline: "nearest" })
		);
	});

	const updateScrollEdges = () => {
		const list = refs.tabList;

		if ( !list ) return;

		const position = vertical() ? list.scrollTop : list.scrollLeft;
		const extent = vertical()
			? list.scrollHeight - list.clientHeight
			: list.scrollWidth - list.clientWidth;
		const start = extent > 1 && Math.abs( position ) > 1;
		const end = extent > 1 && Math.abs( extent - position ) > 1;
		setScrollEdges(( previous ) =>
			previous.start === start && previous.end === end ? previous : { start, end }
		);
	};

	const scheduleScrollEdges = () => {
		if ( edgeFrame ) return;

		edgeFrame = requestAnimationFrame(() => {
			edgeFrame = 0;
			updateScrollEdges();
		});
	};

	createEffect(() => {
		tabStripLayout();
		groups();
		vertical();
		compactSidebar();
		closeAnchor();
		closeOffset();
		closeScrollEnd();
		scheduleScrollEdges();
	});
	onCleanup(() => {
		cancelAnimationFrame( revealFrame );
		cancelAnimationFrame( edgeFrame );
	});

	return scheduleScrollEdges;
};
