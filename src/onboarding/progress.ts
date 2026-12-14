import { type RecommendedExtensionId, recommendedExtensions } from "./recommendedExtensions";

const storageKey = "daydream:onboarding:v2";
const statuses = [ "dismissed", "in-progress", "completed" ] as const;
type OnboardingStatus = (typeof statuses)[number];
type OnboardingProgress = {
	status?: OnboardingStatus;
	extensions: RecommendedExtensionId[];
};

const readOnboarding = (): OnboardingProgress => {
	try {
		const saved: unknown = JSON.parse(
			localStorage.getItem( storageKey ) ?? "null"
		);
		if ( saved && typeof saved === "object" ) {
			const status = "status" in saved
				? statuses.find(( status ) => status === saved.status )
				: undefined;
			const extensions = "extensions" in saved && Array
					.isArray( saved.extensions )
				? saved.extensions
				: [];
			return {
				status,
				extensions: recommendedExtensions
					.filter(( extension ) =>
						extensions.includes( extension.id )
					)
					.map(( extension ) => extension.id )
			};
		}
	} catch {}
	return { extensions: [] };
};

const writeOnboarding = ( progress: OnboardingProgress ) => {
	try {
		localStorage.setItem( storageKey, JSON.stringify( progress ) );
		return true;
	} catch {
		return false;
	}
};

export const hasSeenOnboarding = () => !!readOnboarding().status;

export const saveOnboarding = ( status: "dismissed" | "completed" ) =>
	writeOnboarding({ ...readOnboarding(), status });

export const readExtensionChoices = () => readOnboarding().extensions;

export const saveExtensionChoices = ( extensions: RecommendedExtensionId[] ) =>
	writeOnboarding({ ...readOnboarding(), extensions });
