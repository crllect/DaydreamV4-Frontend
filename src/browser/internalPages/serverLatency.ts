export type ServerLatency =
	| { status: "checking" }
	| { status: "available"; milliseconds: number }
	| { status: "unavailable" };
