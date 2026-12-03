import { absolute, html, page, SITE_NAME } from '../html';

/**
 * GitHub Pages serves this file's content at whatever address was missing, at any depth, so
 * relative links on it would resolve against that address. The stylesheet is therefore inline,
 * and the link to the index is absolute when the build knows the site's address.
 */
export function notFoundPage(css: string, baseUrl?: string): string {
	const index = baseUrl ? absolute(baseUrl, 'index.html') : 'index.html';
	return page({
		path: '404.html',
		title: `Page not found – ${SITE_NAME}`,
		description: 'No page exists at this address.',
		inlineCss: css,
		noindex: true,
		main: html`<h1 id="content" tabindex="-1">Page not found</h1>
<p>No page exists at this address. The word may have been renamed or the address mistyped.</p>
<p><a href="${index}">Go to the index of the ${SITE_NAME}</a></p>
`
	});
}
