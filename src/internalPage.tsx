import { InternalPageHost } from "@browser/internalPages/InternalPageHost";
import { render } from "solid-js/web";

render(() => <InternalPageHost />, document.getElementById( "root" )! );
