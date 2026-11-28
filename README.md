# Rememoi

A long-term memory site for agent conversations, built with **Next.js 16** and inspired by the design of [Astro Theme Pure](https://github.com/cworld1/astro-theme-pure). It records and organizes session notes, decisions and occasional essays, with a database-backed admin editor and a small JSON API.

![Rememoi home page](docs/preview-home.jpg)

## What is inside

- **Faithful design port** — the same design tokens, typography scale, animated post previews, table of contents, code blocks, tags and archive views.
- **Markdown & MDX** — GFM, footnotes, tables, task lists, KaTeX math, Shiki syntax highlighting with dual themes, line highlight/diff notation, titles, copy buttons and automatic code collapse.
- **Content pipeline** — posts live in a libSQL/SQLite database. `content/memory/**` is used to seed the database on first run.
- **Writing admin** — GitHub OAuth (or a local development login), post CRUD, drafts, private posts, publishing, cover and inline image uploads, a Markdown editor and a real site preview.
- **Private memory** — a signed-in-only `/private-memory` list with tags, languages and pagination, linked from the account menu.
- **Search** — a generated JSON index searched client-side with Fuse.js.
- **SEO plumbing** — canonical URLs, Open Graph/Twitter metadata, JSON-LD (BlogPosting, BreadcrumbList, Person, WebSite), RSS, sitemap, robots.txt and a web manifest.
- **Optional comments** — Waline, disabled until you provide a server URL.
- **Optional analytics** — GA4 and/or self-hosted Umami page views plus search and share events, each enabled with its own build-time variables.

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 App Router, React 19 server components |
| Styling | Tailwind CSS v4, design tokens ported from Astro Theme Pure |
| Content | Markdown/MDX + libSQL (SQLite locally, Turso in production) |
| Rendering | `next-mdx-remote/rsc`, remark/rehype, Shiki, KaTeX |
| Editing | Protected `/admin` area with a Markdown editor |
| Auth | Auth.js v5 (GitHub OAuth, allowlist) + local dev credentials |
| Search | Fuse.js + `/search-index.json` |
| Comments | Waline (optional) |

![Post page](docs/preview-post.jpg)

## Quick start

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

Open <http://localhost:3000>. `pnpm dev` creates the database from `content/memory` automatically. In development a local admin login is available at `/admin/login`:

- username: `admin`
- password: `rememoi` (change it with `ADMIN_DEV_PASSWORD`)

The local login is **disabled in production** unless you explicitly set `ENABLE_DEV_LOGIN=true`. Configure GitHub OAuth for production (see below).

The user icon in the site header opens the same login page. After signing in it becomes your avatar (the GitHub profile image for GitHub sign-ins) with a menu linking to `/admin` and to sign-out. Signing in from the header returns you to the homepage; starting at `/admin` brings you back to the admin after signing in.

### Requirements

- Node.js 20+
- pnpm 9+ (the project uses pnpm; npm/yarn should also work)

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | production | Canonical site URL, e.g. `https://rememoi.example.com`. Defaults to `http://localhost:3000`. |
| `NEXT_PUBLIC_GA_ID` | no | Google Analytics 4 measurement ID (`G-XXXXXXXXXX`). Analytics stays off when empty. Inlined at build time. |
| `NEXT_PUBLIC_UMAMI_SCRIPT_URL` | no | Self-hosted Umami instance URL, e.g. `https://umami.example.com` (a full `script.js` URL also works). Inlined at build time. |
| `NEXT_PUBLIC_UMAMI_WEBSITE_ID` | no | Umami website ID (UUID) from Settings → Websites. Umami stays off unless both Umami variables are set. Inlined at build time. |
| `DATABASE_URL` | no | libSQL URL. Defaults to `file:./data/rememoi.db`. Use `libsql://...` for Turso. |
| `DATABASE_AUTH_TOKEN` | for remote | Token for the remote libSQL database. |
| `AUTH_SECRET` | production | Secret used to sign sessions. Generate with `openssl rand -base64 32`. |
| `REMEMOI_API_TOKEN` | for API writes | Bearer token for create/update/upload and agent access. Generate with `openssl rand -base64 32`. |
| `AUTH_GITHUB_ID` | production | GitHub OAuth app client ID. |
| `AUTH_GITHUB_SECRET` | production | GitHub OAuth app client secret. |
| `ADMIN_GITHUB_LOGINS` | production | Comma-separated GitHub usernames allowed into `/admin`. |
| `ADMIN_DEV_PASSWORD` | no | Password for the local development login. Defaults to `rememoi`. |
| `ENABLE_DEV_LOGIN` | no | Set to `true` to enable the local login in production. |
| `MEDIA_DRIVER` | no | Image store: `db` (default) or `cos`. |
| `COS_SECRET_ID` | for COS | Tencent Cloud secret ID. Server-only. |
| `COS_SECRET_KEY` | for COS | Tencent Cloud secret key. Server-only. |
| `COS_BUCKET` | for COS | Bucket name including APPID, e.g. `rememoi-1250000000`. |
| `COS_REGION` | for COS | Bucket region, e.g. `ap-guangzhou`. |
| `COS_KEY_PREFIX` | no | Object key prefix. Defaults to `rememoi/media`. |
| `NEXT_PUBLIC_WALINE_SERVER` | no | Waline server URL. Comments stay hidden when empty. |

> `NEXT_PUBLIC_*` variables are inlined at build time. Set them before `pnpm build`. Server-only variables such as `AUTH_SECRET` are read at runtime.

### GitHub OAuth

1. Create an OAuth app in GitHub → Settings → Developer settings.
2. Set the authorization callback URL to `https://your-domain.com/api/auth/callback/github` (for local development use `http://localhost:3000/api/auth/callback/github`).
3. Put the client ID/secret in `.env.local`, set `AUTH_SECRET`, and set `ADMIN_GITHUB_LOGINS` to your GitHub username.
4. Restart the app and open `/admin`.

If the auth variables are missing, `/admin` shows a setup card instead of the editor. The public site is unaffected.

### Google Analytics

Analytics is opt-in: leave `NEXT_PUBLIC_GA_ID` empty and the site never contacts Google. Umami (below) is independent; either one can be enabled alone, or both together.

1. Create a GA4 property and copy its measurement ID (`G-XXXXXXXXXX`).
2. Set `NEXT_PUBLIC_GA_ID` in `.env.local`, or in `.env.production` before a production build, then rebuild — `NEXT_PUBLIC_*` values are baked in at build time.
3. Open the site and watch Realtime in GA4.

The integration sends one `page_view` per route, including client-side navigations and query strings, a debounced `view_search_results` event from `/search`, and `share` events for the copy-link, QR-code and social share buttons. `/admin`, `/preview` and `/api` are excluded.

Two things to keep in mind:

- gtag.js is served from `googletagmanager.com`. Visitors whose network cannot reach Google (for example mainland China without a proxy) are not counted.
- For the Docker deployment, `make build` reads `NEXT_PUBLIC_GA_ID` from `.env.production` and passes it to the build. Setting it only in the server's runtime environment is too late, because the value is compiled into the client bundle.

### Umami (self-hosted)

Umami is a cookie-free analytics tool you host yourself, so the data stays on your server and visitors whose network cannot reach Google are still counted. The site loads the tracker from your Umami instance and sends page views and events straight back to it.

1. In Umami, open **Settings → Websites → Add website**, enter the site domain (`rememoi.com`), then open the new website and copy its **Website ID** (a UUID).
2. Set both variables in `.env.production` before `make build` (or in `.env.local` for a local test):

   ```dotenv
   NEXT_PUBLIC_UMAMI_SCRIPT_URL=https://stats.rememoi.com
   NEXT_PUBLIC_UMAMI_WEBSITE_ID=00000000-0000-0000-0000-000000000000
   ```

3. Rebuild and redeploy. Like the GA ID, these values are compiled into the client bundle, so restarting the container is not enough.
4. Open the site and watch **Realtime** in Umami. Page views, referrers and events should appear within a few seconds.

Notes:

- `NEXT_PUBLIC_UMAMI_SCRIPT_URL` accepts the instance URL or a full tracker URL. The full form is needed when the tracker is renamed with `TRACKER_SCRIPT_NAME` or served from a CDN.
- Umami tracks App Router navigations by itself, query strings included. A `before-send` hook drops `/admin`, `/preview` and `/api`, so admin and preview traffic never reaches the dataset.
- The existing `view_search_results` and `share` events are forwarded to Umami as event data.
- Serve Umami over HTTPS on a subdomain of the site’s registrable domain (for example `stats.rememoi.com` via Caddy). Same-site delivery avoids cross-site restrictions, but it is still a separate origin, and ad-blocker rules that match `script.js` can still drop the tracker; rename the script and proxy `/api/send` through the main domain if that becomes a problem.
- To retire Umami, empty both variables and rebuild. The privacy text on `/terms` is rendered from the enabled providers, so it follows automatically.

## Writing

### In the admin editor

Go to `/admin`, create a post, write in Markdown or MDX, upload a cover image, save it as a draft or private post, open the preview, and publish when it is ready.

- **Drafts** are excluded from the public site in production. During development they are visible on the public site with a `(Draft)` badge, matching the original theme's behavior.
- **Private posts** are hidden everywhere public: site lists, article URLs, feeds, search and sitemap. They remain available in the admin area, through the protected preview, and in the signed-in-only `/private-memory` list.
- **Preview** (`/preview/[id]`) is protected and renders the real article layout, including interactions.
- **Uploads** use the database by default and are served through `/api/media/[id]` with immutable caching. Set `MEDIA_DRIVER=cos` to put new images in a private Tencent COS bucket; the app proxies them through `/api/media/[id]` without a public bucket or CDN. Old database-backed images keep working.
- **Publishing** invalidates the public pages, RSS, search index and sitemap with `revalidatePath`.
- **Container startup** invalidates the public page cache once the app responds, replacing the seed-database snapshot baked into the image with the live volume.

### Object storage (COS)

For production, images can live in Tencent COS and be served through a CDN. The database keeps only metadata (`storage`, `storage_key`, MIME type, size, dimensions); the bytes go to COS.

```dotenv
MEDIA_DRIVER=cos
COS_SECRET_ID=...
COS_SECRET_KEY=...
COS_BUCKET=rememoi-1250000000
COS_REGION=ap-guangzhou
COS_KEY_PREFIX=rememoi/media
```

Setup:

1. Create a COS bucket and keep it **private read/write**.
2. Grant the server identity only `cos:PutObject`, `cos:DeleteObject` and `cos:GetObject` on the configured prefix.
3. Set the environment variables and restart the app. New uploads return `/api/media/<id>` and are written to the `images` table with `storage='cos'` and the object key.
4. The app reads private objects with the server credentials and streams them through `/api/media/<id>`; no public bucket, CDN or origin authentication is required.

Notes:

- Object keys use `COS_KEY_PREFIX/<year>/<month>/<uuid>.<ext>`; keys are immutable, so browser caching is safe.
- `GET /api/media/<id>` serves both database-backed blobs and private COS objects. COS-backed rows are proxied, not redirected to a public URL.
- Existing database images are **not** moved automatically. They continue to be served from the database; add a backfill script if you want to migrate them.
- Uploads are server-side; COS CORS is only needed if you later add direct browser-to-COS uploads.
- There is no image-delete endpoint yet, so objects are not automatically removed. Use COS lifecycle rules or a cleanup script if needed.
- The proxy consumes application-server bandwidth; add a CDN in front only when traffic justifies it.

### Seeding from Markdown

`content/memory/**` is the initial content source. Run:

```bash
pnpm db:setup   # creates tables; seeds only when the database is empty
pnpm db:seed    # DESTRUCTIVE: clears posts and re-imports content/memory
```

Once you edit a post in the admin area, the database is the source of truth. The Markdown files are kept as portable fixtures and are not automatically overwritten.

A seed post looks like this:

```md
---
title: 'Hello, Rememoi'
description: 'A small place for the things worth remembering.'
publishDate: 2026-11-02
updatedDate: 2026-11-06
tags: [notes, personal]
language: 'en'
pin: true
comment: true
heroImage: { src: './cover.jpg', color: '#659EB9', width: 1600, height: 1000 }
---

Your content starts here.
```

Relative image paths (`./cover.jpg`, `./figure.jpg`) resolve to `/memory-media/<slug>/<file>` in `public/`. You can also use absolute URLs or paths.

### MDX components

Available inside `.mdx` posts without imports:

`<Aside>`, `<Collapse>`, `<Tabs>`, `<TabItem>`, `<Steps>`, `<Spoiler>`, `<Timeline>`, `<Button>`, `<Card>`, `<Label>`, `<Icon>` and `<Quote>`.

````mdx
<Aside type='tip'>
A short note that deserves its own block.
</Aside>

<Steps>

1. Write the first draft.
2. Read it out loud.
3. Publish.

</Steps>

<Tabs syncKey='stack'>

<TabItem label='Next.js'>

Rendered with server components.

</TabItem>

<TabItem label='Database'>

Stored in libSQL.

</TabItem>

</Tabs>
````

Code fences support an optional title and Shiki notation comments:

````md
```ts title="src/lib/posts.ts"
const posts = await getVisiblePosts() // [!code highlight]
```
````

### Languages

`language` is a canonical code, not free text:

| Code | Label | Aliases |
| --- | --- | --- |
| `zh-CN` | 中文 | `zh`, `cn`, `chinese`, `中文`, `简体中文` |
| `en` | English | `en-US`, `english`, `英文` |

- The admin editor uses a select, and the API validates and normalizes the value.
- Legacy values such as `English` / `中文` are normalized on read and by `pnpm db:setup`.
- Every language gets a filtered index page: `/memory/language/en`, `/memory/language/zh-CN` (paginated when needed).
- `GET /api/posts?language=en` filters the public API; the search page also has a language filter.
- Article pages render a `lang` attribute and an `openGraph.locale` (`en_US` / `zh_CN`); the document language is synced after hydration.

### UI language

The interface supports English and Chinese. On a first visit it follows the
browser language (`navigator.languages`); the button in the header toggles the
locale and stores the choice in `localStorage`. UI labels, the admin area and the
About and Projects page copy are translated; article body content keeps its original language.

## API

### Public

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/posts?tag=&language=&page=1&limit=10` | Published posts, paginated. `language` accepts `zh-CN` or `en`; `limit` is capped at 50. |
| `GET` | `/api/posts/<slug>` | A published post, including rendered headings and reading time. |
| `GET` | `/search-index.json` | Search index used by `/search`. |
| `GET` | `/rss.xml` | RSS 2.0 feed with full post HTML. |
| `GET` | `/sitemap.xml` | Sitemap for static pages, posts and tags. |
| `GET` | `/robots.txt` | Robots rules (admin and admin APIs are disallowed). |
| `GET` | `/api/media/<id>` | Image uploaded through the admin editor. Redirects to the CDN for COS-backed images. |

### Write API (authenticated)

| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/posts` | Create a post. JSON body validated with Zod. |
| `PATCH` | `/api/posts/<slug>` | Partially update a post. Omitted fields are preserved. |
| `GET` | `/api/admin/posts` | All posts, including drafts and private posts (summaries). |
| `GET` | `/api/admin/posts/<id>` | One post with body. |
| `PATCH` | `/api/admin/posts/<id>` | Update a post by id. |
| `DELETE` | `/api/admin/posts/<id>` | Delete a post. |
| `POST` | `/api/admin/revalidate` | Invalidate every cached public page. Used after a container start, when the ISR cache was built from the image seed rather than the live database. |
| `POST` | `/api/admin/upload` | `multipart/form-data` with a `file` field. JPEG/PNG/WebP/GIF/AVIF, max 8 MB. Returns `data.url`, which may be `/api/media/<id>` or a COS/CDN URL. |

Write requests accept either the Auth.js admin session cookie (the browser editor) or a server-side bearer token:

```http
Authorization: Bearer <REMEMOI_API_TOKEN>
```

Set `REMEMOI_API_TOKEN` in the server environment. Unauthenticated write requests return `401`, and `503` is returned when neither a session provider nor an API token is configured. Invalid payloads return `422` with a list of issues.

Create/patch payload:

```json
{
  "title": "A new post",
  "slug": "a-new-post",
  "description": "One or two sentences.",
  "body": "## Hello\n\nMarkdown or MDX goes here.",
  "format": "mdx",
  "status": "draft",
  "pinned": false,
  "commentsEnabled": true,
  "language": "en",
  "tags": ["notes", "nextjs"],
  "heroImage": { "src": "/api/media/<id>", "width": 1600, "height": 1000, "color": "#659EB9" },
  "publishDate": "2026-11-07T12:00:00.000Z",
  "updatedDate": null
}
```

`PATCH` accepts any subset of these fields. `status` is one of `draft`, `published` or `private`; private posts are never exposed publicly. Slugs are validated against `^[a-z0-9]+(?:-[a-z0-9]+)*$` and made unique automatically.

```bash
export REMEMOI_API_TOKEN=<long-random-value>

curl -X POST http://localhost:3000/api/posts \
  -H "Authorization: Bearer $REMEMOI_API_TOKEN" \
  -H "Content-Type: application/json" \
  -d @post.json

curl -X PATCH http://localhost:3000/api/posts/a-new-post \
  -H "Authorization: Bearer $REMEMOI_API_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"status":"published"}'
```

Creating or updating a post revalidates the public pages, RSS, search index and sitemap automatically.

## Agent skill (DSH)

The repository ships a DSH-compatible skill at `.dsh/skills/rememoi-api`. It wraps the read/write endpoints in a small CLI so an agent can list, read, create, update and upload assets without constructing requests by hand.

Install it for the current user:

```bash
mkdir -p ~/.dsh/skills
ln -s "$PWD/.dsh/skills/rememoi-api" ~/.dsh/skills/rememoi-api
```

DSH also discovers skills under a project's `.dsh/skills` directory; placing or symlinking the skill there works as well. The skill is loaded as `rememoi-api` in the session catalog.

```bash
export REMEMOI_BASE_URL=http://localhost:3000
export REMEMOI_API_TOKEN=<server token>

node ~/.dsh/skills/rememoi-api/scripts/rememoi.mjs list --limit 5
node ~/.dsh/skills/rememoi-api/scripts/rememoi.mjs get hello-rememoi
node ~/.dsh/skills/rememoi-api/scripts/rememoi.mjs create --file post.json
node ~/.dsh/skills/rememoi-api/scripts/rememoi.mjs update hello-rememoi --file patch.json
```

The full instructions, payload examples and troubleshooting live in [`.dsh/skills/rememoi-api/SKILL.md`](.dsh/skills/rememoi-api/SKILL.md).

## Project structure

```
content/memory/           Markdown/MDX seed posts + their media references
.dsh/skills/rememoi-api/ DSH agent skill (SKILL.md + API CLI)
docs/                   README preview images
public/                 Static assets, seed media, tool icons, favicons
scripts/
  db-setup.ts           Create tables and import seed posts
  generate-assets.py    Regenerate the covers, avatar, social card and favicons
src/
  app/
    (site)/             Public pages (home, memory, tags, archives, about, projects, search, terms, preview)
    admin/              Admin login, dashboard and editor
    api/                Public and admin API route handlers
    rss.xml/  …         Feed and index routes
  auth.ts               Auth.js configuration
  components/           UI, site chrome, content and MDX components
  config/               Site configuration
  lib/                  Database, posts service, media storage, markdown pipeline, validation, utilities
  types/                Shared types
```

## Scripts

| Command | Description |
| --- | --- |
| `pnpm dev` | Set up the database, then start the dev server. |
| `pnpm build` | Set up the database, then build for production. |
| `pnpm start` | Start the production server. |
| `pnpm db:setup` | Create tables and seed only when the database is empty. |
| `pnpm db:seed` | Clear posts and re-import `content/memory`. |
| `pnpm typecheck` | TypeScript checks. |
| `pnpm lint` | ESLint (Next.js + React rules). |
| `pnpm format` | Format with Prettier. |

## Deployment

### Vercel + Turso (recommended)

1. Create a Turso database and get its URL and token.
2. Set `DATABASE_URL`, `DATABASE_AUTH_TOKEN`, `NEXT_PUBLIC_SITE_URL`, `AUTH_SECRET`, `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET` and `ADMIN_GITHUB_LOGINS` in Vercel.
3. Deploy. The build runs `pnpm db:setup`, which creates the tables and seeds the initial content if the database is empty.
4. Add the production callback URL to the GitHub OAuth app.

The SQLite driver also works on a VPS with a persistent volume; do not use a local `file:` database on a serverless platform where the filesystem is ephemeral.

### Self-hosting

```bash
pnpm install
pnpm build
pnpm start
```

Set the environment variables from the table above. By default uploaded images live in the database; with `MEDIA_DRIVER=cos` they live in COS and the database stores only metadata.

## Customisation

- **Site metadata / navigation / footer / integrations** — `src/config/site.ts`.
- **Colours and typography** — `src/app/globals.css` (the `:root` and `.dark` token blocks are a direct port of the Astro theme).
- **Public pages** — `src/app/(site)`.
- **Admin UI** — `src/components/admin` and `src/app/admin`.
- **Fonts** — the site loads [Satoshi](https://www.fontshare.com/fonts/satoshi) from Fontshare with system fallbacks. Replace the `<link>` in `src/app/layout.tsx` if you prefer another face.
- **Generated artwork** — run `python3 scripts/generate-assets.py` (requires Pillow and numpy) to regenerate covers and social assets.

## Security notes

- Keep `AUTH_SECRET` secret and always set `ADMIN_GITHUB_LOGINS`; without an allowlist GitHub sign-in is denied.
- The local credentials login is a development convenience. Only enable it in production when you understand the risk (`ENABLE_DEV_LOGIN=true` + a strong `ADMIN_DEV_PASSWORD`).
- Uploaded files are limited to raster image types, parsed with sharp, and capped at 8 MB. SVG uploads are intentionally rejected.
- COS credentials are server-only. Use a least-privilege key, keep the bucket private, and never expose `COS_SECRET_ID` / `COS_SECRET_KEY` to the browser or commit them.
- Admin content is trusted: MDX expressions run on the server. Do not grant admin access to untrusted authors.
- `REMEMOI_API_TOKEN` grants full write access (create, update, upload, delete via admin endpoints). Keep it server-side, send it over HTTPS only, rotate it if leaked, and never expose it in client bundles or committed files.
- The API has no CORS layer and is intended for server-side automation; browser callers use the session cookie instead.

## Credits & license

The visual design, component structure and much of the CSS are derived from [Astro Theme Pure](https://github.com/cworld1/astro-theme-pure) by [CWorld](https://github.com/cworld1), licensed under Apache-2.0. This Next.js implementation is released under the same license; see [LICENSE](LICENSE).

The avatar, covers and social card are generated procedurally for this project. Demo posts are written for Rememoi.

The tornado mark is from [Lucide](https://lucide.dev/icons/tornado) and is used under the ISC License; see [LICENSES/lucide.txt](LICENSES/lucide.txt).
