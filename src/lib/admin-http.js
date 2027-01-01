// Shared by the blog middleware and the Reading Room route handler.
export function adminAuthorized(request) {
    const password = process.env.ADMIN_HTTP_PASSWORD;
    const authorization = request.headers.get('authorization');
    if (!password || !authorization?.startsWith('Basic ')) return false;
    const expected = (process.env.ADMIN_HTTP_USER || 'admin') + ':' + password;
    return Buffer.from(authorization.slice(6), 'base64').toString('utf8') === expected;
}

export function challenge() {
    return new Response('Authentication required', {
        status: 401,
        headers: {
            'WWW-Authenticate': 'Basic realm="Admin Area"',
            'Cache-Control': 'private, no-store',
        },
    });
}
