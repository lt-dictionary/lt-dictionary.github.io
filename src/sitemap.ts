import { absolute, escape } from './html';

/** The sitemaps.org protocol allows at most 50 000 addresses in one file. */
export const SITEMAP_LIMIT = 50_000;

const HEADER = '<?xml version="1.0" encoding="UTF-8"?>\n';
const NAMESPACE = 'http://www.sitemaps.org/schemas/sitemap/0.9';

function urlset(baseUrl: string, paths: string[]): string {
	return `${HEADER}<urlset xmlns="${NAMESPACE}">\n${paths.map((path) => `<url><loc>${escape(absolute(baseUrl, path))}</loc></url>\n`).join('')}</urlset>\n`;
}

/** `sitemap.xml`, or when there are too many pages, a sitemap index over `sitemap-<n>.xml` files. */
export function sitemapFiles(baseUrl: string, paths: string[], limit = SITEMAP_LIMIT): Map<string, string> {
	if (paths.length <= limit) return new Map([['sitemap.xml', urlset(baseUrl, paths)]]);
	const files = new Map<string, string>();
	const parts: string[] = [];
	for (let start = 0; start < paths.length; start += limit) {
		const name = `sitemap-${parts.length + 1}.xml`;
		parts.push(name);
		files.set(name, urlset(baseUrl, paths.slice(start, start + limit)));
	}
	files.set(
		'sitemap.xml',
		`${HEADER}<sitemapindex xmlns="${NAMESPACE}">\n${parts.map((name) => `<sitemap><loc>${escape(absolute(baseUrl, name))}</loc></sitemap>\n`).join('')}</sitemapindex>\n`
	);
	return files;
}

export function robotsTxt(baseUrl?: string): string {
	return `User-agent: *\nAllow: /\n${baseUrl ? `\nSitemap: ${absolute(baseUrl, 'sitemap.xml')}\n` : ''}`;
}
