import { readFileSync } from 'node:fs';

import { defineConfig, type Plugin } from 'vitest/config';

/** Gives an imported `.svg` as its text, as the builds do. Vite's own rule, which `enforce` comes before, gives its address. */
export const svgAsText: Plugin = {
	name: 'svg-as-text',
	enforce: 'pre',
	load: (id) => (id.endsWith('.svg') ? `export default ${JSON.stringify(readFileSync(id, 'utf8'))};` : undefined)
};

/** For the public repository, which holds the site alone; the monorepo runs these tests with the configuration at its root. */
export default defineConfig({
	plugins: [svgAsText],
	test: { include: ['tests/**/*.test.ts'], testTimeout: 30_000, hookTimeout: 60_000 }
});
