import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { connectDB } from '@/lib/mongodb';
import { adminAuthorized } from '@/lib/admin-http';
import { snapshot } from '@/lib/reading/store';
import { today } from '@/lib/reading/stats';
import { content } from '@/lib/reading/views';
import ReadingContent from './ReadingContent';
import '../../../../public/reading-assets/style.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'The Reading Room — Allan Fernandes' };

export default async function ReadingPage({ params, searchParams }) {
    const path = '/' + ((await params).path || []).join('/');
    if (!['/', '/archive', '/library'].includes(path)) notFound();
    const mongoose = await connectDB();
    const state = await snapshot(mongoose.connection.db.collection('reading_room'));
    const query = new URLSearchParams(await searchParams);
    const owner = adminAuthorized({ headers: await headers() });
    return (
        <ReadingContent html={content(path === '/' ? '' : path, query, state, today(), owner)} />
    );
}
