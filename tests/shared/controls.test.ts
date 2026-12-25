import { afterEach, describe, expect, test, vi } from 'vitest';

import { button, buttonClass } from '../../shared/controls';
import { ADD } from '../../shared/icons';

/** As much of an element as the helper uses. */
class FakeElement {
	type = '';
	className = '';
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
		expect(buttonClass('outlined')).toBe('btn btn-outline-primary');
		expect(buttonClass('text')).toBe('btn btn-link');
	});
});

describe('a button made by a script', () => {
	const made = (...args: Parameters<typeof button>) => {
		vi.stubGlobal('document', {
			createElement: (tag: string) => new FakeElement(tag),
			createElementNS: (_: string, tag: string) => new FakeElement(tag),
			createTextNode: (text: string) => text
		});
		return button(...args) as unknown as FakeElement;
	};

	test('submits no form unless told to', () => {
		expect(made('outlined', 'Atšaukti')).toMatchObject({ tag: 'button', type: 'button', className: 'btn btn-outline-primary', children: ['Atšaukti'] });
		expect(made('filled', 'Tikrinti', { type: 'submit' }).type).toBe('submit');
	});

	test('has its icon before the text, hidden from screen readers', () => {
		const [icon, text] = made('filled', 'Pridėti', { icon: ADD }).children as [FakeElement, string];
		expect(icon.attributes).toMatchObject({ class: 'icon', 'aria-hidden': 'true', focusable: 'false' });
		expect((icon.children[0] as FakeElement).attributes.d).toBe(ADD);
		expect(text).toBe('Pridėti');
	});
});
