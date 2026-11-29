import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

/** @type {import('eslint').Linter.Config[]} */
const nextVitals = require('eslint-config-next/core-web-vitals');
/** @type {import('eslint').Linter.Config[]} */
const nextTypeScript = require('eslint-config-next/typescript');

const eslintConfig = [...nextVitals, ...nextTypeScript];

export default eslintConfig;