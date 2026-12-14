import type { CustomizationSectionId } from "@browser/appearance/customizationPreferences";
import ChevronDown from "lucide-solid/icons/chevron-down";
import type { JSX } from "solid-js";

export const CustomizationSection = ( props: {
	id: CustomizationSectionId;
	title: string;
	collapsed: boolean;
	disabled: boolean;
	toggle: () => void;
	headerAction?: JSX.Element;
	children: JSX.Element;
}) => (
	<section
		class="customization-section"
		data-section={ props.id }
	>
		<header class="customization-section-heading">
			<h3 id={ `customization-${props.id}-heading` }>
				<button
					type="button"
					class="section-toggle"
					aria-description={ `${props.collapsed ? "Expand" : "Collapse"} ${props.title}` }
					aria-expanded={ !props.collapsed }
					aria-controls={ `customization-${props.id}-content` }
					disabled={ props.disabled }
					onClick={ props.toggle }
				>
					<ChevronDown
						size={ 16 }
						classList={{ collapsed: props.collapsed }}
					/>
					{ props.title }
				</button>
			</h3>
			{ props.headerAction }
		</header>
		<div
			id={ `customization-${props.id}-content` }
			class="customization-section-content"
			hidden={ props.collapsed }
		>
			{ props.children }
		</div>
	</section>
);
