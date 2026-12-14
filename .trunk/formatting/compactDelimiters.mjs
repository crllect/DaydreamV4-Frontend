import { parse } from "@babel/parser";

const opening = new Set([ "(", "[", "{", "${" ]);
const closing = new Set([ ")", "]", "}" ]);

export const compactDelimiters = ( source, extension = "tsx" ) => {
	const ast = parse( source, {
		sourceType: "unambiguous",
		plugins: extension.endsWith( "x" ) ? [ "typescript", "jsx" ] : [ "typescript" ],
		allowUndeclaredExports: true,
		tokens: true
	});
	if (
		ast.comments.some(( comment ) => comment.value.trim() === "dprint-ignore-file" )
	) return source;

	const ignored = [];
	const containers = [];
	const preserveBefore = new Set();
	const preserveAfter = new Set();
	const collectNodes = ( node ) => {
		if ( !node || typeof node !== "object" ) return;
		if (
			node.leadingComments?.some(( comment ) => comment.value.trim() === "dprint-ignore" )
		) {
			ignored.push([ node.start, node.end ]);
			return;
		}
		if ( node.type === "JSXExpressionContainer" ) containers.push( node );
		if (
			[ "CallExpression", "OptionalCallExpression", "NewExpression" ]
				.includes( node.type )
		) preserveAfter.add( node.end );
		if ( node.computed && node.key ) {
			const bracket = ast.tokens.findLast(( token ) =>
				token.type.label === "["
				&& token.start >= node.start
				&& token.end <= node.key.start
			);
			if ( bracket ) preserveBefore.add( bracket.start );
		}
		let headerStart = node.start;
		let headerEnd;
		switch ( node.type ) {
			case "IfStatement":
				headerEnd = node.consequent.start;
				break;
			case "ForStatement":
			case "ForInStatement":
			case "ForOfStatement":
			case "WhileStatement":
			case "WithStatement":
			case "CatchClause":
				headerEnd = node.body.start;
				break;
			case "SwitchStatement":
				headerEnd = ast
					.tokens
					.find(( token ) =>
						token.start >= node.discriminant.end
						&& token.type.label === "{"
					)
					?.start;
				break;
			case "DoWhileStatement":
				headerStart = node.body.end;
				headerEnd = node.end;
				break;
		}
		if ( headerEnd !== undefined ) {
			const header = ast.tokens.filter(( token ) =>
				token.start >= headerStart && token.end <= headerEnd
			);
			const last = header.findLast(( token ) => token.type.label === ")" );
			if ( last ) preserveBefore.add( last.start );
		}
		for ( const [ key, value ] of Object.entries( node ) ) {
			if (
				[
					"tokens",
					"comments",
					"leadingComments",
					"trailingComments",
					"innerComments",
					"loc"
				]
					.includes( key )
			) continue;
			if ( Array.isArray( value ) ) value.forEach( collectNodes );
			else if ( value && typeof value === "object" && "type" in value ) {
				collectNodes( value );
			}
		}
	};
	collectNodes( ast.program );
	const overlaps = ( start, end, range ) => start < range.end && end > range.start;
	const tokenIndex = new Map(
		ast.tokens.map(( token, index ) => [ token.start, index ])
	);
	const multiline = containers
		.filter(( node ) =>
			node.loc.start.line !== node.loc.end.line
			&& !ignored.some(([ start, end ]) => overlaps( start, end, node ) )
		)
		.map(( node ) => {
			const first = ast.tokens[tokenIndex.get( node.start ) + 1];
			const last = ast.tokens[tokenIndex.get( node.end - 1 ) - 1];
			const lineStart = source.lastIndexOf( "\n", node.start ) + 1;
			return {
				...node,
				first,
				last,
				indent: source
					.slice( lineStart, node.start )
					.match( /^[\t ]*/ )[0],
				shift: first.loc.start.line === node.loc.start.line ? 1 : 0
			};
		})
		.filter(( node ) => node.first.start < node.last.end );
	const edits = [];
	for ( const node of multiline ) {
		const depth = multiline
			.filter(( parent ) => parent.start < node.start && parent.end > node.end )
			.reduce(( depth, parent ) => depth + parent.shift, 0 );
		const indent = node.indent + "\t".repeat( depth );
		edits.push(
			{
				start: node.start + 1,
				end: node.first.start,
				text: `\n${indent}\t`
			},
			{ start: node.last.end, end: node.end - 1, text: `\n${indent}` }
		);
	}
	for ( const match of source.matchAll( /\n([\t ]*)/g ) ) {
		const start = match.index + 1;
		const end = start + match[1].length;
		if ( end === source.length || /[\r\n]/.test( source[end]) ) continue;
		const depth = multiline
			.filter(( node ) => start > node.first.start && start < node.last.end )
			.reduce(( depth, node ) => depth + node.shift, 0 );
		if (
			!depth || edits.some(( edit ) => overlaps( start, end, edit ) )
		) {
			continue;
		}
		if (
			ast.tokens.some(( token ) =>
				token.start < start
				&& token.end >= start
				&& [ "string", "template", "regexp", "CommentBlock" ].includes(
					token.type.label ?? token.type
				)
			)
		) continue;
		edits.push({ start, end, text: "\t".repeat( depth ) + match[1]});
	}

	for ( let index = 1; index < ast.tokens.length; index++ ) {
		const previous = ast.tokens[index - 1];
		const current = ast.tokens[index];
		const left = previous.type.label;
		const right = current.type.label;
		if ( left === "]" && ast.tokens[index - 2]?.type.label === "[" ) {
			continue;
		}
		if (
			preserveAfter.has( previous.end )
			|| preserveBefore.has( current.start )
		) continue;
		if (
			!( opening.has( left ) && opening.has( right ) || closing
						.has( left ) && closing.has( right ) )
		) continue;
		if ( !/^[\t ]+$/.test( source.slice( previous.end, current.start ) ) ) {
			continue;
		}
		if (
			ignored.some(([ start, end ]) => previous.end >= start && current.start <= end )
		) continue;
		if (
			edits.some(( edit ) => overlaps( previous.end, current.start, edit ) )
		) continue;
		edits.push({ start: previous.end, end: current.start, text: "" });
	}
	let result = "";
	let offset = 0;
	for (
		const edit of edits.toSorted(( left, right ) => left.start - right.start )
	) {
		result += source.slice( offset, edit.start ) + edit.text;
		offset = edit.end;
	}
	return result + source.slice( offset );
};

if ( import.meta.main ) {
	process.stdout.write(
		compactDelimiters( await Bun.stdin.text(), process.argv[2])
	);
}
