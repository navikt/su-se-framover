import { access } from 'node:fs/promises';
import path from 'node:path';
import express from 'express';

const basePath = '/supplerende-stonad';
const frontend = process.env.FRONTEND_DIR ?? path.resolve(import.meta.dirname, '../../src/demo/dist');
const document = path.join(frontend, 'demo.html');
await access(document);

const app = express();
app.disable('x-powered-by');
app.get(['/isAlive', '/isReady'], (_req, res) => res.sendStatus(200));
app.get('/metrics', (_req, res) => res.type('text/plain; version=0.0.4').send(`# TYPE demo_up gauge\ndemo_up 1\n`));

const demo = express.Router();
demo.use((_req, res, next) => {
    res.set({
        'Content-Security-Policy':
            "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'none'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'",
        'Referrer-Policy': 'no-referrer',
        'X-Content-Type-Options': 'nosniff',
        'X-Robots-Tag': 'noindex, nofollow',
    });
    next();
});

demo.use('/assets', express.static(path.join(frontend, 'assets'), { index: false, redirect: false }));
demo.get(
    [
        '/',
        /^\/soknad(?:\/(?:alder|ufore)(?:\/(?:personsok|kvittering|utfylling\/[^/]+))?)?\/?$/,
        /^\/kontrollsamtale\/(?:personsok|saker\/demo-9100[12]\/kontrollsamtaler\/notat\/(?:kvittering|utfylling\/[^/]+))\/?$/,
    ],
    (_req, res) => res.sendFile(document, { headers: { 'Cache-Control': 'no-store' } }),
);

app.use(basePath, demo);
app.use((_req, res) => res.sendStatus(404));
app.listen(Number(process.env.PORT ?? 8080));
