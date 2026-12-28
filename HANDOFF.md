# Mile Plus Run Club

This is an editable snapshot of the private Chitwan website. The live site and this folder are separate. Editing these files does not automatically publish them.

## First run

Use Node.js 24, npm and Bash. Run from the directory containing package.json.

```sh
npm ci
npm run build
npm run validate
node --test --test-concurrency=1 test/*.test.js
npm run dev
```

Open http://127.0.0.1:5173/#profile for the simulated developer account. Try /#categories to edit a category and preview separate card and beacon artwork. Use only sample data. Local development simulates trusted staff headers for every visitor. Keep it on localhost. Restart after code changes. The dev database and uploads are local to this copy.

## Code map

- src/app.jsx handles the homepage, organizer, checkout and entry history. src/style.css contains responsive layouts. Increment the asset query version in src/page.html when deploying UI changes.
- src/Categories.jsx handles image previews and uploads on Save event. worker/art.js stores the re-encoded files in R2. src/Beacon.jsx shows the image booked at registration. src/event.js contains defaults and fallbacks.
- src/Profile.jsx and worker/accounts.js manage runner, admin and super admin access. Only the verified developer can grant or revoke admin roles. Supabase sign-ins are for runners. Site sharing is separate.
- worker/api.js handles registration and fee checks. worker/reviews.js handles manual Fonepay review and email notifications. Confirming a payment queues review. Only verified staff can approve it after checking the incoming credit.
- src/gmail.js contains the Google Apps Script source and pairing helper. Use the private admin panel to configure mail. No Gmail credentials or live email configuration are bundled.
- src/Albums.jsx and worker/albums.js manage albums. src/Movement.jsx provides the sponsor strips. assets/ includes the packaged club photos, logos, illustrations and video.
- drizzle/ contains migrations in deployment order. Add new numbered migrations and keep scripts/local-data.mjs in sync. Do not rewrite applied migrations.
- scripts/build.mjs bundles the frontend and assets into dist/server/index.js. This is a Worker application, not a static HTML site. See README.md for operations and deployment details.

## Deployment and data

The hosting manifest identifies the original private site. Use an authorized Sites checkout for updates and compare changes against its latest revision before publishing. Keep DB (Cloudflare D1), BUCKET (Cloudflare R2), gateway authentication and server secrets intact. A different host must replace the trusted identity integration before serving requests. The build has site-specific absolute URLs in email and authentication flows. Review them before changing domains.

No live registrations, payment QR settings, admin assignments, encrypted email settings, uploaded bucket contents, private credentials, local preview database, dependency folder or Git history are included. Those service records are separate from this source package. Screenshots in previews/ illustrate local examples and may show sample data.
