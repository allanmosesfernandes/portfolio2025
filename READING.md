# The Reading Room

## Preview locally

With Node 24.17 or newer run `npm run reading:dev` and open http://127.0.0.1:3100/reading. This runs just the reading routes on loopback. It loads .env and .env.local if present. If ADMIN_HTTP_PASSWORD is missing, the terminal prints a temporary username and password for that run. The ignored .reading-local.sqlite file persists content between runs. Local preview data stays separate from the website.

## Portfolio and Vercel

The public pages under src/app/reading share the Next.js portfolio layout, MinimalNav and homepage typography. The HTTP Basic desk and local preview use a standalone shell with the same reading content and request the matching fonts from Google Fonts, with system fallbacks offline. Styles and the small form and calendar script are in public/reading-assets. The home navigation and blog admin link to the reading routes.

- /reading shows the current London year. Select a different year with ?year=2027.
- /reading/library supports ?q=steinbeck&status=unread.
- /reading/archive?year=2026 preserves the supplied order and distinguishes works from books.
- /reading/admin uses the blog’s HTTP Basic username and password. A browser may prompt again for the reading path. Close the private browsing session to clear cached credentials on a shared computer.
- /reading/admin/export downloads private JSON with books, sessions and goals. It excludes authentication and retry data.

Use the existing MONGODB_URI, ADMIN_HTTP_USER (defaults to admin) and ADMIN_HTTP_PASSWORD environment variables. Use HTTPS in production. Missing password disables reading administration. The blog's separate ADMIN_SECRET still applies to its editing API. No extra deployment integrations are needed.

1. Set the environment variables in .env.local for local Next.js development. Use a test database. Verify the target URI before seeding. For production use the same names in Vercel and seed from a trusted shell targeting the production database.
2. Run `npm run reading:seed` to insert the initial library only if absent. Expected initial counts are 36 works and zero sessions. Existing data is preserved. If unseeded, visitors see the initial list and the first owner write initializes the document.
3. Run `npm run reading:test`, then `npm run dev` to exercise the integrated site at /reading. Run `npm run build` with network access for the existing Google Fonts imports. Deploy through the existing Vercel project.
4. Verify anonymous export rejection, owner login, the 2026 archive, and a log across reloads on a preview database. The test suite exercises a collection double and a real SQLite preview file. It does not connect to MongoDB.

## Storage and recovery

Production uses the existing MongoDB database and a separate reading_room collection. A single versioned library document lets one conditional write update the book, ordered sessions and retry receipt atomically. A competing change causes revalidation against the new snapshot. This design reads and rewrites the document on each save. Monitor document size as years accumulate and split the history before reaching MongoDB's document limit.

Include reading_room in scheduled database backups. Restore into a separate database first, check the archive totals and latest sessions, then restore only that collection during a pause in writes. Keep the previous backup. The JSON export is a portable record, not a complete database backup. For local preview stop the process before copying or replacing .reading-local.sqlite.

Add your own edition length when known. Choose a start date on or before any backfilled log. Correct entries newest first. Reopen a finished book to correct it. Cover URLs are optional and loaded directly from HTTPS hosts. Automatic cover lookup, ratings, reflections, CSV, and rereads are deferred.
