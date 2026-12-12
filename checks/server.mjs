/**
 * Serves the built portal at the root, the way GitHub Pages serves lt-dictionary.github.io, with a
 * stand-in for the dictionary website at zodynas/: the sample index and a small page for every
 * other address there, and a stand-in for the practice app at practice/. A missing file gets
 * 404.html with status 404.
 *
 * Usage: node checks/server.mjs <built portal folder> <port>
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';

const TYPES = {
	'.html': 'text/html; charset=utf-8',
	'.css': 'text/css; charset=utf-8',
	'.js': 'text/javascript; charset=utf-8',
	'.json': 'application/json; charset=utf-8',
	'.xml': 'application/xml; charset=utf-8',
	'.txt': 'text/plain; charset=utf-8'
};

const [dirArg, portArg] = process.argv.slice(2);
const root = resolve(dirArg ?? 'dist');
const port = Number(portArg ?? 4175);
const sampleIndex = resolve(import.meta.dirname, '../tests/fixtures/paieska.json');

createServer((request, response) => {
	const pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
	if (pathname === '/zodynas/paieska.json') {
		response.writeHead(200, { 'content-type': TYPES['.json'] });
		response.end(readFileSync(sampleIndex));
		return;
	}
	if (pathname.startsWith('/zodynas/')) {
		response.writeHead(200, { 'content-type': TYPES['.html'] });
		response.end(`<!doctype html><html lang="lt"><title>Žodynas</title><h1>Žodyno puslapis ${pathname.slice('/zodynas/'.length)}</h1></html>`);
		return;
	}
	if (pathname.startsWith('/practice/')) {
		response.writeHead(200, { 'content-type': TYPES['.html'] });
		response.end(`<!doctype html><html lang="lt"><title>Pratybos</title><h1>Pratybų puslapis ${pathname.slice('/practice/'.length)}</h1></html>`);
		return;
	}
	let file = normalize(join(root, pathname));
	if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
	if (!file.startsWith(root) || !existsSync(file)) {
		response.writeHead(404, { 'content-type': TYPES['.html'] });
		response.end(readFileSync(join(root, '404.html')));
		return;
	}
	response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
	response.end(readFileSync(file));
}).listen(port, () => console.log(`Serving ${root} at http://localhost:${port}/`));
