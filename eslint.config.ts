import js from '@eslint/js';
import eslintConfigPrettier from 'eslint-config-prettier';
import nodePlugin from 'eslint-plugin-n';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig([
    {
        files: ['**/*.{js,mjs,cjs,ts,mts,cts}'],
        plugins: { js },
        extends: ['js/recommended'],
        languageOptions: {
            globals: globals.node,
        },
    },

    tseslint.configs.recommended,

    nodePlugin.configs['flat/recommended-module'],

    // TypeScript already resolves and validates imports via tsconfig.json.
    // Disable the Node-specific resolver for TS files to avoid false positives.
    {
        files: ['**/*.{ts,mts,cts,tsx}'],
        rules: {
            'n/no-missing-import': 'off',
            'n/no-unpublished-import': 'off',
        },
    },

    // ALWAYS last: disables ESLint rules conflicting with Prettier.
    eslintConfigPrettier,
]);
