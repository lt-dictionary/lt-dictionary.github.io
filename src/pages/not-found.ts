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
		title: `Puslapis nerastas – ${SITE_NAME}`,
		description: 'Šiuo adresu puslapio nėra.',
		inlineCss: css,
		noindex: true,
		main: html`<h1 id="content" tabindex="-1">Puslapis nerastas</h1>
<p>Šiuo adresu puslapio nėra. Galbūt žodis pervadintas arba adresas parašytas su klaida.</p>
<p><a href="${index}">Eiti į žodyno rodyklę</a></p>
`
	});
}
