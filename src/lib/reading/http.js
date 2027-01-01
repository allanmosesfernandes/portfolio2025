import { adminAuthorized, challenge } from '../admin-http.js';
import { snapshot, save } from './store.js';
import { render } from './views.js';
import { today } from './stats.js';

export async function reading(request, collection, preview = false) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, '').slice('/reading'.length);
    const owner = adminAuthorized(request);
    const headers = {
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        'Content-Security-Policy':
            "default-src 'self'; img-src https:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
    };
    const reply = (text, status = 200) => new Response(text, { headers, status });
    if (!['', '/library', '/archive', '/admin', '/admin/export'].includes(path))
        return reply('Not found', 404);
    if ((path.startsWith('/admin') || request.method === 'POST') && !owner) return challenge();
    try {
        if (request.method === 'POST') {
            if (path !== '/admin' || request.headers.get('origin') !== url.origin)
                return reply('Forbidden', 403);
            if (request.headers.get('content-type')?.split(';')[0] !== 'application/json')
                return reply('Expected JSON', 415);
            const body = await request.text();
            if (body.length > 16384) return reply('Request too large', 413);
            let data;
            try {
                data = JSON.parse(body);
            } catch {
                return reply('Invalid JSON', 400);
            }
            return reply(await save(await collection(), data));
        }
        const state = await snapshot(await collection());
        if (path === '/admin/export')
            return Response.json(
                { version: 1, exportedAt: new Date().toISOString(), ...state },
                {
                    headers: {
                        ...headers,
                        'Content-Disposition': 'attachment; filename="reading.json"',
                    },
                }
            );
        return new Response(render(path, url.searchParams, state, today(), owner, preview), {
            headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8' },
        });
    } catch (e) {
        if ([400, 409].includes(e.status)) return reply(e.message, e.status);
        console.error('Reading Room request failed', e.name);
        return reply('Unable to load or save. Please retry.', 503);
    }
}
