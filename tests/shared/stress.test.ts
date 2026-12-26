import { runInNewContext } from 'node:vm';

import { describe, expect, test } from 'vitest';

import { plainForms, STRESS_SCRIPT, stressedText } from '../../shared/stress';

/** An element as `stressedText` reads it: its whole text, and its `.stressed` child when it has one. */
const element = (textContent: string, stressed?: string) =>
	({ textContent, querySelector: (selector: string) => (selector === '.stressed' && stressed !== undefined ? { textContent: stressed } : null) }) as unknown as Element;

describe('the stressed text of an element', () => {
	test('is its stressed spelling alone when it holds both', () => {
		expect(stressedText(element('gatvès gatves', 'gatvès'))).toBe('gatvès');
		expect(stressedText(element('važiúok, važiúoki važiuok, važiuoki', 'važiúok, važiúoki'))).toBe('važiúok, važiúoki');
	});

	test('is its whole text when it has one spelling', () => {
		expect(stressedText(element(' aš\n'))).toBe('aš');
	});
});

describe('the forms of a cell without stress marks', () => {
	test('keep the letters that are no stress marks', () => {
		expect(plainForms('aikštė̃')).toBe('aikštė');
	});

	test('keep forms spelled differently and give those spelled alike once', () => {
		expect(plainForms('važiúok, važiúoki')).toBe('važiuok, važiuoki');
		expect(plainForms('abatijà, abãtija')).toBe('abatija');
	});
});

describe('the script of the head', () => {
	/** What the script sets on the root element of a browser whose storage gives `saved` or throws. */
	function run(saved: string | null | Error, modules = true): string | undefined {
		const attributes: Record<string, string> = {};
		runInNewContext(STRESS_SCRIPT, {
			HTMLScriptElement: { prototype: modules ? { noModule: false } : {} },
			document: { documentElement: { setAttribute: (name: string, value: string) => (attributes[name] = value) } },
			localStorage: {
				getItem: () => {
					if (saved instanceof Error) throw saved;
					return saved;
				}
			}
		});
		return attributes['data-stress'];
	}

	test('hides the marks until the reader has asked for them', () => {
		expect(run(null)).toBe('off');
		expect(run('on')).toBe('on');
	});

	test('hides them where the storage is refused', () => {
		expect(run(new Error('blocked'))).toBe('off');
	});

	test('sets nothing in a browser without module scripts', () => {
		expect(run('on', false)).toBeUndefined();
	});
});
