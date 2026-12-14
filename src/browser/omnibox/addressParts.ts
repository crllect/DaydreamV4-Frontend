export const getAddressParts = ( value: string ) => {
	const match = /^([a-z][a-z\d+.-]*:\/\/(?:[^/?#]*@)?)(\[[^\]]+\]|[^:/?#]+)(.*)$/i.exec(
		value
	);
	if ( match ) {
		return { prefix: match[1], host: match[2], suffix: match[3]};
	}
	const prefix = value.match( /^[a-z][a-z\d+.-]*:(?:\/\/)?/i )?.[0] ?? "";
	return { prefix, host: value.slice( prefix.length ), suffix: "" };
};
