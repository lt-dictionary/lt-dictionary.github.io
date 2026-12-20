// Written again rather than shared with the dictionary website's: this repository is built alone.

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escape(text: string): string {
	return text.replace(/[&<>"']/g, (char) => ENTITIES[char]);
}

export function absolute(baseUrl: string, path: string): string {
	return baseUrl.replace(/\/?$/, '/') + path.split('/').map(encodeURIComponent).join('/');
}

export const SITE_NAME = 'lt-dictionary';

export type PageOptions = {
	path: string;
	title: string;
	description: string;
	main: string;
	baseUrl?: string;
	/** Inline stylesheet instead of the shared file; for the not-found page, see notFoundPage. */
	inlineCss?: string;
	/** Extra elements at the end of `head`, already HTML. */
	head?: string;
	noindex?: boolean;
};

export function page({ path, title, description, main, baseUrl, inlineCss, head = '', noindex }: PageOptions): string {
	const style = inlineCss === undefined ? '<link rel="stylesheet" href="site.css">' : `<style>${inlineCss}</style>`;
	const canonical = baseUrl && !noindex ? `<link rel="canonical" href="${escape(absolute(baseUrl, path === 'index.html' ? '' : path))}">\n` : '';
	return `<!doctype html>
<html lang="lt">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title>
<meta name="description" content="${escape(description)}">
${noindex ? '<meta name="robots" content="noindex">\n' : ''}${canonical}${style}
${head}</head>
<body>
<a class="skip" href="#content">Pereiti prie turinio</a>
<main>
${main}
</main>
</body>
</html>
`;
}
