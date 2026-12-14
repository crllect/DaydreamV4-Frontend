import { readFile, readdir } from "node:fs/promises";
import { relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse as parseCss } from "postcss";
import { parse as parseScss } from "postcss-scss";
import selectorParser from "postcss-selector-parser";
import valueParser from "postcss-value-parser";

export const projectRoot = fileURLToPath( new URL( "../..", import.meta.url ) );

export const sourceFiles = async (
	directory = resolve( projectRoot, "src" )
) => {
	const entries = await readdir( directory, { withFileTypes: true });
	if ( entries.some(( entry ) => entry.name === ".git" ) ) return [];
	return ( await Promise.all(
		entries
			.filter(( entry ) =>
				entry.name !== "node_modules"
				&& ( entry.isDirectory() || entry.isFile() )
			)
			.map(( entry ) => {
				const path = resolve( directory, entry.name );
				return entry.isDirectory() ? sourceFiles( path ) : [ path ];
			})
	) )
		.flat()
		.toSorted(( first, second ) => first.localeCompare( second ) );
};

export const readStyles = async () =>
	Promise.all(
		( await sourceFiles() )
			.filter(( file ) => file.endsWith( ".scss" ) )
			.map( async ( file ) => ({
				file: relative( projectRoot, file ),
				source: await readFile( file, "utf8" )
			}))
	);

export const normalizeValue = ( value ) => {
	const parsed = valueParser( value );
	const withoutComments = ( nodes ) => {
		const content = nodes.filter(( node ) => node.type !== "comment" );
		return content
			.filter(( node, index ) =>
				node.type !== "space" || (
					index > 0
					&& index < content.length - 1
					&& ![ "space", "div" ].includes( content[index - 1].type )
					&& content[index + 1].type !== "div"
				)
			)
			.map(( node ) => {
				if ( node.nodes ) node.nodes = withoutComments( node.nodes );
				return node;
			});
	};
	parsed.nodes = withoutComments( parsed.nodes );
	parsed.walk(( node ) => {
		if ( node.type === "space" ) node.value = " ";
		if ( node.type === "div" ) node.before = node.after = "";
		if ( node.type === "function" ) node.before = node.after = "";
	});
	return valueParser.stringify( parsed.nodes ).trim();
};

const declarationKey = ( node ) =>
	`${node.prop}:${normalizeValue( node.value )}${node.important ? "!important" : ""}`;
const location = ( file, node ) => `${file}:${node.source.start.line}`;
const addOccurrence = ( map, key, value ) => {
	const existing = map.get( key );
	if ( existing ) existing.push( value );
	else map.set( key, [ value ]);
};

export const analyzeSources = (
	files,
	{ minimumBlock = 4, runLength = 6 } = {}
) => {
	const blocks = new Map();
	const runs = new Map();
	const filesMetrics = [];
	const violations = [];
	for ( const { file, source } of files ) {
		const root = parseScss( source, { from: file });
		let depth = 0;
		let important = 0;
		root.walkAtRules(( node ) => {
			if ([ "import", "extend" ].includes( node.name ) ) {
				violations.push(
					`${
						location( file, node )
					}: use explicit modules and mixins instead of @${node.name}`
				);
			}
			if (
				[ "use", "forward" ].includes( node.name )
				&& /\bas\s+\*/.test( normalizeValue( node.params ) )
			) {
				violations.push(
					`${location( file, node )}: shared members must be namespaced`
				);
			}
			if (
				node.name === "media"
				&& /\b(?:min-|max-)?(?:device-)?width\b/.test( node.params )
			) {
				violations.push(
					`${location( file, node )}: preserve the single desktop layout`
				);
			}
		});
		root.walkDecls(( node ) => {
			if ( node.important ) important++;
			if (
				[ "transition", "transition-property" ].includes( node.prop )
				&& valueParser( node.value ).nodes.some(( part ) =>
					part.type === "word" && part.value === "all"
				)
			) {
				violations.push(
					`${location( file, node )}: name transition properties instead of animating all`
				);
			}
		});
		const containers = [ root ];
		root.walk(( node ) => {
			if ( node.nodes ) containers.push( node );
		});
		for ( const container of containers ) {
			const declarations = new Set();
			const selectors = new Set();
			let sequence = [];
			const flush = () => {
				if ( sequence.length >= minimumBlock ) {
					addOccurrence(
						blocks,
						sequence.map( declarationKey ).join( ";" ),
						location( file, sequence[0])
					);
				}
				for (
					let index = 0;
					index <= sequence.length - runLength;
					index++
				) {
					const slice = sequence.slice( index, index + runLength );
					addOccurrence(
						runs,
						slice.map( declarationKey ).join( ";" ),
						location( file, slice[0])
					);
				}
				sequence = [];
			};
			for ( const node of container.nodes ) {
				if ( node.type === "comment" ) continue;
				if ( node.type === "decl" && !node.prop.startsWith( "$" ) ) {
					const key = declarationKey( node );
					if ( declarations.has( key ) ) {
						violations.push(
							`${location( file, node )}: duplicate declaration ${key}`
						);
					}
					declarations.add( key );
					sequence.push( node );
				} else {
					flush();
					declarations.clear();
				}
				if ( node.type === "rule" ) {
					const key = node.selector.trim();
					if ( selectors.has( key ) ) {
						violations.push(
							`${location( file, node )}: repeated selector ${key} in the same scope`
						);
					}
					selectors.add( key );
					let nesting = 1;
					for (
						let parent = node.parent;
						parent;
						parent = parent.parent
					) if ( parent.type === "rule" ) nesting++;
					depth = Math.max( depth, nesting );
				}
			}
			flush();
		}
		filesMetrics.push({
			file,
			lines: source.trimEnd().split( "\n" ).length,
			depth,
			important
		});
	}
	const repetitions = ( map ) =>
		[ ...map ].filter(([ , locations ]) => locations.length > 1 ).map((
			[ declarations, locations ]
		) => ({ declarations, locations }));
	return {
		files: filesMetrics,
		blocks: repetitions( blocks ),
		runs: repetitions( runs ),
		violations
	};
};

export const analyzeCss = ( css ) => {
	const root = parseCss( css );
	let selectors = 0;
	let maxSelectorNodes = 0;
	let maxSelectorLength = 0;
	root.walkRules(( rule ) => {
		if (
			rule.parent.type === "atrule"
			&& rule.parent.name.endsWith( "keyframes" )
		) return;
		selectorParser(( list ) => {
			for ( const selector of list.nodes ) {
				selectors++;
				let count = 0;
				selector.walk(( node ) => {
					if ( ![ "selector", "comment" ].includes( node.type ) ) {
						count++;
					}
				});
				maxSelectorNodes = Math.max( maxSelectorNodes, count );
				maxSelectorLength = Math.max(
					maxSelectorLength,
					selector.toString().length
				);
			}
		})
			.processSync( rule.selector );
	});
	return { root, selectors, maxSelectorNodes, maxSelectorLength };
};

export const sourceFailures = ( report, limits ) => [
	...report.violations,
	...report.files.flatMap(({ file, lines, depth, important }) => [
		...( lines > limits.lines
			? [
				`${file}: ${lines} lines exceeds ${limits.lines}; split by feature responsibility`
			]
			: [] ),
		...( depth > limits.ruleDepth
			? [ `${file}: rule nesting ${depth} exceeds ${limits.ruleDepth}` ]
			: [] ),
		...( important > ( limits.important[file] ?? 0 )
			? [
				`${file}: ${important} !important declarations exceeds ${
					limits.important[file] ?? 0
				}`
			]
			: [] )
	]),
	...[ ...report.blocks, ...report.runs ]
		.filter(({ locations }) => locations.length > limits.copies )
		.map(({ declarations, locations }) =>
			`${
				locations.join( ", " )
			}: ${locations.length} copies exceeds ${limits.copies}; share these declarations: ${declarations}`
		)
];
