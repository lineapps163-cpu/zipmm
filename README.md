# ZIPMM — Webtoon Universe

Responsive Webtoon reading and community platform.

## Community backend (connected)
- Supabase email/password sign-up and sign-in.
- Public ZIPMM profile names and avatars.
- Owner-only official posts, image/video attachments, and 24-hour Stories.
- Authenticated readers can Like, Comment, Follow, Share, and send private messages.
- Facebook-style sharing: Facebook share link, device share sheet (including Messenger where available), and Copy Link.
- Realtime feed, chat, and notification updates.
- Row Level Security policies restrict publishing and media uploads to the ZIPMM owner account.

## Important setup
1. GitHub Pages: **Settings → Pages → Deploy from a branch → main → /(root)**.
2. Supabase Auth: configure the project Site URL and allowed Redirect URLs to your GitHub Pages address.
3. Email/password signup may require users to confirm their email before they can sign in.
4. `supabase-config.js` contains only the public Supabase URL and publishable key. Never put a service-role or secret key in this repository.
5. The owner account is recognized through the existing `profiles.role = 'owner'` record. Do not promote users from the browser; role changes must be made securely in Supabase.

## Social rules
- Only the ZIPMM owner can publish official posts and Stories.
- Other signed-in members can Like, Comment, Follow, and Chat.
- Sharing opens Facebook's share page, the device share sheet, or copies a public post link.
- Private messages are visible only to conversation members.

## Current prototype areas
- The home page comic catalogue and reader still include sample/demo Webtoon entries.
- The Community page is connected to the live Supabase backend.
- Full owner Webtoon series/episode/panel publishing and replacing the demo catalogue is the next development stage.

## Run locally
Open `index.html` through a local static web server. The Supabase project URL and publishable key are configured in `supabase-config.js`.
