import seed from './seed.json' with { type: 'json' };
import { shift, today } from './stats.js';

export function initialLibrary() {
    const stamp = new Date().toISOString();
    const books = seed.map(([order, title, author, work_type, category], i) => ({
        id: i + 1,
        revision: 0,
        seed_key: 'initial-' + i,
        title,
        author,
        work_type,
        category: category === 'Fiction' ? 'fiction' : 'nonfiction',
        genre: null,
        edition: null,
        cover_url: null,
        status: order ? 'finished' : 'unread',
        archive_order: order ? Number(order) : null,
        completed_year: order ? 2026 : null,
        started_at: null,
        finished_at: null,
        total_pages: null,
        baseline_page: 0,
        created_at: stamp,
        updated_at: stamp,
    }));
    return {
        _id: 'library',
        version: 0,
        nextSession: 1,
        receipts: {},
        books,
        sessions: [],
        goals: [
            {
                year: 2027,
                target_books: 30,
                minimum_books: 26,
                stretch_books: 36,
                daily_page_target: 30,
            },
        ],
    };
}
export function current(b, sessions) {
    return sessions.find((s) => s.book_id === b.id)?.end_page ?? b.baseline_page;
}
function check(ok, message = 'Invalid input.', status = 400) {
    if (!ok) throw Object.assign(new Error(message), { status });
}
function num(x, min = 0, max = 2147483647) {
    check(
        typeof x === 'string' && /^\d+$/.test(x) && Number(x) >= min && Number(x) <= max,
        'Enter a whole number between ' + min + ' and ' + max + '.'
    );
    return Number(x);
}
function date(d, now, min = '1000-01-01') {
    check(
        typeof d === 'string' &&
            /^\d{4}-\d\d-\d\d$/.test(d) &&
            d >= min &&
            d <= now &&
            Number.isFinite(Date.parse(d)) &&
            shift(d, 0) === d,
        'Choose a valid date from ' + min + ' through ' + now + '.'
    );
    return d;
}
function field(v, required = false) {
    check(v == null || typeof v === 'string');
    const s = v?.trim();
    check(
        (!required || s) && (!s || s.length <= 512),
        'Check required fields and lengths (512 characters maximum).'
    );
    return s || null;
}
function metadata(p, page) {
    const total = p.total_pages ? num(p.total_pages, 1) : null;
    check(!total || total >= page, 'Edition is shorter than recorded progress.');
    check(
        ['book', 'short_story', 'play'].includes(p.work_type) &&
            ['fiction', 'nonfiction', ''].includes(p.category)
    );
    const cover = field(p.cover_url);
    if (cover)
        check(
            URL.canParse(cover) &&
                new URL(cover).protocol === 'https:' &&
                !new URL(cover).username &&
                !new URL(cover).password,
            'Use a public HTTPS cover URL.'
        );
    return {
        title: field(p.title, true),
        author: field(p.author, true),
        work_type: p.work_type,
        category: p.category || null,
        genre: field(p.genre),
        edition: field(p.edition),
        total_pages: total,
        cover_url: cover,
    };
}

function completion(p, now, min) {
    if (p.year)
        return { finished_at: null, completed_year: num(p.year, 1000, Number(now.slice(0, 4))) };
    const finished_at = date(p.date, now, min);
    return { finished_at, completed_year: Number(finished_at.slice(0, 4)) };
}

// Only modify the private snapshot returned for this request. The store checks
// the library version before publishing the entire change in one atomic write.
export function apply(state, p, now = today()) {
    const stamp = new Date().toISOString();
    if (p.action === 'goal') {
        const year = num(p.year, 1000, 9999),
            target = num(p.target_books, 1);
        const goal = {
            year,
            target_books: target,
            daily_page_target: num(p.daily_page_target, 1),
            minimum_books: p.minimum_books ? num(p.minimum_books, 1, target) : null,
            stretch_books: p.stretch_books ? num(p.stretch_books, target) : null,
        };
        state.goals = state.goals.filter((g) => g.year !== year).concat(goal);
        return 'Goal saved';
    }
    if (p.action === 'add') {
        check(['unread', 'reading', 'abandoned', 'finished'].includes(p.status));
        const started = ['reading', 'abandoned'].includes(p.status);
        const base = started ? num(p.baseline_page || '0') : 0;
        state.books.push({
            id: state.books.length + 1,
            revision: 0,
            seed_key: null,
            archive_order: null,
            ...metadata(p, base),
            baseline_page: base,
            status: p.status,
            started_at: started ? date(p.started_at || now, now) : null,
            ...(p.status === 'finished'
                ? completion(p, now)
                : { finished_at: null, completed_year: null }),
            created_at: stamp,
            updated_at: stamp,
        });
        return 'Book added';
    }
    const id = num(p.id, 1),
        b = state.books.find((book) => book.id === id);
    check(b, 'Unknown book.');
    const [last, previous] = state.sessions.filter((s) => s.book_id === id);
    const page = last?.end_page ?? b.baseline_page;
    const earliest = last?.reading_date || b.started_at || undefined;
    const active = b.status === 'reading';
    const stale = 'Book changed. Current page ' + page + '. Reload before retrying.';
    check(num(p.revision) === b.revision, stale, 409);
    let result = 'Book updated';
    switch (p.action) {
        case 'edit':
            check(!last || field(p.edition) === b.edition, 'Edition is locked after logging.');
            Object.assign(b, metadata(p, page));
            break;
        case 'start': {
            check(b.status === 'unread');
            const base = num(p.baseline_page),
                total = p.total_pages ? num(p.total_pages, 1) : null;
            check(!total || base <= total, 'Baseline exceeds edition length.');
            Object.assign(b, {
                baseline_page: base,
                total_pages: total,
                started_at: date(p.started_at, now),
                status: 'reading',
            });
            break;
        }
        case 'abandon':
            check(active);
            b.status = 'abandoned';
            break;
        case 'resume':
            check(b.status === 'abandoned');
            b.status = 'reading';
            break;
        case 'reopen':
            check(b.status === 'finished');
            Object.assign(b, { status: 'reading', completed_year: null, finished_at: null });
            break;
        case 'finish':
            check(active && !p.year);
            check(
                !b.total_pages || page === b.total_pages || p.confirm === 'yes',
                'Confirm finishing below the edition length.'
            );
            Object.assign(b, completion(p, now, earliest), { status: 'finished' });
            break;
        case 'log':
        case 'correct':
        case 'delete': {
            check(active);
            check(num(p.expected) === page, stale, 409);
            const edit = p.action !== 'log';
            if (edit) check(last && last.id === num(p.session), stale, 409);
            if (p.action === 'delete') {
                state.sessions.splice(state.sessions.indexOf(last), 1);
                result = 'Entry deleted';
                break;
            }
            const start = edit ? last.start_page : page;
            const end = num(p.end, start + 1, b.total_pages ?? undefined);
            const day = date(
                p.date,
                now,
                edit ? previous?.reading_date || b.started_at || undefined : earliest
            );
            const values = { end_page: end, reading_date: day, updated_at: stamp };
            if (edit) {
                Object.assign(last, values);
                result = 'Entry corrected';
            } else {
                state.sessions.unshift({
                    id: state.nextSession++,
                    book_id: id,
                    start_page: page,
                    request_id: p.request,
                    created_at: stamp,
                    ...values,
                });
                result = end - page + ' pages logged';
            }
            break;
        }
        default:
            check(false, 'Unknown action.');
    }
    b.updated_at = stamp;
    b.revision++;
    return result;
}
