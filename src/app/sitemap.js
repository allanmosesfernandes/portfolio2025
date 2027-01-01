import { getSortedPostsData } from './lib/posts';

const BASE_URL = 'https://www.allanfernandes.dev';

// Posts come from MongoDB, so generate the sitemap per-request.
export const dynamic = 'force-dynamic';

export default async function sitemap() {
    const now = new Date();

    const staticRoutes = [
        { url: BASE_URL, changeFrequency: 'weekly', priority: 1 },
        { url: `${BASE_URL}/reading`, changeFrequency: 'daily', priority: 0.7 },
        { url: `${BASE_URL}/blog`, changeFrequency: 'weekly', priority: 0.8 },
        { url: `${BASE_URL}/projects`, changeFrequency: 'monthly', priority: 0.7 },
        { url: `${BASE_URL}/tekkers`, changeFrequency: 'monthly', priority: 0.5 },
        { url: `${BASE_URL}/the-week-that-wasnt`, changeFrequency: 'weekly', priority: 0.5 },
    ].map((route) => ({ ...route, lastModified: now }));

    let postRoutes = [];
    try {
        const posts = await getSortedPostsData();
        postRoutes = posts.map((post) => ({
            url: `${BASE_URL}/blog/${post.slug}`,
            lastModified: post.date ? new Date(post.date) : now,
            changeFrequency: 'monthly',
            priority: 0.6,
        }));
    } catch {
        // If the DB is unreachable, still return the static routes.
    }

    return [...staticRoutes, ...postRoutes];
}
