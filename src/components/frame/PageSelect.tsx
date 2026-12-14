import ChevronDown from "lucide-solid/icons/chevron-down";
import type { JSX } from "solid-js";

export const PageSelect = (
	props: JSX.SelectHTMLAttributes<HTMLSelectElement>
) => (
	<span class="page-select">
		<select { ...props } />
		<ChevronDown size={ 14 } aria-hidden="true" />
	</span>
);
