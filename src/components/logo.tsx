import { activeTheme } from "@browser/appearance/themes";
import { Dynamic } from "solid-js/web";
import { LogoM } from "./m";

export const Logo = ( props: { size?: number }) => (
	<svg
		xmlns="http://www.w3.org/2000/svg"
		width={ props.size ?? 16 }
		height={ props.size ?? 16 }
		viewBox="0 0 24 24"
		fill="currentColor"
		aria-hidden="true"
	>
		<path
			d={
				`
				M 5.2 5.84
				A 4.62 4.62 0 0 1 12.27 3.06
				L 20.51 8.57
				A 4.62 4.62 0 0 1 21.21 15.68
				C 18.2 18.69 14.52 20.93 12.04 22.09
				Q 11.66 22.27 11.92 21.93
				C 14.29 19.05 17.28 14.63 18.72 13.19
				A 1.1 1.1 0 0 0 18.55 11.5
				L 10.31 5.99
				A 1.1 1.1 0 0 0 8.63 6.65
				L 6.56 15.44
				A 1.1 1.1 0 0 0 7.96 16.74
				C 10.48 15.92 13.73 14.39 15.6 13.64
				A 0.31 0.31 0 0 1 15.95 14.11
				C 14.11 16.85 11.7 19.24 9.02 20.09
				A 4.62 4.62 0 0 1 3.13 14.63
				Z
			`
			}
		/>
	</svg>
);

const customIcons = { daydream: Logo, m: LogoM } as const;

export const ThemeLogo = ( props: { size?: number }) => (
	<Dynamic
		component={ customIcons[activeTheme().customIcon ?? "daydream"]}
		size={ props.size }
	/>
);
