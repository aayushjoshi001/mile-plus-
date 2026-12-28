# Mile Plus Run Club · Chitwan, Nepal

Runners pay by scanning the club’s static QR and confirm on the site. The admin receives an email when email delivery is configured. Only an Admin or Super Admin can approve a registration. No bank API or webhook is used.

## Run categories

Open [Organizer → Event](https://mile-plus-run-club-chitwan.binayak-gaut-6211.chatgpt.site/#categories) as an admin. Expand a category to edit it or choose **Add category**. Give each option a name, a fee in whole NPR, a Nepal start time and a fallback theme. Upload a separate category cover (3:2 landscape) and beacon image (transparent PNG recommended). Choose Save event to upload and apply them. Removing an image restores its fallback. Existing entries retain their original beacon image. Kilometres are optional. Packages for the same distance need different names. Add a description and enter each included item on its own line. Choose **Save event** to apply changes. Keep at least one category and turn off registration to pause signups. Existing registrations keep the booked details even after removal.

## Color-coded registrations

Under **Organizer → Event**, expand a category, choose a preset or custom **Runner list color** and select **Save event**. The color follows the category ID, so existing entries change color too. A later name or fee change leaves the original booking details intact.

Open [Runners](https://mile-plus-run-club-chitwan.binayak-gaut-6211.chatgpt.site/#runners) to view all registrations or select one category at the top. Larger category lists use a dropdown. Counts beside each category include all statuses. The review queue and paid totals apply to the selected category. Use the status filter for a narrower list. CSV exports only the displayed rows. Removed categories with entries remain available as archived filters.

## Sign-in and profiles

Open [Profile](https://mile-plus-run-club-chitwan.binayak-gaut-6211.chatgpt.site/#profile) or select the avatar beside **My entry**. Staff use ChatGPT. Supabase supports runner email and Google accounts once configured. The server checks permissions on each request.

| Profile | Access |
| --- | --- |
| Runner | Edit personal details, set a preferred category, register, check payment status and open personal passes across devices. |
| Admin (club organizer) | Everything a runner can do, plus race setup, fees, payment settings, reconciliation, albums and the runner list with CSV export. |
| Super Admin (developer) | Everything an Admin can do, plus adding and removing individual club admins. |

To add a team member open **Super Admin → Manage admins**. Enter their ChatGPT sign-in email, choose Add admin and confirm. Use Remove beside any email to revoke that person's access without affecting other admins. The removed account returns to Runner on its next request and keeps its personal entries. This changes the person's role inside the app. **Site sharing is separate.** On a private site, give the owner or runners permission to visit through Sites sharing. They need only visitor access to the site itself. No invitations are sent by the role form.

The first time you sign in, choose **Edit profile** to add a name, Nepal mobile number, city and preferred category. Your profile fills in future registrations. You can still register someone else using different details. The signed-in account that creates an entry keeps that entry.

Existing browser-only entries remain accessible using their original device keys. To move them to a profile, use the same browser, sign in and select **Link older entries from this device**. Enter the mobile number used when registering. This requires the original device keys and a matching phone number. Once linked, the entry requires that account's sign-in. Contact email alone never grants access.

After building, run `node scripts/mobile-file.mjs --profiles` to generate `dist/Mile-Plus-Profile-Preview.html`. Open the file to compare all three layouts with fictional data. The role switcher exists only in that offline preview. It cannot change actual permissions, save data or make payments.

## Enable Supabase runner sign-in

The private Sites access gate requires a ChatGPT account before the website loads. Keep it private for setup. Allow public visits only when ready for independent runner logins. Keep the hosted staff identity checks in place.

1. In your Supabase project enable email signups and email confirmation under Authentication. Google is optional: the button is hidden until it is enabled. Set up Google OAuth with the Supabase callback URL shown in the provider settings. Keep the Google secret inside Supabase.
2. Set the Supabase Site URL and allowed redirect URL to https://mile-plus-run-club-chitwan.binayak-gaut-6211.chatgpt.site/ including the trailing slash. Open confirmation links in the original browser for PKCE. Configure production email delivery before launch.
3. Under **Super Admin profile → Runner sign-in**, enter the project URL and the public key beginning with `sb_publishable_`. Never supply a service role key. The one-time connection verifies that email signups are enabled. Host deployments can also supply SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY. Changing projects separates account histories.
4. Test signup, email confirmation, login, password reset and Google login. A project connected this way creates Runners only, even if an email matches an Admin. Profiles and entries remain in D1. Existing ChatGPT-linked entries stay with their original identities.

To test locally, copy .env.example to .env and set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY. Add http://localhost:5173/ to the allowed redirect URLs in Supabase. Run `npm run dev:guest` and open http://localhost:5173/#profile. `npm run dev` always shows the simulated developer instead of the login form.

## Roles with Supabase login

Set SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and SUPER_ADMIN_EMAIL on the host to make Supabase the only sign-in. ChatGPT sign-in and its identity headers are then ignored. Use this on any host other than the original Sites deployment.

- The confirmed SUPER_ADMIN_EMAIL account is Super Admin. It signs up through the normal form and chooses its own password.
- **Super Admin profile → Manage admins** adds or removes admins by email. The change applies on that person's next page load.
- Everyone else is a Runner.

Keep **Confirm email** on in Supabase. While it is off, nobody gets staff access, because anyone could sign up with a staff email. The local `npm run dev:guest` server skips this rule so you can test with confirmation off. Before launch, connect an email service, turn confirmation back on and delete test accounts under **Authentication → Users**. Sign up the Super Admin account and check its role before opening the site to the public.

Projects connected through the admin panel instead of host settings stay runner-only.

## Host on Cloudflare

wrangler.jsonc describes the Worker, its D1 database and its R2 photo bucket. Photos and pages are served as static files. Test locally with `npx wrangler d1 migrations apply DB --local` and `npx wrangler dev`.

1. Run `npx wrangler login`, then `npx wrangler d1 create mile-plus` and `npx wrangler r2 bucket create mile-plus-photos`. Add the printed database_id to the d1_databases entry.
2. Run `npx wrangler d1 migrations apply DB --remote`. Repeat this whenever a migration is added.
3. Set each name listed under secrets in wrangler.jsonc with `npx wrangler secret put NAME`. PUBLIC_URL is the live address used in emails.
4. Run `npx wrangler deploy`. Add the live address with a trailing slash to the Site URL and redirect URLs in Supabase.

Pushes to `main` publish automatically through `.github/workflows/publish.yml` once the tests pass. It needs a repository secret named `CLOUDFLARE_API_TOKEN` that can edit Workers scripts and D1. If a check fails, the live site keeps its current version.

## Race beacons

A new registration reserves a unique number. After verification, the printable pass shows the number, wildlife crest and five partner logos from the Vol. 48 poster. Set collection details in **Organizer → Event → Beacon pickup location**. Confirm current sponsors before opening registration. Old entries without numbers retain their original references. Test passes are invalid for pickup. Check the live organizer list before handing out a beacon.

Run `node scripts/beacon-preview.mjs` after building to generate an offline preview in dist/Beacons.html.

## Club photography and video

The logo is the [Mile Plus Run Club profile image](https://www.instagram.com/mile_plusrc/). The three distance covers are original AI-generated Chitwan wildlife illustrations. [Preview the distance cards on mobile](https://mile-plus-run-club-chitwan.binayak-gaut-6211.chatgpt.site/mobile/distances). The opening photos and 20-photo gallery come from the [Vol. 48 album](https://www.instagram.com/p/DhaI4f-j60Y/). The player uses a silent, mobile-sized H.264 copy of the [Vol. 48 invitation](https://www.instagram.com/reel/DhPNT6yPS-N/). The original reel is linked below the player. Visitors can see the media without loading Instagram. Playback and seeking use same-origin HTTP byte ranges.

The photos and video are from a previous club event. The organizer controls the upcoming race date, fees, venue and starting times separately. Confirm rights to use club media before public distribution.

## Run albums and partners

Open **Albums** to sort the archive, jump to a particular run or copy a link such as [Vol. 1](https://mile-plus-run-club-chitwan.binayak-gaut-6211.chatgpt.site/#album-1). A shared link respects the site's existing access policy. The **With media** view lists only volumes with a verified club post or organizer upload. Both **All** orders include every volume. Volumes without media retain their own number and direct link.

| Volume | Source from @mile_plusrc |
| --- | --- |
| 48 | [20 photographs](https://www.instagram.com/p/DhaI4f-j60Y/) |
| 47 | [19 photographs](https://www.instagram.com/p/DhIG5mHCEI5/) and [recap](https://www.instagram.com/reel/DhKsRYUyAoq/) |
| 46 | [12 photographs](https://www.instagram.com/p/Dg4iZEeCL4R/) and [recap](https://www.instagram.com/reel/Dg9Sdp5Pg9T/) |
| 45 | [Recap cover and reel link](https://www.instagram.com/reel/DgsODpgh3u2/) |
| 40 | [Recap cover and reel link](https://www.instagram.com/reel/DfPy9OphmcA/) |
| 27 | [July 25 event poster](https://www.instagram.com/p/DbFO47pD_Jd/) |

The built-in photo sets and covers are listed in src/archive.js and src/app.jsx. These are specific club posts. No photos from other volumes have been used to fill gaps.

The [mobile viewer](https://mile-plus-run-club-chitwan.binayak-gaut-6211.chatgpt.site/mobile) loads the actual website in a 360, 390 or 430 pixel frame on a computer. On phones it uses the available width. Changes in the live viewer affect the site. For a separate offline preview, run `npm run build`, then `node scripts/mobile-file.mjs` and `node scripts/check-mobile-file.mjs`. Open dist/Mile-Plus-Mobile.html. The offline preview uses bundled assets and sample settings. Registration, payments and organizer access are disabled.

Choose **Organizer → Albums**, then a volume or **New volume**. Upload up to 80 images per volume. The browser resizes them to a maximum of 1600 pixels on the longest side. The first upload sets the cover. Use **Set cover** to choose a different uploaded photo. **Remove** requires a second confirmation. You can also add a shared Google Photos album, Google Drive folder or Instagram post. Check external sharing permissions independently.

The Worker stores ordered photo IDs and album links in D1. Uploaded images go to the R2 binding BUCKET when it is connected, otherwise to the photo_files table in D1, up to 350 MB. The local development adapter stores test photos under the ignored .preview-photos/ directory.

The [Vol. 48 partner poster](https://www.instagram.com/p/DhSSnI6iNRN/) lists five gift partners. The scrolling strip displays People’s Choice Handicrafts, Synergy, Mayo Takeaway, Hair n Shanti and Sip and Drip Threads Nepal. Banner slides advance every six seconds. Both animations have pause controls and start paused for visitors who prefer reduced motion.

## Set up manual payments

1. Open the site as the owner and choose **Organizer** in the footer. Confirm the date and meeting point in **Event settings**. The starting values are 24 April 2027 in Chitwan with a 5K for NPR 800, 10K for NPR 1,500 and 21K for NPR 2,500. The exact meeting point is still unspecified. Update this before race day.
2. In **Organizer → Payments**, upload a clear PNG or JPEG of your static, variable-amount Fonepay receiving QR. The browser reads the code locally. It sends the decoded payment instructions and account display name to the site when you activate it. Runners will be able to see that information. Keep other personal information out of the QR.
3. Scan the regenerated preview in a banking app. Check that it shows the intended recipient and accepts an amount you enter. Enter that account name, confirm the checkbox and select **Save and activate QR**. Only use a QR for which you can obtain incoming payment records. Some personal transfers may appear in a separate bank account statement instead of Fonepay Business.
4. Registration stays closed until the club activates a QR. Make a controlled test with your own receiving account and inspect a genuine statement before opening registrations to the public. The site is private until you change its sharing settings. The developer can set up the club owner from the Super Admin profile.

### Manual approval and Gmail alerts

For Gmail without a domain, open [Payment emails](https://mile-plus-run-club-chitwan.binayak-gaut-6211.chatgpt.site/#emails), choose Gmail and follow the numbered instructions. Use a private script project owned by the sending account. Keep the panel open. The copied script contains a private pairing key. Save it in a private Google Apps Script project, deploy as a web app executing as yourself with Anyone access and authorize sending mail. Paste the /exec URL into the private form. The key is already filled in. The server saves the encrypted connection after the signed test succeeds. Confirm delivery in the admin inbox. Google Apps Script quotas apply, typically 100 recipients per day for personal accounts. The admin panel allows retries when delivery fails. To revoke access disconnect email and archive the deployment in Apps Script. To rotate the key archive the old deployment, copy a fresh script after reopening the panel, deploy it and reconnect.

For Resend admin-only testing before domain verification, use `onboarding@resend.dev` and the email address on your Resend account. Runners see decisions in My entry. Once a verified domain sender is connected, new registrations require email and the site sends the decision after manual review.

Open [Organizer → Runners](https://mile-plus-run-club-chitwan.binayak-gaut-6211.chatgpt.site/#reviews) and expand **Payment emails**. Enter your private Gmail destination, a sender on a domain you have verified in Resend, and a Resend sending-only key. Select **Send test email & save**. The site saves settings only after Resend accepts the test. Check Gmail for actual delivery. Never enter a Gmail password. The configuration is encrypted using a separate context with the existing server encryption key. Disconnecting alerts removes the configuration.

1. A runner scans the static QR, pays the exact fee, optionally enters the transaction ID and selects **Confirm payment & register**. This hides the QR and leaves registration pending. The runner also types the remark they used. When email is configured, the inbox set by the Super Admin receives an alert with the runner’s name, phone, email, tier, expected fee, remark and reference.
2. Open **Runners → Review payments**. Filter by category and select **Review payment**. Independently check the receiving account in Fonepay Business. Match the successful incoming credit to the runner, registration reference, date, amount and transaction ID. A screenshot or submitted ID alone is insufficient.
3. Enter the amount and transaction ID from your receiving account. Confirm the check and select **Approve registration**. Only the Admin or Super Admin can do this. If details are wrong, select **Ask runner to check ID**. The runner can resubmit without paying again. Resolve outstanding reviews before replacing the receiving QR.
4. The decision appears in **My entry** and on the site when the runner returns using the original account or browser. An approved entry unlocks the race pass. The runner receives a decision email if they entered an address and email is configured. Provider acceptance does not guarantee inbox delivery. Check **All entries** for email status, and use **Retry email** for failed or unconfigured notices after fixing settings.

If the runner omits the ID, verify the registration code in the payment remarks and enter the bank transaction ID when approving. No payment status is inferred from a QR scan, an email, a receipt or the passage of time. The review queue works even when email delivery is unavailable.

## Development and hosting

Use Node 24 and npm in the project directory.

```sh
npm ci
npm run build
npm run validate
npm test
npm run dev
```

The dev server defaults to http://127.0.0.1:5173. It uses a local SQLite database and a simulated owner. Keep development local and use test inputs. Restart after editing. The test suite uses synthetic data, a generated sample QR, mock email responses and a DOM harness.

The hosted Worker uses Cloudflare D1 with binding DB and the supplied migrations in drizzle/. Keep the original migration history. The Sites platform supplies trusted identity headers. The stable site user ID owns profiles and entries. The verified email is used for staff roles. The SUPER_ADMIN_EMAIL secret identifies the developer. Older deployments can use ORGANIZER_EMAIL as a fallback. CLUB_ADMIN_EMAIL is an optional initial owner value. A saved or revoked Admin assignment in D1 takes precedence. Do not expose this Worker behind an ingress that accepts arbitrary identity headers. Replace that authentication before moving to another host. The .openai/hosting.json project ID belongs to the original site.

Configure SUPER_ADMIN_EMAIL and a private FONEPAY_CONFIG_KEY consisting of 32 random bytes encoded as 64 lowercase hexadecimal characters in the hosting secrets. This existing encryption key protects the email configuration. It is not a payment provider credential. Preserve this key across deployments. Changing or losing it makes the encrypted credential set unreadable. The local demo intentionally lacks this key. Never enter live credentials in the local demo. Do not place secrets in source or the build archive.
