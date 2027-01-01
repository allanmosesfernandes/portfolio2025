export function enableReading(root) {
    const get = (s) => root.querySelector(s);
    for (const img of root.querySelectorAll('img')) {
        const hide = () => (img.hidden = true);
        img.onerror = hide;
        if (img.complete && !img.naturalWidth) hide();
    }
    const cells = Array.from(root.querySelectorAll('.cell')).filter(
        (el) => el instanceof HTMLButtonElement
    );
    cells.forEach((cell, i) => {
        const show = () => (get('#day').textContent = cell.title);
        cell.onmouseenter = cell.onclick = cell.onfocus = show;
        cell.onkeydown = (e) => {
            const step = { ArrowDown: 1, ArrowUp: -1, ArrowLeft: -7, ArrowRight: 7 }[e.key];
            if (!step) return;
            e.preventDefault();
            const next = cells[i + step];
            if (next) {
                cell.tabIndex = -1;
                next.tabIndex = 0;
                next.focus();
            }
        };
    });
    const delta = get('#delta');
    if (delta) {
        const f = delta.closest('form').elements;
        f.end.oninput = () =>
            (delta.textContent =
                f.end.value && f.end.validity.valid
                    ? '+' + (f.end.value - f.expected.value) + ' pages'
                    : '');
    }
    const statusField = get('select[name=status]');
    if (get('#starting')) {
        const change = () => {
            get('#starting').hidden = !['reading', 'abandoned'].includes(statusField.value);
            get('#finishing').hidden = statusField.value !== 'finished';
            for (const el of root.querySelectorAll('#starting input,#finishing input'))
                if (el instanceof HTMLInputElement)
                    el.disabled = el.parentElement.parentElement.hidden;
        };
        statusField.onchange = change;
        change();
    }
    const notice = get('#notice');
    if (notice) {
        notice.textContent = sessionStorage.getItem('message') || '';
        sessionStorage.removeItem('message');
    }
    for (const f of root.querySelectorAll('form[method=post]')) {
        if (!(f instanceof HTMLFormElement)) continue;
        let previous, request;
        f.onsubmit = async (e) => {
            e.preventDefault();
            const button = f.querySelector('button');
            if (button.disabled) return;
            const data = Object.fromEntries(new FormData(f));
            const serialized = JSON.stringify(data);
            if (previous !== serialized) {
                request = crypto.randomUUID();
                previous = serialized;
            }
            const output = f.querySelector('output[role=alert]');
            button.disabled = true;
            output.textContent = 'Saving…';
            try {
                const response = await fetch('/reading/admin', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ ...data, request }),
                    signal: AbortSignal.timeout(15000),
                });
                const message = await response.text();
                if (!response.ok) {
                    output.textContent = message;
                    button.disabled = false;
                    return;
                }
                sessionStorage.setItem('message', message);
                const url = new URL(location.href);
                if (data.id) url.searchParams.set('book', String(data.id));
                if (data.action === 'goal') url.searchParams.set('year', String(data.year));
                if (data.action === 'add') url.searchParams.delete('book');
                location.replace(url.href);
            } catch {
                output.textContent = 'Connection interrupted. Please retry.';
                button.disabled = false;
            }
        };
    }
    function restore(e) {
        if (e.persisted) location.reload();
    }
    window.addEventListener('pageshow', restore);
    return () => window.removeEventListener('pageshow', restore);
}
