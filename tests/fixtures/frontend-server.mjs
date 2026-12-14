import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';

// Only this explicit HTML fixture is synthesized; other URLs use normal Vite serving.
export async function startFrontendFixture({ base = '/', plugins = [] } = {}) {
	const server = await createServer({
		root: fileURLToPath(new URL('../..', import.meta.url)), base,
		optimizeDeps: { noDiscovery: true, include: [] },
		server: { host: '127.0.0.1', port: 0, watch: null, hmr: false },
		plugins: [...plugins, { name: 'frontend-fixture', configureServer(vite) {
			vite.middlewares.use((req, res, next) => {
				if (req.url?.split('?')[0] !== `${base}internal-frame-test.html`) return next();
				res.setHeader('Content-Type', 'text/html');
				res.end('<!doctype html><html><head><title>Internal frame fixture</title></head><body></body></html>');
			});
		} }],
	});
	await server.listen();
	return { url: `http://127.0.0.1:${server.httpServer.address().port}${base}`, close: () => server.close() };
}
