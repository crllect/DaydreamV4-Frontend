let root: Document | ShadowRoot | undefined;
let body: HTMLElement | undefined;

export const uiRoot = () => root ?? document;
export const uiBody = () => body ?? document.body;
export const uiThemeRoots = () =>
	root instanceof ShadowRoot
		? [ document.documentElement, root.host as HTMLElement ]
		: [ document.documentElement ];
export const uiActiveElement = () => uiRoot().activeElement;

const styles = new Map<string, CSSStyleSheet>();
const registeredProperties = new Set<string>();

export const installUiStyles = ( name: string, css: string ) => {
	const target = uiRoot();
	let sheet = styles.get( name );
	if ( !sheet ) {
		sheet = new CSSStyleSheet();
		styles.set( name, sheet );
		target.adoptedStyleSheets = [ ...target.adoptedStyleSheets, sheet ];
	}
	sheet.replaceSync(
		target instanceof ShadowRoot
			? css.replace(
				/:root((?:\[[^\]]+\])*)/g,
				( _, attributes: string ) => attributes ? `:host(${attributes})` : ":host"
			)
			: css
	);
	if ( target instanceof ShadowRoot ) {
		// Shadow styles do not register @property rules with the document.
		for ( const rule of sheet.cssRules ) {
			if (
				!( rule instanceof CSSPropertyRule )
				|| registeredProperties.has( rule.name )
			) continue;
			try {
				CSS.registerProperty({
					name: rule.name,
					syntax: rule.syntax,
					inherits: rule.inherits,
					initialValue: rule.initialValue ?? undefined
				});
			} catch ( error ) {
				if (
					!( error instanceof DOMException )
					|| error.name !== "InvalidModificationError"
				) throw error;
			}
			registeredProperties.add( rule.name );
		}
	}
};

export const setUiRoot = ( shadow: ShadowRoot, content: HTMLElement ) => {
	if ( root ) {
		throw new Error( "Browser root is already mounted" );
	}
	root = shadow;
	body = content;
};
