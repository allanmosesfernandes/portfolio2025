// Offline development only. Production uses the portfolio's MongoDB connection.
import { DatabaseSync } from 'node:sqlite';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { reading } from '../src/lib/reading/http.js';

export function localCollection(path) {
    const db = new DatabaseSync(path);
    db.exec(
        'CREATE TABLE IF NOT EXISTS library (id INTEGER PRIMARY KEY, version INTEGER, data TEXT)'
    );
    return {
        findOne() {
            const row = db.prepare('SELECT data FROM library WHERE id=1').get();
            return row ? JSON.parse(row.data) : null;
        },
        updateOne(key, update) {
            db.prepare('INSERT OR IGNORE INTO library VALUES (1,0,?)').run(
                JSON.stringify({ ...key, ...update.$setOnInsert })
            );
        },
        replaceOne({ version }, state) {
            const result = db
                .prepare('UPDATE library SET version=?,data=? WHERE id=1 AND version=?')
                .run(state.version, JSON.stringify(state), version);
            return { matchedCount: result.changes };
        },
        close() {
            db.close();
        },
    };
}

if (import.meta.main) {
    process.umask(0o077);
    const origin = 'http://127.0.0.1:3100';
    const db = localCollection('.reading-local.sqlite');
    const assets = new Map([
        ['/reading-assets/client.js', 'text/javascript'],
        ['/reading-assets/standalone.js', 'text/javascript'],
        ['/reading-assets/standalone.css', 'text/css'],
        ['/reading-assets/style.css', 'text/css'],
    ]);
    const temporary = !process.env.ADMIN_HTTP_PASSWORD;
    if (temporary) process.env.ADMIN_HTTP_PASSWORD = randomBytes(12).toString('base64url');
    createServer(async (req, res) => {
        if (req.headers.host !== '127.0.0.1:3100') {
            res.writeHead(403).end();
            return;
        }
        if (req.url === '/') {
            res.writeHead(302, { Location: '/reading' }).end();
            return;
        }
        if (assets.has(req.url)) {
            res.writeHead(200, { 'Content-Type': assets.get(req.url) }).end(
                readFileSync('public' + req.url)
            );
            return;
        }
        if (!/^\/reading(?:[/?]|$)/.test(req.url) || !['GET', 'POST'].includes(req.method)) {
            res.writeHead(404).end();
            return;
        }
        const request = new Request(origin + req.url, {
            method: req.method,
            headers: req.headers,
            ...(req.method === 'POST' ? { body: req, duplex: 'half' } : {}),
        });
        const response = await reading(request, () => db, true);
        res.writeHead(response.status, Object.fromEntries(response.headers)).end(
            await response.text()
        );
    }).listen(3100, '127.0.0.1', () => {
        console.log(origin + '/reading');
        if (temporary)
            console.log(
                'Local preview only. Username',
                process.env.ADMIN_HTTP_USER || 'admin',
                'Password',
                process.env.ADMIN_HTTP_PASSWORD
            );
    });
}
