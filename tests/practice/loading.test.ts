import { describe, expect, test } from 'vitest';

import { LOADING_SCRIPT } from '../../app/loading';
import { viewOf } from '../../app/routes';

type FakeElement = { attributes: Record<string, string>; [property: string]: unknown };

const element = (attributes: Record<string, string> = {}): FakeElement => {
	const node: FakeElement = {
		attributes,
		getAttribute: (name: string) => node.attributes[name] ?? null,
		setAttribute: (name: string, value: string) => (node.attributes[name] = value),
		removeAttribute: (name: string) => delete node.attributes[name]
	};
	return node;
};

/** Runs the script in a page at `hash` and returns the root element and the scripts it added. */
function run(hash: string, modules = true): { root: FakeElement; added: FakeElement[] } {
	const root = element();
	const start = element({ 'data-view-sentences': 'sentences.js?v=1', 'data-view-decks': 'decks.js?v=2' });
	const added: FakeElement[] = [];
	const context = {
		HTMLScriptElement: { prototype: modules ? { noModule: false } : {} },
		addEventListener: () => {},
		location: { hash },
		document: { documentElement: root, querySelector: () => start, createElement: () => element(), head: { appendChild: (node: FakeElement) => added.push(node) } }
	};
	new Function(...Object.keys(context), LOADING_SCRIPT)(...Object.values(context));
	return { root, added };
}

describe('the script that starts the loading', () => {
	test.each(['', '#', '#/', '#/sentences/v1.1.3-7-10.xhul4y', '#/decks', '#/decks/k3x9q2', '#/decks/', '#/decksx', '#/nera', '#v1.1.3-7-10.a1b2c3'])('at %j loads the view the routes name', (hash) => {
		const { root, added } = run(hash);
		const view = viewOf(hash) ?? 'sentences';
		expect(root.attributes).toEqual({ 'data-loading': view, 'data-first': '' });
		expect(added).toHaveLength(1);
		expect(added[0]).toMatchObject({ type: 'module', src: view === 'decks' ? 'decks.js?v=2' : 'sentences.js?v=1', attributes: { blocking: 'render', 'data-view': view } });
	});

	test('does nothing in a browser without module scripts, which then shows the text about JavaScript', () => {
		expect(run('#/decks', false)).toMatchObject({ root: { attributes: {} }, added: [] });
	});

	test('is written in ECMAScript 5', () => {
		expect(LOADING_SCRIPT).not.toMatch(/=>|\blet\b|\bconst\b|`|\?\.|\.closest\(|\.remove\(\)/);
	});
});
