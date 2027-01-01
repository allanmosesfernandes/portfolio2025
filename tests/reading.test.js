import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { save, seedLibrary, snapshot } from '../src/lib/reading/store.js';
import { reading } from '../src/lib/reading/http.js';
import { stats, today, weekday } from '../src/lib/reading/stats.js';
import { current } from '../src/lib/reading/library.js';

// Detached reads and an atomic version filter mirror MongoDB's collection API.
function collection() {
    let doc = null;
    return {
        async findOne() {
            return structuredClone(doc);
        },
        async updateOne(key, update) {
            doc ??= { ...key, ...structuredClone(update.$setOnInsert) };
        },
        async replaceOne(filter, next) {
            if (filter.version !== doc.version) return { matchedCount: 0 };
            doc = structuredClone(next);
            return { matchedCount: 1 };
        },
    };
}
const now = '2027-01-03';
const action = (action, revision, params = {}) => ({
    request: randomUUID(),
    id: '24',
    action,
    revision: String(revision),
    ...params,
});
const start = action('start', 0, {
    started_at: '2026-12-31',
    baseline_page: '142',
    total_pages: '180',
});
const log = action('log', 1, { date: '2027-01-01', expected: '142', end: '168' });
test('seed preserves history and owner edits', async () => {
    const db = collection();
    await seedLibrary(db);
    const { books, sessions, goals } = await snapshot(db);
    assert.equal(books.length, 36);
    assert.equal(books.filter((b) => b.status === 'unread').length, 13);
    assert.deepEqual(
        ['book', 'short_story', 'play'].map(
            (k) => books.filter((b) => b.completed_year === 2026 && b.work_type === k).length
        ),
        [19, 3, 1]
    );
    assert.ok(books.every((b) => !b.finished_at && !b.total_pages && !b.started_at));
    assert.equal(sessions.length, 0);
    assert.equal(goals[0].target_books, 30);
    await save(db, start, now);
    await seedLibrary(db);
    assert.equal((await snapshot(db)).books[23].baseline_page, 142);
});
test('baseline, concurrent writes, retry and latest-only correction', async () => {
    const db = collection();
    const write = (p) => save(db, p, now);
    await write(start);
    const pages = async () => stats((await snapshot(db)).sessions, 2027, now).pages;
    assert.equal(await pages(), 0);
    for (const params of [
        { date: '2027-01-04' },
        { date: '2026-12-29' },
        { end: '142' },
        { end: '182' },
        { end: '150.1' },
    ])
        await assert.rejects(write({ ...log, ...params }), { status: 400 });
    const results = await Promise.allSettled([
        write(log),
        write({ ...log, request: randomUUID() }),
    ]);
    assert.equal(results[0].value, '26 pages logged');
    assert.equal(results[1].reason.status, 409);
    assert.equal(await write(log), '26 pages logged');
    await assert.rejects(write({ ...log, end: '169' }), { status: 409 });
    await write(action('log', 2, { expected: '168', end: '180', date: log.date }));
    assert.equal(await pages(), 38);
    const edit = action('correct', 3, { expected: '180', session: '2', date: now, end: '171' });
    await assert.rejects(write({ ...edit, session: '1' }), { status: 409 });
    await write(edit);
    assert.equal(await pages(), 29);
    await write(action('delete', 4, { expected: '171', session: '2' }));
    assert.equal(await pages(), 26);
    await assert.rejects(write(action('finish', 5, { date: now })));
    await write(action('finish', 5, { date: now, confirm: 'yes' }));
    assert.equal((await snapshot(db)).books[23].completed_year, 2027);
    await write(action('reopen', 6));
    const { books, sessions } = await snapshot(db);
    assert.equal(books[23].completed_year, null);
    assert.equal(current(books[23], sessions), 168);
});
test('London calendar, Monday weeks, leap year and streak', () => {
    assert.equal(today(new Date('2027-07-10T23:30Z')), '2027-07-11');
    assert.equal(today(new Date('2027-01-10T23:30Z')), '2027-01-10');
    assert.equal(weekday('2027-01-04'), 0);
    const sessions = ['2026-12-31', '2027-01-01', '2027-01-01', '2027-01-02'].map(
        (reading_date, i) => ({ reading_date, book_id: i, start_page: 0, end_page: 10 })
    );
    const a = stats(sessions, 2027, now);
    assert.deepEqual([a.days.length, a.pages, a.active, a.streak, a.week], [365, 30, 2, 3, 40]);
    const b = stats(sessions, 2028, '2027-01-04');
    assert.deepEqual([b.days.length, b.streak, b.week, b.last], [366, 0, 0, 40]);
});
test('public pages, Basic auth, origin checks and protected export', async (t) => {
    const old = process.env;
    process.env = { ...old, ADMIN_HTTP_USER: 'reader', ADMIN_HTTP_PASSWORD: '' };
    t.after(() => {
        process.env = old;
    });
    const db = collection(),
        origin = 'https://www.allanfernandes.dev';
    const auth = 'Basic ' + Buffer.from('reader:test:pass').toString('base64');
    const call = (path, authorization = '', body, source = origin) =>
        reading(
            new Request(origin + '/reading' + path, {
                method: body ? 'POST' : 'GET',
                headers: { authorization, origin: source, 'content-type': 'application/json' },
                body: JSON.stringify(body),
            }),
            async () => db
        );
    assert.equal((await call('/admin', auth)).status, 401);
    process.env.ADMIN_HTTP_PASSWORD = 'test:pass';
    assert.equal((await call('/admin')).status, 401);
    assert.equal((await call('/admin/export')).status, 401);
    assert.equal((await call('/admin', '', start)).status, 401);
    assert.equal((await call('/admin', auth, start, 'https://other.org')).status, 403);
    assert.equal((await call('/admin', auth, start)).status, 200);
    assert.match(await (await call('/admin', auth)).text(), /Last recorded page/);
    const archive = await (await call('/archive?year=2026')).text();
    assert.equal(archive.match(/<article>/g).length, 23);
    assert.match(archive, /23 completed works · 19 books/);
    assert.match(await (await call('/library?q=ogawa')).text(), /The Memory Police/);
    assert.doesNotMatch(await (await call('')).text(), /Log pages|request_id|receipts/);
    const data = await (await call('/admin/export', auth)).json();
    assert.deepEqual(Object.keys(data).sort(), [
        'books',
        'exportedAt',
        'goals',
        'sessions',
        'version',
    ]);
});

import { localCollection } from '../scripts/reading-local.js';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';

test('disk persistence, cross-connection conflicts and replay after restart', async (t) => {
    const dir = mkdtempSync(tmpdir() + '/reading-');
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const path = dir + '/library.sqlite';
    const a = localCollection(path),
        b = localCollection(path);
    await save(a, start, now);
    const attempts = await Promise.allSettled([
        save(a, log, now),
        save(b, { ...log, request: randomUUID() }, now),
    ]);
    assert.equal(attempts[1].reason.status, 409);
    a.close();
    b.close();
    const reopened = localCollection(path);
    assert.equal(await save(reopened, log, now), '26 pages logged');
    assert.equal((await snapshot(reopened)).sessions.length, 1);
    reopened.close();
});

test('public reading markup uses the portfolio hierarchy and keeps the archive in supplied order', async () => {
    const { content } = await import('../src/lib/reading/views.js');
    const state = await snapshot(collection());
    const view = (path, query = '') => content(path, new URLSearchParams(query), state, now, false);
    const dashboard = view('');
    assert.match(dashboard, /<h1>The Reading <em>Room<\/em>\.<\/h1>/);
    assert.equal(dashboard.match(/class=shead>/g).length, 4);
    assert.equal(dashboard.match(/class="cell /g).length, 365);
    const archive = view('/archive');
    assert.equal(archive.match(/<article>/g).length, 23);
    assert.ok(archive.indexOf('Of Mice and Men') < archive.indexOf('The Memory Police'));
    assert.match(view('/archive', 'year=2027'), /No completed works/);
    assert.equal(view('/library').match(/The Memory Police/g).length, 1);
    assert.doesNotMatch(view('/library', 'q=%22%3E%3Cscript%3E'), /<script>/);
});
