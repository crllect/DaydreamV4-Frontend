import { For, createSignal } from "solid-js";
import bitwarden from "./assets/bitwarden.png";
import darkReader from "./assets/dark-reader.png";
import ublockOriginLite from "./assets/ublock-origin-lite.png";
import { readExtensionChoices, saveExtensionChoices } from "./progress";
import { type RecommendedExtensionId, recommendedExtensions } from "./recommendedExtensions";

const extensionIcons = { bitwarden, darkReader, ublockOriginLite };

export const ExtensionRecommendations = () => {
	const [ selected, setSelected ] = createSignal( readExtensionChoices() );
	const [ saveFailed, setSaveFailed ] = createSignal( false );
	const choose = ( id: RecommendedExtensionId, checked: boolean ) => {
		const next = checked
			? [ ...selected(), id ]
			: selected().filter(( choice ) => choice !== id );
		setSelected( next );
		setSaveFailed( !saveExtensionChoices( next ) );
	};
	return (
		<section
			class="onboarding-extensions"
			aria-labelledby="onboarding-extensions-title"
		>
			<h3 class="popover-heading" id="onboarding-extensions-title">
				Recommended Chrome extensions
			</h3>
			<ul>
				<For each={ recommendedExtensions }>
					{
						( extension ) => (
							<li>
								<label class="onboarding-extension">
									<img
										class="onboarding-extension-icon"
										src={ extensionIcons[extension.icon]}
										alt=""
										width="28"
										height="28"
									/>
									<span class="onboarding-extension-copy">
										<strong>
											{ extension.name }
										</strong>
										<span>
											{ extension.description }
										</span>
									</span>
									<input
										type="checkbox"
										aria-label={ extension.name }
										checked={
											selected().includes(
												extension.id
											)
										}
										onChange={
											( event ) =>
												choose(
													extension.id,
													event.currentTarget.checked
												)
										}
									/>
									<span class="toggle-switch" aria-hidden="true">
										<span class="switch-thumb" />
									</span>
								</label>
							</li>
						)
					}
				</For>
			</ul>
			<p class="onboarding-extension-status" role="status">
				{
					saveFailed()
						? "Couldn't save your picks on this device. You can still continue."
						: selected().length > 0
						? `${selected().length} selected - Saved for later`
						: "Optional"
				}
			</p>
		</section>
	);
};
