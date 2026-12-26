/**
 * Versions of the site's stylesheets, scripts and font files: every page references them with `?v=` and the start of
 * their content's hash, so a browser fetches a changed file at once instead of taking it from its cache,
 * while the file keeps its path for pages cached from an earlier deployment.
 */
import { createHash } from 'node:crypto';
import { posix } from 'node:path';

import { type SiteFiles } from './write';

/** The attributes of a page whose values name a file: stylesheets and fonts in `href`, scripts in `src` and the practice page's view scripts in `data-view-*`. */
const REFERENCE = /(\s(?:href|src|data-view-[a-z-]+)=")([^"]*)"/g;

export const isAsset = (path: string) => /\.(css|js|woff2)$/.test(path);

/** The first 8 hexadecimal characters of the SHA-256 of `content`. */
export function assetVersion(content: string | Uint8Array): string {
	return createHash('sha256').update(content).digest('hex').slice(0, 8);
}

/**
 * The site path a reference of the page at `page` names: relative values against the page's folder,
 * root-absolute ones against the site root. Undefined for a value with a scheme, a query or a fragment,
 * and for one that leads out of the site.
 */
export function resolveReference(page: string, value: string): string | undefined {
	if (value === '' || value.startsWith('//') || /^[a-z][a-z0-9+.-]*:/i.test(value) || /[?#]/.test(value)) return undefined;
	const path = value.startsWith('/') ? posix.normalize(value.slice(1)) : posix.normalize(posix.join(posix.dirname(page), value));
	return path === '.' || path.startsWith('../') ? undefined : path;
}

/** The value of every `href`, `src` and `data-view-*` attribute of a page, in order. */
export function assetReferences(html: string): string[] {
	return [...html.matchAll(REFERENCE)].map((match) => match[2]);
}

/** Every page of `files` with `?v=<version>` added to each reference to a stylesheet, script or font of `files`; other files as they are. */
export function versionAssets(files: SiteFiles): SiteFiles {
	const versions = new Map<string, string>();
	for (const [path, content] of files) if (isAsset(path)) versions.set(path, assetVersion(content));

	const versioned: SiteFiles = new Map();
	for (const [path, content] of files) {
		if (!path.endsWith('.html') || typeof content !== 'string') {
			versioned.set(path, content);
			continue;
		}
		versioned.set(
			path,
			content.replace(REFERENCE, (match, start: string, value: string) => {
				const target = resolveReference(path, value);
				const version = target === undefined ? undefined : versions.get(target);
				return version === undefined ? match : `${start}${value}?v=${version}"`;
			})
		);
	}
	return versioned;
}
