import { createHash } from 'node:crypto';
import { apply, initialLibrary } from './library.js';

const key = { _id: 'library' };
export async function seedLibrary(collection) {
    const { _id, ...seed } = initialLibrary();
    await collection.updateOne(key, { $setOnInsert: seed }, { upsert: true });
}

export async function snapshot(collection) {
    const { books, sessions, goals } =
        (await collection.findOne(key, { projection: { receipts: 0 } })) ?? initialLibrary();
    return { books, sessions, goals };
}

export async function save(collection, p, now) {
    if (
        typeof p?.request !== 'string' ||
        !/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/.test(p.request)
    )
        throw Object.assign(new Error('Invalid request ID.'), { status: 400 });
    const digest = createHash('sha256')
        .update(JSON.stringify(p, Object.keys(p).sort()))
        .digest('hex');
    for (let attempt = 0; attempt < 3; attempt++) {
        const state = await collection.findOne(key);
        if (!state) {
            await seedLibrary(collection);
            continue;
        }
        const prior = state.receipts[p.request];
        if (prior) {
            if (prior.digest !== digest)
                throw Object.assign(new Error('Request ID already used.'), { status: 409 });
            return prior.result;
        }
        const result = apply(state, p, now);
        state.receipts[p.request] = { digest, result };
        const version = state.version++;
        // If a competing write wins, revalidate the request against the new page.
        const saved = await collection.replaceOne({ ...key, version }, state);
        if (saved.matchedCount === 1) return result;
    }
    throw Object.assign(new Error('Library changed. Reload to see the latest progress.'), {
        status: 409,
    });
}
