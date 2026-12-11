import path from 'path';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
    mode: 'demo',
    root: './src/',
    base: '/supplerende-stonad/',
    plugins: [react()],
    build: {
        rolldownOptions: { input: { app: './demo.html' } },
        outDir: './demo/dist',
    },
    resolve: {
        tsconfigPaths: true,
        alias: {
            '@styles': path.resolve(import.meta.dirname, './src/styles'),
            // apiClient.ts importerer { apiFetch } fra '~src/api/apiFetch' i begge bygg.
            // Med --config vite.demo.config.ts henter Vite importen fra demoApiFetch.ts,
            // som eksporterer svarMedØvingsdata som apiFetch. Klienten får da et lokalt svar uten nettverkskall.
            // Vanlig npm run build bruker vite.config.ts, som ikke har dette aliaset.
            // Da peker importen til src/api/apiFetch.ts, som kaller nettleserens fetch.
            '~src/api/apiFetch': path.resolve(import.meta.dirname, './src/demo/demoApiFetch.ts'),
        },
    },
    server: { host: '127.0.0.1' },
    publicDir: false,
});
