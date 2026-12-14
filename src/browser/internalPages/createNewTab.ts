import { createSignal, onCleanup, onMount } from "solid-js";

export const createNewTab = () => {
	const [ now, setNow ] = createSignal( new Date() );
	const timeFormatter = new Intl.DateTimeFormat( "en-US", {
		hour: "numeric",
		minute: "2-digit",
		hour12: true
	});
	const dateFormatter = new Intl.DateTimeFormat( undefined, {
		weekday: "long",
		month: "long",
		day: "numeric"
	});

	onMount(() => {
		const update = () => setNow( new Date() );
		const timer = setInterval( update, 1000 );
		document.addEventListener( "visibilitychange", update );
		onCleanup(() => {
			clearInterval( timer );
			document.removeEventListener( "visibilitychange", update );
		});
	});

	return {
		newTabTime: () => timeFormatter.format( now() ).replace( /\s*[AP]M$/, "" ),
		newTabDate: () => dateFormatter.format( now() ),
		newTabPeriod: () => now().getHours() >= 12 ? "PM" : "AM"
	};
};
