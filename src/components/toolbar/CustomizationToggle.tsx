import type { JSX } from "solid-js";

export const CustomizationToggle = ( props: {
	label: string;
	icon?: JSX.Element;
	checked: boolean;
	disabled?: boolean;
	onChange: ( checked: boolean ) => void;
}) => (
	<label
		class="customization-row"
		classList={{ disabled: props.disabled }}
	>
		{ props.icon }
		<span>
			{ props.label }
		</span>
		<input
			type="checkbox"
			checked={ props.checked }
			disabled={ props.disabled }
			onChange={( event ) => props.onChange( event.currentTarget.checked ) }
		/>
		<span class="customization-toggle toggle-switch" aria-hidden="true">
			<span class="switch-thumb" />
		</span>
	</label>
);
