import { PLACEHOLDER_PROFILE } from "@browser/profiles/profile";

export const ProfileMenu = () => (
	<div class="profile-summary">
		<span class="profile-avatar">
			{ PLACEHOLDER_PROFILE.initial }
		</span>
		<div class="profile-details">
			<span class="profile-name">
				{ PLACEHOLDER_PROFILE.name }
			</span>
			<span class="profile-email">
				{ PLACEHOLDER_PROFILE.email }
			</span>
		</div>
	</div>
);
