import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';

import { fontPackage, licensesText, notice, packagesOf } from '../../shared/licenses';
import { cleanUp, tempDir } from '../dictionary/helpers';

afterAll(cleanUp);

/** A folder with one installed package, whose `index.js` a bundle could hold. */
function installed(name: string, manifest: object, licence: string | null = 'Copyright (c) 2026 Someone'): string {
	const root = tempDir('site-licenses-');
	const dir = join(root, 'node_modules', name);
	mkdirSync(dir, { recursive: true });
	writeFileSync(join(dir, 'package.json'), JSON.stringify({ name, version: '1.2.3', ...manifest }));
	if (licence !== null) writeFileSync(join(dir, 'LICENSE'), `${licence}\n`);
	return root;
}

describe('third-party packages', () => {
	test('a package is found once from any of its files, a scoped one by its whole name', () => {
		const root = installed('@scope/tool', { license: 'ISC' });
		const packages = packagesOf(['app/main.ts', 'node_modules/@scope/tool/index.js', 'node_modules/@scope/tool/lib/a.js'], root);
		expect(packages).toEqual([{ name: '@scope/tool', version: '1.2.3', license: 'ISC', text: 'Copyright (c) 2026 Someone' }]);
		expect(notice(packages)).toBe('/*! @scope/tool 1.2.3 (ISC), see /licenses.txt */\n');
		expect(licensesText([...packages, ...packages]).match(/@scope\/tool/g)).toHaveLength(1);
	});

	test("the project's own files need no notice", () => {
		expect(packagesOf(['app/main.ts', '../shared/menu.ts'], '/repo/site')).toEqual([]);
		expect(notice([])).toBe('');
	});

	test('a copyleft licence is refused by name', () => {
		expect(() => packagesOf(['node_modules/gnu-thing/index.js'], installed('gnu-thing', { license: 'GPL-3.0' }))).toThrow(/gnu-thing 1\.2\.3 is under GPL-3\.0/);
	});

	test('the Open Font License is refused for code and allowed for a font, with the text of the font’s own file', () => {
		const root = installed('letters', { license: 'MIT AND OFL-1.1' });
		const dir = join(root, 'node_modules/letters');
		writeFileSync(join(dir, 'LICENSE_FONT'), 'Copyright 2022 The Letters\n');
		expect(() => packagesOf(['node_modules/letters/index.js'], root)).toThrow(/letters 1\.2\.3 is under MIT AND OFL-1\.1/);
		expect(() => packagesOf(['node_modules/plain/index.js'], installed('plain', { license: 'OFL-1.1' }))).toThrow(/plain 1\.2\.3 is under OFL-1\.1/);
		expect(fontPackage(dir, 'LICENSE_FONT')).toEqual({ name: 'letters', version: '1.2.3', license: 'OFL-1.1', text: 'Copyright 2022 The Letters' });
	});

	test('a font under another licence is refused by name', () => {
		const root = installed('gnu-letters', { license: 'GPL-3.0' });
		expect(() => fontPackage(join(root, 'node_modules/gnu-letters'), 'LICENSE')).toThrow(/gnu-letters 1\.2\.3 is under GPL-3\.0/);
	});

	test('a package that states no licence, or shows no licence file, is refused by name', () => {
		expect(() => packagesOf(['node_modules/silent/index.js'], installed('silent', {}))).toThrow(/silent 1\.2\.3 states no licence/);
		expect(() => packagesOf(['node_modules/bare/index.js'], installed('bare', { license: 'MIT' }, null))).toThrow(/bare 1\.2\.3 has no licence file/);
	});
});
