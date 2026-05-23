// Minimum surface needed to drag in the full zod + MCP SDK graph that a real
// widget would. Just instantiating App is enough — its constructor runs the
// MCP SDK's Protocol class, which imports types.js, which does
// `import * as z from 'zod/v4'`.
import { App, PostMessageTransport } from "@modelcontextprotocol/ext-apps";

const app = new App({ name: "repro", version: "0.0.0" });
const transport = new PostMessageTransport();

// Reference the variables so esbuild/Rollup doesn't drop them entirely.
document.body.textContent = `app=${app.constructor.name} transport=${transport.constructor.name}`;
