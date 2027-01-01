import { connectDB } from '../src/lib/mongodb.js';
import { seedLibrary, snapshot } from '../src/lib/reading/store.js';

const mongoose = await connectDB();
try {
    const collection = mongoose.connection.db.collection('reading_room');
    await seedLibrary(collection);
    const { books, sessions } = await snapshot(collection);
    console.log(books.length, 'works,', sessions.length, 'sessions');
} finally {
    await mongoose.disconnect();
}
