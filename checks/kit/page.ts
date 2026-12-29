/**
 * Writes a page with every control of the site in each of its states, for looking over a change of style:
 * light.html and dark.html, one scheme each, and index.html with both side by side.
 *
 * Run with:  make site-kit
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { buildCss } from '../../shared/assets';
import { type ButtonKind, buttonClass, CHECK, FIELD, SELECT_FIELD } from '../../shared/controls';
import { buildFonts } from '../../shared/font-files';
import { fontFaces } from '../../shared/fonts';
import * as ICONS from '../../shared/icons';
import { iconHtml } from '../../shared/icons/render';
import { menu } from '../../shared/menu';
import { trail } from '../../shared/trail';

/** The classes that show a state without a pointer or a key press; `stateRules` gives them the state's rules. */
const STATES = { usual: '', 'pointed at': 'show-hover', focused: 'show-focus', pressed: 'show-active' } as const;

/** The stylesheet again, with each state's pseudo-class replaced by the class that shows it. */
const stateRules = (css: string) => css.replace(/:focus-visible|:focus-within|:focus(?![-\w])/g, '.show-focus').replace(/:hover/g, '.show-hover').replace(/:active/g, '.show-active');

const section = (title: string, content: string) => `<section>\n<h2>${title}</h2>\n${content}\n</section>\n`;
const row = (items: string[]) => `<p class="button-row">${items.join('\n')}</p>`;

const buttons = (kind: ButtonKind) =>
	row([
		...Object.entries(STATES).map(([name, state]) => `<button type="button" class="${buttonClass(kind)} ${state}">${name}</button>`),
		`<button type="button" class="${buttonClass(kind)}" disabled>disabled</button>`,
		`<button type="button" class="${buttonClass(kind)}">${iconHtml(ICONS.ADD)}with an icon</button>`,
		`<a class="${buttonClass(kind)}" href="#buttons">link</a>`
	]);

const iconButtons = row([
	...Object.entries(STATES).map(([name, state]) => `<button type="button" class="btn icon-button ${state}" aria-label="${name}" title="${name}">${iconHtml(ICONS.TRASH)}</button>`),
	`<button type="button" class="btn icon-button" aria-label="disabled" title="disabled" disabled>${iconHtml(ICONS.TRASH)}</button>`
]);

const fields = [
	...(['usual', 'focused'] as const).map((name) => `<p><label>${name} <input type="text" class="${FIELD} ${STATES[name]}" value="gatvė"></label></p>`),
	`<p><label>empty <input type="text" class="${FIELD}" placeholder="placeholder"></label></p>`,
	`<p><label>disabled <input type="text" class="${FIELD}" value="gatvė" disabled></label></p>`,
	...(['usual', 'focused'] as const).map((name) => `<p><label>select, ${name} <select class="${SELECT_FIELD} ${STATES[name]}"><option>gatvė</option></select></label></p>`),
	`<p><label>select, disabled <select class="${SELECT_FIELD}" disabled><option>gatvė</option></select></label></p>`
].join('\n');

/** As `searchField` of shared/search-field.ts builds it, which needs a document. */
const search = (name: string, { value = '', frame = '', cross }: { value?: string; frame?: string; cross?: string }) =>
	`<div class="search-box kit-search"><div class="${FIELD} search-field ${frame}">${iconHtml(ICONS.SEARCH)}<input type="text" aria-label="${name}" placeholder="${name}" value="${value}">${cross === undefined ? '' : `<button type="button" class="btn icon-button search-cross ${cross}" aria-label="Clear: ${name}" title="Clear: ${name}">${iconHtml(ICONS.CLOSE)}</button>`}</div></div>`;

const searches = [
	search('empty', {}),
	search('empty, with a cross', { cross: '' }),
	search('with text', { value: 'gatvė', cross: '' }),
	search('focused', { value: 'gatvė', frame: 'show-focus', cross: '' }),
	search('cross pointed at', { value: 'gatvė', cross: 'show-hover' }),
	search('cross focused', { value: 'gatvė', frame: 'show-focus', cross: 'show-focus' })
].join('\n');

const checks = (['checkbox', 'radio'] as const)
	.map((type) => {
		const check = (name: string, attributes: string, state = '') => `<label class="choice"><input type="${type}" name="${type}-${name}" class="${CHECK} ${state}" ${attributes}> ${name}</label>`;
		return row([check('usual', ''), check('checked', 'checked'), check('focused', '', 'show-focus'), check('checked and focused', 'checked', 'show-focus'), check('disabled', 'disabled'), check('checked and disabled', 'checked disabled')]);
	})
	.join('\n');

const exercise = `<p class="exercise">gãtvė — <button type="button" class="hint-word">hint word</button> <button type="button" class="number-mark">[2]</button> <span class="case-question">(ko?)</span></p>
<p><span class="letter-boxes" aria-hidden="true"><span class="letter-word"><span class="letter-box">g</span><span class="letter-box opened">a</span><span class="letter-box active"></span></span></span></p>
<div class="letter-keys" role="group" aria-label="Letters">${['ą', 'č', 'ę'].map((letter, i) => `<button type="button" class="${buttonClass('outlined')} letter-key ${['', 'show-hover', 'show-focus'][i]}">${letter}</button>`).join('')}<button type="button" class="${buttonClass('outlined')} letter-key" disabled>ė</button></div>
${(['outlined', 'filled'] as const).flatMap((kind) => ['again', 'hard', 'good', 'easy'].map((grade) => row(Object.entries(STATES).map(([name, state]) => `<button type="button" class="${buttonClass(kind)} grade ${grade} ${state}">${grade}, ${name} <span class="wait">10 min.</span></button>`)))).join('\n')}
<div class="progress"><div class="progress-bar" aria-hidden="true"><span class="right" style="flex-grow: 3"></span><span class="repeat" style="flex-grow: 1"></span><span class="open" style="flex-grow: 5"></span></div>
<p class="progress-counts"><span class="right">right: 3</span><span class="repeat">repeat: 1</span><span class="open">open: 5</span></p></div>
<div class="progress"><div class="progress-bar" aria-hidden="true"><span class="later" style="flex-grow: 3"></span><span class="due" style="flex-grow: 2"></span><span class="fresh" style="flex-grow: 1"></span><span class="retired" style="flex-grow: 4"></span></div>
<p class="progress-counts"><span class="later">later: 3</span><span class="due">due: 2</span><span class="fresh">new: 1</span><span class="retired">out of study: 4</span></p></div>
<fieldset class="options">
<legend>Options</legend>
<button type="button" class="option">usual</button>
<button type="button" class="option show-hover">pointed at</button>
<button type="button" class="option right" disabled>right ✓</button>
<button type="button" class="option wrong" disabled>wrong ✗</button>
<button type="button" class="option" disabled>disabled</button>
</fieldset>`;

const lists = `<div class="kit-menu">${menu('#', [{ name: 'Spalvos', path: '' }])
	.replace(/<a class="menu-logo".*?<\/a>/, '')
	.replace('<details class="menu-list">', '<details class="menu-list" open>')
	.replace('<li><a ', '<li><a class="show-hover" ')}</div>
${trail([{ text: 'usual', href: '#trail' }, { text: 'pointed at', href: '#pointed' }, { text: 'current page' }]).replace('<a href="#pointed"', '<a class="show-hover" href="#pointed"')}
<ul class="letters"><li><a href="#letters">A</a></li><li><a class="show-hover" href="#letters">B</a></li></ul>
<div class="kit-actions"><div class="action-menu"><button type="button" class="btn icon-button" aria-label="Actions" aria-expanded="true">${iconHtml(ICONS.MORE)}</button><ul class="action-list"><li><button type="button" class="action">${iconHtml(ICONS.WRITE)}Rename</button></li><li><button type="button" class="action show-hover">${iconHtml(ICONS.TRASH)}pointed at</button></li></ul></div></div>
<div class="kit-actions kit-settings"><div class="action-menu"><button type="button" class="btn icon-button" aria-label="Settings and actions" aria-expanded="true">${iconHtml(ICONS.MORE)}</button><div class="action-list"><div class="action-settings"><label class="choice"><input type="checkbox" class="${CHECK}" checked> A setting</label><label class="choice"><input type="checkbox" class="${CHECK}"> Another one</label></div><ul><li><button type="button" class="action">${iconHtml(ICONS.TURN_BACK)}Start over</button></li></ul></div></div></div>
<div class="suggestions" role="listbox" aria-label="Suggestions"><a role="option" aria-selected="false" href="#suggestions"><span class="word">gãtvė</span> <span class="pos">daiktavardis</span></a><a role="option" aria-selected="true" href="#suggestions"><span class="word">gãtvės</span> <span class="pos">chosen</span></a></div>`;

const notices = `<p>Deck <span class="current-mark">current</span> <span class="mark retired">retired</span> <span class="mark difficult">difficult</span></p>
<div class="confirm"><p>A question before an action.</p>${row([`<button type="button" class="${buttonClass('filled')}">Confirm</button>`, `<button type="button" class="${buttonClass('outlined')}">Cancel</button>`])}</div>
<div class="confirm"><p>A question before a deletion.</p>${row([`<button type="button" class="${buttonClass('danger')}">${iconHtml(ICONS.TRASH)}Delete</button>`, `<button type="button" class="${buttonClass('outlined')}">${iconHtml(ICONS.CLOSE)}Cancel</button>`, `<button type="button" class="${buttonClass('filled')}">${iconHtml(ICONS.SAVE)}Save</button>`])}</div>
<div class="table-scroll" tabindex="0" role="region" aria-label="Table"><table class="paradigm-table"><thead><tr><th>Case</th><th class="feminine">Singular</th></tr></thead><tbody><tr><th>V.</th><td class="feminine"><button type="button" class="form-button">gãtvė</button></td></tr></tbody></table></div>`;

const popup = `<div class="kit-popup"><div class="popup"><div class="popup-title"><strong>Title</strong> <span class="note">a note beside it</span><button type="button" class="btn icon-button popup-close" aria-label="Close" title="Close">${iconHtml(ICONS.CLOSE)}</button></div><p>The content of the popup.</p></div></div>`;

const dialog = `<div class="kit-dialog"><div class="dialog-layer"><div class="dialog"><h2>A question that must be answered</h2><div class="dialog-content"><p>What an answer would do.</p><ul class="file-decks"><li><strong>One</strong>: gets 5 cards</li><li><label class="choice"><input type="checkbox" class="${CHECK}" checked> <strong>Another</strong>: chosen</label></li></ul></div>${row([`<button type="button" class="${buttonClass('filled')}">${iconHtml(ICONS.UPLOAD)}Confirm</button>`, `<button type="button" class="${buttonClass('outlined')}">${iconHtml(ICONS.CLOSE)}Cancel</button>`]).replace(/^<p|p>$/g, (tag) => tag.replace('p', 'div'))}</div></div></div>`;

/** Placed in the page instead of at the top of the window, and stopped where a load of a second has brought it. */
const loading = `<div class="kit-loading"><div class="loading-bar" role="progressbar" aria-label="Loading"></div></div>
<div class="kit-failed"><div class="load-failed"><p>The text for a view that could not be loaded.</p>${row([`<button type="button" class="${buttonClass('filled')}">Try again</button>`])}</div></div>`;

const fonts = await buildFonts();
/** Inside the page, which opens from disk, where some browsers fetch no font. */
const faces = fontFaces((path) => `data:font/woff2;base64,${Buffer.from(fonts.get(path)!).toString('base64')}`);
const css = [buildCss('practice.css', 'controls.scss', faces), buildCss('dictionary.css', 'controls.scss', '')].map(({ code }) => code).join('\n');

const document = (title: string, attributes: string, style: string, body: string) => `<!doctype html>
<html lang="en"${attributes}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>${style}</style>
</head>
<body>
${body}
</body>
</html>
`;

const kit = (scheme: 'light' | 'dark') =>
	document(
		`Controls, ${scheme} scheme`,
		` data-theme="${scheme}"`,
		`${css}\n${stateRules(css)}\n.kit-menu { min-height: 11rem; }\n.kit-actions { display: flex; justify-content: flex-end; width: 14rem; min-height: 9rem; }\n.kit-settings { min-height: 12rem; margin-top: 2rem; }\n.kit-search { max-width: 20rem; margin: 1rem 0; }\n.kit-popup .popup { position: relative; }\n.kit-dialog .dialog-layer { position: relative; z-index: 0; }\n.kit-loading .loading-bar { display: block; position: static; transform: scaleX(0.6); }\n.kit-failed .load-failed { display: block; }`,
		`<main>
<h1>Controls, ${scheme} scheme</h1>
${section('Filled button', buttons('filled'))}${section('Danger button', buttons('danger'))}${section('Outlined button', buttons('outlined'))}${section('Text button', buttons('text'))}${section('Icon button', iconButtons)}${section('Fields', fields)}${section('Search field', searches)}${section('Checks', checks)}${section('Parts of an exercise', exercise)}${section('Menu list, trail, suggestions', lists)}${section('Marks, notices, tables', notices)}${section('Popup', popup)}${section('Window that must be answered', dialog)}${section('Loading bar, failed load', loading)}</main>`
	);

const both = document(
	'Controls of the site',
	'',
	'body { display: flex; height: 100vh; margin: 0; } iframe { flex: 1; min-width: 0; border: 0; }',
	'<iframe src="light.html" title="Light scheme"></iframe>\n<iframe src="dark.html" title="Dark scheme"></iframe>'
);

const out = process.argv[2];
mkdirSync(out, { recursive: true });
for (const [name, content] of Object.entries({ 'light.html': kit('light'), 'dark.html': kit('dark'), 'index.html': both })) writeFileSync(join(out, name), content);
