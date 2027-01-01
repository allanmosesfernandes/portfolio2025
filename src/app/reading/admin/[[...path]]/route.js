import { connectDB } from '@/lib/mongodb';
import { reading } from '@/lib/reading/http';

export const dynamic = 'force-dynamic';

async function collection() {
    const mongoose = await connectDB();
    return mongoose.connection.db.collection('reading_room');
}

export function GET(request) {
    return reading(request, collection);
}

export function POST(request) {
    return reading(request, collection);
}
