import { defineConfig } from 'cf/config';
import * as entrypoint from './src/index.tsx' with { type: 'cf-worker' };

export default defineConfig({
  worker: {
    name: 'xtools',
    compatibilityDate: '2026-08-11',
    entrypoint,
    domains: ['xtools.mogura.dev'],
    workersDev: false,
  },
});
