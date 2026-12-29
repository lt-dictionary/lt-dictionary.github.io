/**
 * Serves the built site the way GitHub Pages serves it: a file as it is, a folder by its index.html
 * (an address of a folder without its slash is sent to the address with it), and any missing address
 * with the root's 404.html and status 404. Files are read on every request and sent with
 * `cache-control: no-store`, so a rebuild shows on the next reload without restarting the server.
 *
 * Usage: node checks/server.mjs <built site folder> <port>   (the checks, make dev)
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';

const TYPES = {
	'.html': 'text/html; charset=utf-8',
	'.css': 'text/css; charset=utf-8',
	'.js': 'text/javascript; charset=utf-8',
	'.json': 'application/json; charset=utf-8',
	'.webmanifest': 'application/manifest+json',
	'.xml': 'application/xml; charset=utf-8',
	'.txt': 'text/plain; charset=utf-8',
	'.svg': 'image/svg+xml',
	'.ico': 'image/x-icon',
	'.png': 'image/png',
	'.woff2': 'font/woff2'
};

const [dirArg, portArg] = process.argv.slice(2);
const root = resolve(dirArg ?? 'dist');
const port = Number(portArg ?? 4173);

createServer((request, response) => {
	const pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
	const file = normalize(join(root, pathname));
	const inside = file === root || file.startsWith(root + sep);
	if (inside && existsSync(file) && statSync(file).isDirectory() && !pathname.endsWith('/')) {
		response.writeHead(301, { location: `${pathname}/` });
		response.end();
		return;
	}
	const served = inside && existsSync(file) && statSync(file).isDirectory() ? join(file, 'index.html') : file;
	if (!inside || !existsSync(served)) {
		response.writeHead(404, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' });
		response.end(readFileSync(join(root, '404.html')));
		return;
	}
	response.writeHead(200, { 'content-type': TYPES[extname(served)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
	response.end(readFileSync(served));
}).listen(port, '0.0.0.0', () => console.log(`Serving ${root} at http://localhost:${port}/`));
