import { afterEach, describe, expect, test, vi } from 'vitest';

import { button, buttonClass, iconButton } from '../../shared/controls';
import { ADD, CLOSE } from '../../shared/icons';
import { shapesOf } from '../../shared/icons/render';

/** As much of an element as the helper uses. */
class FakeElement {
	type = '';
	className = '';
	title = '';
	innerHTML = '';
	attributes: Record<string, string> = {};
	children: (FakeElement | string)[] = [];
	constructor(readonly tag: string) {}
	setAttribute(name: string, value: string) {
		this.attributes[name] = value;
	}
	appendChild(child: FakeElement | string) {
		this.children.push(child);
	}
}

afterEach(() => vi.unstubAllGlobals());

describe('the kinds of buttons', () => {
	test('each kind has the look of its own', () => {
		expect(buttonClass('filled')).toBe('btn btn-primary');
		expect(buttonClass('danger')).toBe('btn btn-danger');
		expect(buttonClass('outlined')).toBe('btn btn-outline-primary');
		expect(buttonClass('text')).toBe('btn btn-link');
	});
});

const fakeDocument = () =>
	vi.stubGlobal('document', {
		createElement: (tag: string) => new FakeElement(tag),
		createElementNS: (_: string, tag: string) => new FakeElement(tag),
		createTextNode: (text: string) => text
	});

describe('a button made by a script', () => {
	const made = (...args: Parameters<typeof button>) => {
		fakeDocument();
		return button(...args) as unknown as FakeElement;
	};

	test('submits no form unless told to', () => {
		expect(made('outlined', 'Atšaukti')).toMatchObject({ tag: 'button', type: 'button', className: 'btn btn-outline-primary', children: ['Atšaukti'] });
		expect(made('filled', 'Tikrinti', { type: 'submit' }).type).toBe('submit');
	});

	test('has its icon before the text, hidden from screen readers', () => {
		const [icon, text] = made('filled', 'Pridėti', { icon: ADD }).children as [FakeElement, string];
		expect(icon.attributes).toMatchObject({ class: 'icon', 'aria-hidden': 'true', focusable: 'false' });
		expect(icon.innerHTML).toBe(shapesOf(ADD));
		expect(text).toBe('Pridėti');
	});
});

describe('a button that shows only an icon', () => {
	test('is named by its label and its tooltip alike, and holds nothing but the hidden icon', () => {
		fakeDocument();
		const made = iconButton(CLOSE, 'Uždaryti') as unknown as FakeElement;
		expect(made).toMatchObject({ tag: 'button', type: 'button', className: 'btn icon-button', title: 'Uždaryti', attributes: { 'aria-label': 'Uždaryti' } });
		expect(made.children).toHaveLength(1);
		const [icon] = made.children as [FakeElement];
		expect(icon.attributes).toMatchObject({ class: 'icon', 'aria-hidden': 'true', focusable: 'false' });
		expect(icon.innerHTML).toBe(shapesOf(CLOSE));
	});
});
