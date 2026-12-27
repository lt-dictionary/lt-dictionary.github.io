import { describe, expect, test } from 'vitest';

import { menu, menuHead, THEME_SCRIPT, themeChoice } from '../../shared/menu';

const TOPICS = Array.from({ length: 20 }, (_, i) => ({ name: i === 0 ? 'Spalvos' : `Tema ${i}`, path: `zodynas/categories/topic/t${i}.html` }));

const hrefs = (html: string) => [...html.matchAll(/ (?:href|src)="([^"]*)"/g)].map((m) => m[1]);

describe('the menu bar', () => {
	test('is one navigation landmark named Svetainės meniu, a disclosure navigation without ARIA menu roles', () => {
		const html = menu('', TOPICS);
		expect(html.match(/<nav/g)).toHaveLength(1);
		expect(html).toContain('<nav class="menu" aria-label="Svetainės meniu">');
		expect(html).not.toContain('role="menu');
	});

	test('from the home page, links lead into the site from its root', () => {
		const html = menu('', TOPICS);
		expect(hrefs(html)).toEqual([
			'./',
			'logo.svg',
			...TOPICS.map((topic) => topic.path),
			'zodynas/cases.html',
			'zodynas/conjugation.html',
			'zodynas/diminutives.html',
			'practice/',
			'practice/#/decks'
		]);
	});

	test('one and two folders down, every link climbs to the root first', () => {
		for (const root of ['../', '../../']) for (const href of hrefs(menu(root, TOPICS))) expect(href.startsWith(root), href).toBe(true);
	});

	test('on the not-found page, links are root-absolute', () => {
		for (const href of hrefs(menu('/', TOPICS))) expect(href.startsWith('/'), href).toBe(true);
	});

	test('lists Žodynas with the topics directly in it, Gramatika with Linksniai, Asmenavimas and Mažybiniai žodžiai, and Pratybos with Sakinių pratybos and Kaladės', () => {
		const html = menu('', TOPICS);
		const summaries = [...html.matchAll(/<summary[^>]*>(.*?)<\/summary>/g)].map((m) => m[1].replace(/<svg.*?<\/svg>/g, '').replace(/<[^>]+>/g, ''));
		expect(summaries).toEqual(['Meniu', 'Žodynas', 'Gramatika', 'Pratybos', '']);
		expect(html).toContain('<summary>Žodynas</summary><ul><li><a href="zodynas/categories/topic/t0.html">Spalvos</a></li>');
		expect(html).toContain('<a href="zodynas/cases.html">Linksniai</a></li><li><a href="zodynas/conjugation.html">Asmenavimas</a></li><li><a href="zodynas/diminutives.html">Mažybiniai žodžiai</a>');
		expect(html).toContain('<a href="practice/">Sakinių pratybos</a></li><li><a href="practice/#/decks">Kaladės</a>');
	});

	test('leaves Žodynas out when the release has no topic scheme', () => {
		const html = menu('', []);
		expect(html).not.toContain('Žodynas');
		expect(html).toContain('Gramatika');
	});

	test('carries only an invisible placeholder for the colour scheme choice, which needs a script', () => {
		const html = menu('', TOPICS);
		expect(html).toContain('<details class="menu-theme" data-placeholder aria-hidden="true"><summary><svg');
		expect(html.match(/menu-theme/g)).toHaveLength(1);
		expect(html).not.toContain('<button');
		expect(html).not.toContain('aria-label="Tema');
	});

	test('escapes topic names and paths', () => {
		const html = menu('', [{ name: '<b>Spalvos</b> & "kt."', path: 'zodynas/a"b.html' }]);
		expect(html).toContain('&lt;b&gt;Spalvos&lt;/b&gt; &amp; &quot;kt.&quot;');
		expect(html).toContain('href="zodynas/a&quot;b.html"');
		expect(html).not.toContain('<b>');
	});

	test('the logo is a link named Pradžia, its picture without a name of its own', () => {
		expect(menu('../', TOPICS)).toContain('<a class="menu-logo" href="../"><img src="../logo.svg" width="29" height="32" alt=""><span class="menu-hidden">Pradžia</span></a>');
	});
});

describe('the colour scheme choice', () => {
	const pressed = (html: string) => [...html.matchAll(/data-theme-choice="(\w+)" aria-pressed="(\w+)">.*?<span>([^<]+)<\/span>/g)].map((m) => `${m[1]} ${m[2]} ${m[3]}`);

	test('names its button for the current choice and ticks that choice in its list of three', () => {
		const html = themeChoice('dark');
		expect(html).toMatch(/^<details class="menu-theme"><summary aria-label="Tema: Tamsi"><svg/);
		expect(pressed(html)).toEqual(['light false Šviesi', 'dark true Tamsi', 'auto false Automatinė']);
	});

	test('shows the icon of the current choice on its button: a half circle for Automatinė', () => {
		const summary = (theme: 'light' | 'dark' | 'auto') => /<summary[^>]*>(.*?)<\/summary>/.exec(themeChoice(theme))![1];
		expect(summary('auto')).toContain('<circle cx="12" cy="12" r="9"/>');
		expect(summary('light')).toContain('<circle cx="12" cy="12" r="4"/>');
		expect(summary('dark')).toContain('<path d="M20 14.5');
		expect(summary('auto').match(/<svg/g)).toHaveLength(1);
	});
});

describe('the head of a page with the menu', () => {
	test('applies the saved scheme with a classic script first, and loads the menu module from the root', () => {
		expect(menuHead('../../')).toBe(`<script>${THEME_SCRIPT}</script>\n<script type="module" src="../../menu.js"></script>`);
	});

	test('the scheme script is ECMAScript 5, guarded by module support, and accepts only light and dark', () => {
		expect(THEME_SCRIPT).not.toMatch(/=>|\blet\b|\bconst\b|`/);
		expect(THEME_SCRIPT).toContain("'noModule'in HTMLScriptElement.prototype");
		const run = (saved: string | null, modules = true) => {
			const attributes: Record<string, string> = {};
			const context = {
				HTMLScriptElement: { prototype: modules ? { noModule: false } : {} },
				localStorage: { getItem: () => saved },
				document: { documentElement: { setAttribute: (name: string, value: string) => (attributes[name] = value) } }
			};
			new Function(...Object.keys(context), THEME_SCRIPT)(...Object.values(context));
			return attributes['data-theme'];
		};
		expect(run('dark')).toBe('dark');
		expect(run('light')).toBe('light');
		expect(run('blue')).toBeUndefined();
		expect(run(null)).toBeUndefined();
		expect(run('dark', false)).toBeUndefined();
	});

	test('the scheme script raises nothing where local storage is refused', () => {
		const context = {
			HTMLScriptElement: { prototype: { noModule: false } },
			localStorage: {
				getItem: () => {
					throw new Error('refused');
				}
			},
			document: { documentElement: { setAttribute: () => undefined } }
		};
		expect(() => new Function(...Object.keys(context), THEME_SCRIPT)(...Object.values(context))).not.toThrow();
	});
});
