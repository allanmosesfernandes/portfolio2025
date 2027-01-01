import { stats, weekday } from './stats.js';
import { current } from './library.js';
const esc = (x) =>
    String(x ?? '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;');
const statuses = {
    unread: 'Unread',
    reading: 'Currently reading',
    finished: 'Finished',
    abandoned: 'Abandoned',
};
const types = {
    book: 'Book / novella',
    play: 'Play',
    short_story: 'Short story',
};
const list = (xs, f) => xs.map(f).join('');
const options = (obj, value) =>
    list(
        Object.entries(obj),
        ([k, v]) => `<option value="${esc(k)}" ${k == value ? 'selected' : ''}>${esc(v)}</option>`
    );
const select = (name, label, obj, value) =>
    `<label>${label}<select name="${name}">${options(obj, value)}</select></label>`;
const input = (name, label, value = '', attrs = '') =>
    `<label>${label}<input name="${name}" value="${esc(value)}" ${attrs}></label>`;
const number = (key, label, val = '', min = 1, attrs = '') =>
    input(key, label, val, `type=number inputmode=numeric min="${min}" ${attrs}`);
const hidden = (k, v) => `<input type=hidden name="${k}" value="${esc(v)}">`;
const form = (action, b, body, button) =>
    `<form method=post>${hidden('action', action)}${b ? hidden('id', b.id) + hidden('revision', b.revision) : ''}${body}<button>${button}</button><output role=alert></output></form>`;
const details = (title, body) => `<details><summary>${title}</summary>${body}</details>`;
const progress = (x, max) =>
    `<progress aria-label="Progress" value="${Math.min(x, max)}" max="${max}"></progress>`;
function cover(b) {
    const image = b.cover_url
        ? `<img loading=lazy alt="" referrerpolicy=no-referrer src="${esc(b.cover_url)}">`
        : '';
    return `<div class="cover binding-${b.id % 4}"><h3>${esc(b.title)}</h3><span>${esc(b.author)}</span>${image}</div>`;
}
function sectionTitle(number, title, link = '') {
    return `<div class=shead><span class=snum aria-hidden=true>0${number}</span><h2>${title}</h2>${link}</div>`;
}
const title = (b) => `<h3>${esc(b.title)}</h3><div class=muted>${esc(b.author)}</div>`;
function position(b, s) {
    const p = current(b, s),
        t = b.total_pages;
    return (
        'Page ' +
        p +
        (t ? ' of ' + t + ' · ' + Math.floor((100 * p) / t) + '%' + progress(p, t) : '')
    );
}
function shelf(books, s) {
    return books.length
        ? `<div class=shelf>${list(books, (b) => `<article>${cover(b)}${b.cover_url ? title(b) : ''}<small>${b.status === 'reading' ? position(b, s) : statuses[b.status] + ' ' + (b.completed_year || '')} · ${types[b.work_type]}</small></article>`)}</div>`
        : '<p>No matching works.</p>';
}
const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
function activity(a, y, live) {
    const offset = weekday(a.days[0].d);
    const buckets = ['0', '1–9', '10–24', '25–49', '50+'];
    const formatter = new Intl.DateTimeFormat('en-GB', {
        dateStyle: 'full',
        timeZone: 'UTC',
    });
    return `<section>${sectionTitle(2, 'Reading <em>activity</em>.')}
 ${live ? `<p>${a.week} pages this week ${a.monday >= '2027-01-08' ? ' / Last week · ' + a.last : ''}</p>` : ''}
 <div class=scroll tabindex=0 role=region aria-label="Daily pages by week"><div class=calendar>
 ${list(months, (m, i) => `<span style="grid-column:${2 + Math.floor((offset + a.days.findIndex((x) => +x.d.slice(5, 7) === i + 1)) / 7)};grid-row:1">${m}</span>`)}
 ${list('Mon Tue Wed Thu Fri Sat Sun'.split(' '), (d, i) => `<span style="grid-area:${i + 2}/1">${d}</span>`)}
 ${list(a.days, ({ d, pages }, i) => {
     const future = d > a.now;
     const label =
         formatter.format(new Date(d)) + ' · ' + (future ? 'Future date' : pages + ' pages');
     return `<button class="cell l${future ? 'f' : [1, 10, 25, 50].filter((t) => pages >= t).length}" style="grid-area:${2 + ((offset + i) % 7)}/${2 + Math.floor((offset + i) / 7)}" aria-label="${label}" title="${label}" tabindex="${i ? -1 : 0}"></button>`;
 })}</div></div>
 <div class=row><output id=day>Select a day to see pages logged</output><div class=legend>${list(buckets, (b, i) => `<i class="l${i}"></i>${b}`)}<i class=lf></i>Future</div></div>
 <h3 class=monthly>Pages by month</h3><dl>${list(months, (m, i) => `<div><dt>${m}</dt><dd>${y + '-' + String(i + 1).padStart(2, '0') > a.now.slice(0, 7) ? '–' : a.months[i]}</dd></div>`)}</dl></section>`;
}

function metadata(b = {}, locked = false) {
    return (
        input('title', 'Title', b.title, 'required') +
        input('author', 'Author', b.author, 'required') +
        select('work_type', 'Work type', types, b.work_type) +
        select(
            'category',
            'Category',
            { '': 'Unspecified', fiction: 'Fiction', nonfiction: 'Non-fiction' },
            b.category
        ) +
        input('genre', 'Genre', b.genre) +
        input('edition', 'Edition', b.edition, locked ? 'readonly' : '') +
        number('total_pages', 'Edition pages (optional)', b.total_pages) +
        input('cover_url', 'HTTPS cover URL', b.cover_url, 'type=url')
    );
}
function admin(books, s, goals, active, now, y, q) {
    const date = (name = 'date', label = 'Date', val = now) =>
        input(name, label, val, 'type=date required max=' + now);
    const base = number('baseline_page', 'Starting page (not logged)', '0', 0);
    const start = date('started_at', 'Started on') + base;
    const chosen = active.find((b) => b.id == q.get('book')) || active[0];
    const selector = (items, b) =>
        `<form class=row>${select('book', 'Book', Object.fromEntries(items.map((x) => [x.id, x.title + ' — ' + x.author])), b.id)}<button>Choose</button></form>`;
    const book =
        books.find((b) => b.id == q.get('book')) ||
        chosen ||
        books.find((b) => b.status === 'unread') ||
        books[0];
    function controls(b) {
        const entries = s.filter((x) => x.book_id === b.id),
            last = entries[0],
            p = current(b, s);
        const expected = hidden('expected', p);
        const latest = last ? expected + hidden('session', last.id) : '';
        const reading = b.status === 'reading';
        return `<section><h2>Manage a book</h2>${selector(books, b)}${title(b)}<p>${statuses[b.status]} · ${position(b, s)}</p>
 ${
     b.status === 'unread'
         ? form(
               'start',
               b,
               number('total_pages', 'Edition pages (optional)', b.total_pages) + start,
               'Start a book'
           )
         : reading
           ? form(
                 'finish',
                 b,
                 date('date', 'Completion date') +
                     (b.total_pages && p < b.total_pages
                         ? '<label><input type=checkbox name=confirm value=yes required> Finish without logging remaining pages</label>'
                         : ''),
                 'Mark finished'
             ) + details('Stop reading', form('abandon', b, '', 'Abandon and keep progress'))
           : b.status === 'finished'
             ? form(
                   'reopen',
                   b,
                   '<p>Reopen to correct a mistaken completion. Sessions stay intact.</p>',
                   'Reopen'
               )
             : form('resume', b, '', 'Resume')
 }
 ${details('Edit details', form('edit', b, metadata(b, !!last), 'Save details'))}
 ${last ? `<h3>Recent entries</h3>${list(entries.slice(0, 8), (r) => `<p>${r.reading_date} · ${r.start_page} → ${r.end_page}</p>`)}<p>Correct entries latest first to preserve page history. Resume or reopen before editing.</p>${reading ? details('Correct latest entry', form('correct', b, date('date', 'Date', last.reading_date) + number('end', 'Page reached', p, last.start_page + 1, 'required') + latest, 'Save correction') + form('delete', b, latest + '<label><input type=checkbox required> Remove latest entry</label>', 'Delete latest')) : ''}` : ''}
 <small>Books are retained to preserve reading history.</small></section>`;
    }
    const g = goals.find((g) => g.year === y) || {};
    return `<p role=status id=notice></p>
 ${
     chosen
         ? `<h2>Log reading</h2>${active.length > 1 ? selector(active, chosen) : ''}${title(chosen)}<p>Last recorded page · ${current(chosen, s)}</p>
 ${form('log', chosen, hidden('expected', current(chosen, s)) + number('end', 'Current page', '', current(chosen, s) + 1, 'required ' + (chosen.total_pages ? 'max=' + chosen.total_pages : '')) + '<output id=delta></output>' + date(), 'Save progress')}`
         : '<p>No active books. Choose one below to start.</p>'
 }
 ${controls(book)}
 ${details('Add a book', form('add', null, metadata() + select('status', 'Status', statuses) + '<div id=starting>' + start + '</div><div id=finishing>' + date('date', 'Completion date') + number('year', 'Or year only (overrides date)', '', 1000) + '</div>', 'Add book'))}
 ${details('Annual goals · ' + y, `<form class=row>${number('year', 'Load year', y, 1000, 'required max=9999')}<button>Load</button></form>` + form('goal', null, hidden('year', y) + number('target_books', 'Books in ' + y, g.target_books, 1, 'required') + number('daily_page_target', 'Daily pages', g.daily_page_target, 1, 'required') + number('minimum_books', 'Minimum', g.minimum_books) + number('stretch_books', 'Stretch', g.stretch_books), 'Save goal'))}
 <p><a href="/reading/admin/export">Export data (JSON)</a></p>`;
}
export function content(path, q, { books, sessions: s, goals }, now, owner) {
    const year = +now.slice(0, 4);
    const latest = books.reduce((max, b) => Math.max(max, b.completed_year || 0), 0);
    const defaultYear = path === '/archive' && latest ? latest : year;
    const y = /^[1-9]\d{3}$/.test(q.get('year')) ? +q.get('year') : defaultYear;
    const years = [
        ...new Set([
            y,
            year,
            ...goals.map((g) => g.year),
            ...books.map((b) => b.completed_year).filter(Boolean),
            ...s.map((r) => +r.reading_date.slice(0, 4)),
        ]),
    ].sort((a, b) => b - a);
    const live = y === year,
        archive = path === '/archive',
        library = path === '/library',
        manage = path === '/admin';
    const heading = manage
        ? 'Reading <em>desk</em>.'
        : library
          ? 'My <em>library</em>.'
          : archive
            ? 'Reading <em>archive</em>.'
            : 'The Reading <em>Room</em>.';
    const finished = books
        .filter((b) => b.completed_year === y)
        .sort((a, b) =>
            y === 2026
                ? (a.archive_order ?? 999) - (b.archive_order ?? 999)
                : (b.finished_at || '').localeCompare(a.finished_at || '')
        );
    const n = finished.filter((b) => b.work_type === 'book').length;
    const active = books
        .filter((b) => b.status === 'reading')
        .sort(
            (a, b) =>
                (s.find((r) => r.book_id === b.id)?.id || 0) -
                (s.find((r) => r.book_id === a.id)?.id || 0)
        );
    const a = { ...stats(s, y, now), now },
        g = goals.find((g) => g.year === y),
        tracked = y >= 2027;
    const totals = `${finished.length} completed works · ${n} books/novellas`;
    const filter = q.get('status') || '',
        search = q.get('q') || '';
    const filtered = books
        .filter(
            (b) =>
                (!filter || filter === b.status) &&
                (b.title + ' ' + b.author).toLowerCase().includes(search.trim().toLowerCase())
        )
        .sort((a, b) => a.title.localeCompare(b.title, 'en'));
    const desk = '/reading/admin';
    const body = manage
        ? admin(books, s, goals, active, now, y, q)
        : library
          ? `
 <form class="row search">${input('q', 'Title or author', search, 'type=search')}${select('status', 'Status', { '': 'All', ...statuses }, filter)}<button>Search</button></form><p>${filtered.length} works · A–Z</p>${shelf(filtered, s)}`
          : `
 ${archive || n !== finished.length || !tracked ? `<p class=totals>${totals}</p>` : ''}
 ${!tracked ? '<p>Daily reading was not tracked in ' + y + '.' + (a.active ? ' Partial records · ' + a.pages + ' pages over ' + a.active + ' days.' : '') + '</p>' : ''}
 ${
     archive
         ? finished.length
             ? `<div class=archive>${list(finished, (b, i) => `<article><span class=snum>${String(i + 1).padStart(2, '0')}</span><div>${title(b)}</div><small>${types[b.work_type]}</small>${b.cover_url ? `<img alt="" loading=lazy referrerpolicy=no-referrer src="${esc(b.cover_url)}">` : ''}</article>`)}</div>`
             : '<p>No completed works this year.</p>'
         : `
 ${
     tracked
         ? `<div class="stats metrics">${list(
               [
                   [n + (g ? ' / ' + g.target_books : ''), 'Books finished'],
                   [tracked ? a.pages : 'Not tracked', 'Pages logged'],
                   [tracked ? a.active : 'Not tracked', 'Reading days'],
                   [
                       live && tracked ? a.streak : finished.length,
                       live && tracked ? 'Current streak (days)' : 'Completed works',
                   ],
               ],
               ([v, l]) => `<div class=stat><b>${v}</b><span>${l}</span></div>`
           )}</div>`
         : ''
 }
 ${g ? progress(n, g.target_books) + `<p class=goal>${n >= g.target_books ? 'Annual goal reached.' : g.target_books - n + ' books to go.'} · ${g.daily_page_target} pages a day</p>` : ''}
 <section>${sectionTitle(1, 'Currently <em>reading</em>.')}${list(active, (b) => `<div class=current>${cover(b)}<div>${title(b)}<p>${position(b, s)}</p>${owner ? `<a href="${desk}?book=${b.id}">Log pages</a>` : ''}</div></div>`) || '<p class=quiet>No books in progress.</p>'} ${owner ? '<a href="/reading/admin">Start a book</a>' : ''}</section>
 ${tracked ? activity(a, y, live) : ''}
 <section>${sectionTitle(tracked ? 3 : 2, 'On the <em>shelf</em>.', '<a class=shead-link href="/reading/library">View library <span class=arr>→</span></a>')}${shelf(books.filter((b) => b.status === 'unread').slice(0, 4), s)}</section>
 <section>${sectionTitle(tracked ? 4 : 3, 'Past <em>years</em>.')}${list(
     years.filter((t) => books.some((b) => b.completed_year === t)),
     (t) =>
         `<p><a href="/reading/archive?year=${t}">${t} · ${books.filter((b) => b.completed_year === t).length} completed works →</a></p>`
 )}</section>`
 }`;
    const nav = list(
        Object.entries({
            '': 'Overview',
            '/library': 'Library',
            '/archive': 'Archive',
            '/admin': 'Manage',
        }),
        ([k, v]) => `<a href="/reading${k}" ${path === k ? 'aria-current=page' : ''}>${v}</a>`
    );
    const picker =
        library || manage
            ? ''
            : `<form class="row year">${select('year', 'Year', Object.fromEntries(years.map((t) => [t, t])), y)}<button>View</button></form>`;
    return `<main class="wrap${manage ? ' desk' : ''}"><div class=intro>
    <div class=eyebrow>${library || manage ? 'The Reading Room' : y + ' · Allan Fernandes'}</div>
    <h1>${heading}</h1>
    <div class="row toolbar"><nav aria-label="Reading">${nav}</nav>${picker}</div></div>${body}</main>`;
}

// The offline preview and HTTP Basic management route serve complete documents.
export function render(path, query, state, now, owner, preview = false) {
    const site = preview ? 'https://www.allanfernandes.dev' : '';
    return `<!doctype html><html lang=en><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>The Reading Room — Allan Fernandes</title>
 <link rel=stylesheet href=/reading-assets/standalone.css><link rel=stylesheet href=/reading-assets/style.css><script type=module src=/reading-assets/standalone.js></script></head>
 <body><nav class=afminnav aria-label="Portfolio"><div class=afminnav-inner><a class=logo href="${site}/">AF<span>.</span></a><div class=navlinks><a class=hidem href="${site}/#work">Work</a><a class=hidem href="${site}/#exp">Experience</a><a href="/reading">Reading</a><a href="${site}/blog">Blog</a><a class="resume hidem" href="${site}/Allan_Fernandes_CV.pdf">Résumé</a></div></div></nav>
 <div class="afmin reading-room">${content(path, query, state, now, owner)}</div></body></html>`;
}
