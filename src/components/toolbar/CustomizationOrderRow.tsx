import ArrowDown from "lucide-solid/icons/arrow-down";
import ArrowUp from "lucide-solid/icons/arrow-up";
import GripVertical from "lucide-solid/icons/grip-vertical";
import type { JSX } from "solid-js";
import { IconButton } from "../IconButton";
import { CustomizationToggle } from "./CustomizationToggle";

export const CustomizationOrderRow = ( props: {
	label: string;
	icon: JSX.Element;
	checked: boolean;
	index: number;
	count: number;
	reorderDisabled?: boolean;
	onChange: ( checked: boolean ) => void;
	move: ( index: number ) => void;
	onPointerDown: ( event: PointerEvent ) => void;
}) => (
	<div
		class="customization-tool"
		classList={{ "reorder-disabled": props.reorderDisabled }}
		onPointerDown={
			( event ) => {
				if ( !props.reorderDisabled ) props.onPointerDown( event );
			}
		}
	>
		<GripVertical size={ 14 } class="tool-grip" />
		<CustomizationToggle
			label={ props.label }
			icon={ props.icon }
			checked={ props.checked }
			onChange={ props.onChange }
		/>
		<div class="tool-order">
			<IconButton
				title={ `Move ${props.label} up` }
				disabled={ props.reorderDisabled || props.index === 0 }
				onClick={() => props.move( props.index - 1 ) }
			>
				<ArrowUp size={ 12 } />
			</IconButton>
			<IconButton
				title={ `Move ${props.label} down` }
				disabled={
					props.reorderDisabled
						|| props.index === props.count - 1
				}
				onClick={() => props.move( props.index + 1 ) }
			>
				<ArrowDown size={ 12 } />
			</IconButton>
		</div>
	</div>
);
