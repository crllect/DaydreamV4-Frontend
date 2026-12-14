import type { Browser } from "@browser/createBrowser";
import { GROUP_COLORS } from "@browser/tabs/model/tabTypes";
import { For } from "solid-js";

export const GroupEditor = ( props: { browser: Browser }) => {
	const {
		groupName,
		setGroupName,
		groupColor,
		setGroupColor,
		setMenu,
		saveGroup
	} = props.browser;

	return (
		<>
			<form class="group-form" onSubmit={ saveGroup }>
				<label for="group-name">
					Group name (optional)
				</label>
				<input
					id="group-name"
					placeholder="Optional group name"
					maxlength={ 40 }
					value={ groupName() }
					onInput={( event ) => setGroupName( event.currentTarget.value ) }
				/>
				<div class="color-picker">
					<For each={ GROUP_COLORS }>
						{
							( color ) => (
								<button
									type="button"
									aria-label={ `${color} group color` }
									aria-pressed={ groupColor() === color }
									class={ `color-choice color-${color}` }
									classList={
										{
											selected: groupColor() === color
										}
									}
									onClick={() => setGroupColor( color ) }
								>
									<span />
								</button>
							)
						}
					</For>
				</div>
				<div class="form-actions">
					<button
						type="button"
						onClick={() => setMenu( undefined ) }
					>
						Cancel
					</button>
					<button class="primary-button" type="submit">
						Save
					</button>
				</div>
			</form>
		</>
	);
};
