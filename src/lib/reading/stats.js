const london = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
});
export const today = (now = new Date()) => london.format(now).split('/').reverse().join('-');
export function shift(day, n) {
    const d = new Date(day + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
}
export const weekday = (day) => (new Date(day + 'T00:00:00Z').getUTCDay() + 6) % 7;
export function stats(sessions, year, now) {
    const counts = {},
        months = Array(12).fill(0);
    for (const s of sessions)
        counts[s.reading_date] = (counts[s.reading_date] || 0) + s.end_page - s.start_page;
    let streak = 0;
    for (let d = counts[now] ? now : shift(now, -1); counts[d]; d = shift(d, -1)) streak++;
    const monday = shift(now, -weekday(now));
    const week = (offset) =>
        Array.from({ length: 7 }, (_, i) => counts[shift(monday, i + offset)] || 0).reduce(
            (a, b) => a + b,
            0
        );
    const days = [];
    for (let d = year + '-01-01'; d.startsWith(year + '-'); d = shift(d, 1)) {
        const pages = counts[d] || 0;
        days.push({ d, pages });
        months[Number(d.slice(5, 7)) - 1] += pages;
    }
    return {
        days,
        months,
        pages: months.reduce((a, b) => a + b, 0),
        active: days.filter((x) => x.pages).length,
        streak,
        week: week(0),
        last: week(-7),
        monday,
    };
}
