import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'test-results', 'playwright-report'] },
  ...tseslint.configs.strict,
  reactHooks.configs.flat.recommended,
  {
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message: 'Model output is untrusted text. Render it as text.',
        },
      ],
    },
  },
  {
    files: ['src/components/**', 'src/pages/**', 'src/utils/**'],
    ignores: ['**/*.test.*'],
    rules: {
      'no-restricted-globals': ['error', { name: 'fetch', message: 'Only src/services fetches.' }, { name: 'EventSource', message: 'Only src/services opens streams.' }],
    },
  },
);
