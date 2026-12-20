/**
 * The site's menu bar, shared by the home page, the dictionary website and the practice app. It must
 * stay free of other imports: `menu-script.ts` imports it into the browser.
 */

/** A topic of the topic scheme, its path relative to the site's root. */
export type MenuTopic = { name: string; path: string };

export const LOGO_PATH = 'logo.svg';
export const MENU_SCRIPT_PATH = 'menu.js';

/** The key of local storage that holds the chosen colour scheme; no key means the system's. */
export const THEME_KEY = 'theme';
export const THEMES = ['light', 'dark', 'auto'] as const;
export type Theme = (typeof THEMES)[number];

export const MENU_LABELS = {
	menu: 'Svetainės meniu',
	toggle: 'Meniu',
	home: 'Pradžia',
	dictionary: 'Žodynas',
	wholeDictionary: 'Visas žodynas',
	topics: 'Temos',
	grammar: 'Gramatika',
	cases: 'Linksniai',
	practice: 'Pratybos',
	sentences: 'Sakinių pratybos',
	decks: 'Kaladės',
	theme: 'Tema',
	themes: { light: 'Šviesi', dark: 'Tamsi', auto: 'Automatinė' } as Record<Theme, string>
};

const PATHS = { dictionary: 'zodynas/index.html', cases: 'zodynas/cases.html', practice: 'practice/', decks: 'practice/#/decks' };

const svg = (body: string) =>
	`<svg class="menu-icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const ICONS: Record<Theme | 'tick' | 'menu', string> = {
	light: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
	dark: svg('<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>'),
	auto: svg('<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>'),
	tick: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
	menu: svg('<path d="M4 7h16M4 12h16M4 17h16"/>')
};

/**
 * Applies the saved scheme before the first paint. A classic script in ECMAScript 5, which runs where it
 * stands in the head; it does nothing in a browser without module scripts, where the choice is not shown.
 */
export const THEME_SCRIPT = `try{if('noModule'in HTMLScriptElement.prototype){var t=localStorage.getItem('${THEME_KEY}');if(t==='light'||t==='dark')document.documentElement.setAttribute('data-theme',t)}}catch(e){}`;

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escape = (text: string) => text.replace(/[&<>"']/g, (char) => ENTITIES[char]);

const link = (href: string, text: string) => `<li><a href="${escape(href)}">${escape(text)}</a></li>`;
const list = (label: string, items: string) => `<details class="menu-list"><summary>${escape(label)}</summary><ul>${items}</ul></details>`;

/** What the menu needs in the head: the scheme script first, then the menu's module. */
export function menuHead(root: string): string {
	return `<script>${THEME_SCRIPT}</script>\n<script type="module" src="${escape(root + MENU_SCRIPT_PATH)}"></script>`;
}

/**
 * The menu bar: a header across the window, holding the menu in the page's column. `root` leads from the page to the site's root: `''` on the home page, `'../'` one folder
 * down, `'/'` on the not-found page, which is served at any depth.
 */
export function menu(root: string, topics: MenuTopic[]): string {
	const L = MENU_LABELS;
	const topicList = topics.length ? `<li>${list(L.topics, topics.map((topic) => link(root + topic.path, topic.name)).join(''))}</li>` : '';
	const links = [
		list(L.dictionary, link(root + PATHS.dictionary, L.wholeDictionary) + topicList),
		list(L.grammar, link(root + PATHS.cases, L.cases)),
		list(L.practice, link(root + PATHS.practice, L.sentences) + link(root + PATHS.decks, L.decks))
	];
	return `<header class="site-header"><nav class="menu" aria-label="${L.menu}"><div class="menu-bar">
<a class="menu-logo" href="${escape(root || './')}"><img src="${escape(root + LOGO_PATH)}" width="29" height="32" alt=""><span class="menu-hidden">${L.home}</span></a>
<details class="menu-toggle"><summary>${ICONS.menu}<span>${L.toggle}</span></summary></details>
<ul class="menu-links">${links.map((item) => `<li>${item}</li>`).join('')}</ul>
${THEME_PLACEHOLDER}
</div></nav></header>`;
}

/**
 * Holds the colour scheme choice's place in the bar, invisible, until `menu.js` replaces it: the choice
 * appearing in an empty place would move the Meniu button, a layout shift. Same class and icon size as
 * the choice, so the replacement moves nothing; without a script it stays invisible and unfocusable.
 */
const THEME_PLACEHOLDER = `<details class="menu-theme" data-placeholder aria-hidden="true"><summary>${ICONS.auto}</summary></details>`;

/**
 * The colour scheme choice, which `menu.js` puts in the bar: it works only with a script, so a page
 * without one carries none of its markup. Its button shows the current choice; the list ticks it.
 */
export function themeChoice(current: Theme): string {
	const L = MENU_LABELS;
	const choices = THEMES.map(
		(theme) => `<li><button type="button" data-theme-choice="${theme}" aria-pressed="${theme === current}">${ICONS[theme]}<span>${L.themes[theme]}</span>${ICONS.tick}</button></li>`
	).join('');
	return `<details class="menu-theme"><summary aria-label="${L.theme}: ${L.themes[current]}">${ICONS[current]}</summary><ul>${choices}</ul></details>`;
}
