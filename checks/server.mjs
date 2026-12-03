/**
 * Serves the built site under a subpath and answers a missing file with 404.html and status
 * 404, the way a GitHub Pages project site does, so the checks catch links that only work at
 * a domain root.
 *
 * Usage: node checks/server.mjs <built site folder> <port>
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';

export const BASE_PATH = '/repository/';

const TYPES = {
	'.html': 'text/html; charset=utf-8',
	'.css': 'text/css; charset=utf-8',
	'.js': 'text/javascript; charset=utf-8',
	'.xml': 'application/xml; charset=utf-8',
	'.txt': 'text/plain; charset=utf-8'
};

const [dirArg, portArg] = process.argv.slice(2);
const root = resolve(dirArg ?? 'dist');
const port = Number(portArg ?? 4173);

createServer((request, response) => {
	const pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
	let file = pathname.startsWith(BASE_PATH) ? normalize(join(root, pathname.slice(BASE_PATH.length))) : null;
	if (file && existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
	if (!file || !file.startsWith(root) || !existsSync(file)) {
		response.writeHead(404, { 'content-type': TYPES['.html'] });
		response.end(readFileSync(join(root, '404.html')));
		return;
	}
	response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
	response.end(readFileSync(file));
}).listen(port, () => console.log(`Serving ${root} at http://localhost:${port}${BASE_PATH}`));
