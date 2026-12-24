import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
    plugins: [
        {
            name: 'test-svelte-stub',
            enforce: 'pre',
            resolveId(source) {
                if (source.endsWith('.svelte')) {
                    return path.resolve('./tests/mocks/svelte-component.ts');
                }
                return null;
            },
        },
    ],
    test: {
        threads: true,
        environment: 'node',
        exclude: ['temp/**', 'node_modules/**', 'e2e/**'],
        alias: [
            { find: /^src\//, replacement: path.resolve('./src') + '/' },
            { find: /^obsidian$/, replacement: path.resolve('./tests/mocks/obsidian.ts') },
        ],
    },
});
