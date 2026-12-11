import path from 'path';

import react from '@vitejs/plugin-react';
import { defineConfig, type UserConfig } from 'vite';

// https://vitejs.dev/config/
const config = {
    plugins: [react()],
    build: {
        rolldownOptions: {
            input: {
                app: './index.html',
            },
        },
        outDir: '../dist',
        sourcemap: true,
    },
    resolve: {
        tsconfigPaths: true,
        alias: {
            // Less-imports resolves ikke via tsconfigPaths, så @styles trenger en eksplisitt alias
            '@styles': path.resolve(import.meta.dirname, './src/styles'),
        },
    },
    server: {
        proxy: {
            '/api': {
                target: 'http://localhost:5678',
                bypass: function (req) {
                    if (req.url?.includes('.ts')) {
                        return req.url; // Do not proxy
                    }
                },
            },
            '/frontend-config': {
                target: 'http://localhost:5678',
            },
        },
        port: 1234,
        /*
         * Bind eksplisitt til IPv4-loopback. Vite sin default ('localhost') løses på moderne
         * Node/macOS til IPv6 (::1), og da svarer ikke dev-serveren på IPv4. Wonderwall-containeren
         * når host-Vite via host.docker.internal, som Colima videresender til host-ens IPv4-loopback
         * (127.0.0.1) -> en IPv6-only binding gir "connection refused" / Bad Gateway.
         * 127.0.0.1 er deterministisk IPv4 og eksponerer ikke dev-serveren på nettverket.
         */
        host: '127.0.0.1',
        hmr: {
            port: 1234,
        },
        strictPort: true,
        middlewareMode: false,
    },
    root: './src/',
} satisfies UserConfig;

export default defineConfig(({ mode }) => {
    if (mode !== 'demo') {
        return config;
    }
    return {
        ...config,
        base: '/supplerende-stonad/',
        build: {
            rolldownOptions: { input: { app: './demo.html' } },
            outDir: './demo/dist',
        },
        resolve: {
            ...config.resolve,
            alias: {
                ...config.resolve.alias,
                '~src/api/apiFetch': path.resolve(import.meta.dirname, './src/demo/demoApiFetch.ts'),
            },
        },
        server: { ...config.server, proxy: undefined },
        publicDir: false,
    };
});
