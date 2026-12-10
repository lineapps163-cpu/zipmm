# ZIPMM — Webtoon Universe

A responsive webtoon discovery and reading platform prototype.

## Current prototype
- Responsive dark interface for mobile and desktop
- Featured and trending comic catalogue (sample/demo entries)
- Genre filtering and title/genre search
- Comic preview reader with vertical scrolling panels
- Local bookmark library using browser localStorage
- PWA manifest and service worker foundation

## Run locally
Open `index.html` in a browser, or serve this folder with any static web server.

## Deploy with GitHub Pages
1. Open repository **Settings → Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**.
3. Select **main** and **/(root)**, then Save.
4. Wait for GitHub Pages to publish the site.

## Community preview added
- Stories Feed entry point (publishing UI is planned for backend connection)
- Community post composer with local image preview, likes, comments, and share action
- Creator follow preview saved in this browser
- Notifications and message preview
- Creator Studio and Admin Dashboard preview panels

These community interactions are currently browser-local demonstrations, not shared across users. Real sign-in, cloud uploads, stories, realtime chat, notifications, creator publishing, and secure admin permissions require a backend such as Supabase with database, authentication, storage, and row-level security. Never place service-role or private API keys in this repository.
