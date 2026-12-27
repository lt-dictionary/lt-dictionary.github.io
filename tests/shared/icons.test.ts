import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { iconImage } from '../../shared/controls';
import * as ICONS from '../../shared/icons';
import { iconHtml, shapesOf } from '../../shared/icons/render';

const DIR = resolve(__dirname, '../../shared/icons');
const files = readdirSync(DIR).filter((file) => file.endsWith('.svg'));
const read = (file: string) => readFileSync(join(DIR, file), 'utf8');

afterEach(() => vi.unstubAllGlobals());

describe('the files of the icons', () => {
	test('each is exported once, under its own name, as the text of the file', () => {
		const names = files.map((file) => file.replace('.svg', '').replace(/-/g, '_').toUpperCase());
		expect(files.length).toBeGreaterThan(0);
		expect(Object.fromEntries(Object.entries(ICONS))).toEqual(Object.fromEntries(names.map((name, i) => [name, read(files[i])])));
	});

	// A drawing program adds fixed colours, ids and boxes of its own, which would not follow the text's colour or the other icons' size.
	test.each(files)('%s has the box, the line and the shapes that every icon has', (file) => {
		const [, attributes, shapes] = /^<svg ([^>]*)>([\s\S]*)<\/svg>\n$/.exec(read(file))!;
		expect(attributes).toBe('xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"');
		expect(shapes).toMatch(/^(\s*<(path d="[^"]+"|circle cx="[\d.]+" cy="[\d.]+" r="[\d.]+")( fill="currentColor")?\/>)+\s*$/);
	});
});

describe('an icon on a page', () => {
	test('is the shapes of its file in an element that screen readers skip', () => {
		expect(iconHtml(ICONS.CLOSE)).toBe('<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg>');
		expect(iconHtml(ICONS.SUN, 'menu-icon')).toMatch(/^<svg class="menu-icon" [^>]*><circle [^>]*\/><path [^>]*\/><\/svg>$/);
	});

	test('is the same as HTML and as a node made by a script', () => {
		const attributes: [string, string][] = [];
		const node = { innerHTML: '', setAttribute: (name: string, value: string) => attributes.push([name, value]) };
		vi.stubGlobal('document', { createElementNS: () => node });
		iconImage(ICONS.HALF_CIRCLE);
		expect(node.innerHTML).toBe(shapesOf(ICONS.HALF_CIRCLE));
		expect(`<svg${attributes.map(([name, value]) => ` ${name}="${value}"`).join('')}>${node.innerHTML}</svg>`).toBe(iconHtml(ICONS.HALF_CIRCLE));
	});
});
