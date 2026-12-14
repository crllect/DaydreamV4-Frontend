import { createBrowserTheme } from "@browser/appearance/createBrowserTheme";
import { createBrowserPreview } from "@browser/shared/createBrowserPreview";
import { BrowserShell } from "@components/BrowserShell";
import { NewTabPage } from "@components/frame/NewTabPage";
import { Show } from "solid-js";

export const StartupBrowser = (
	props: { error: string; onRetry: () => void }
) => {
	const preview = createBrowserPreview();
	createBrowserTheme( preview.browser );
	return (
		<div
			class="startup-browser"
			role="region"
			aria-label="Browser startup"
			aria-busy={ !props.error }
		>
			<div inert aria-hidden="true">
				<BrowserShell browser={ preview.browser }>
					<div class="workspace">
						<div class="page-area">
							<div class="page-panes">
								<div class="page-pane focused-pane">
									<div class="pane-surface">
										<NewTabPage
											browser={ preview.pageController }
											onNavigate={() => {}}
										/>
									</div>
								</div>
							</div>
						</div>
					</div>
				</BrowserShell>
			</div>
			<Show when={ props.error }>
				<div class="startup-error" role="alert">
					<h2>
						Couldn’t open your browser
					</h2>
					<p>
						{ props.error }
					</p>
					<button type="button" onClick={ props.onRetry }>
						Retry
					</button>
				</div>
			</Show>
		</div>
	);
};
