@AGENTS.md

# The website

Next.js App Router, TypeScript and Tailwind. Two public pages with no login: the landing page (`/`) and a read-only console (`/console`). The hosted app's pages are under `/app`, behind a login.

- Check with `npm run lint && npm run build`, then look at the page at phone, tablet and desktop width.
- The landing page has no invoices and one score. It explains the product in this order: hero, before and after, how a job changes hands, when an answer fails, versions that were turned away, start. Everything else belongs in the console.
- Few numbers, and only real ones from `src/lib/training-run.json` or the API. The before-and-after example in `src/lib/swapExample.ts` is made-up text with the models' real output, and the page says so.
- The site is dark only. Use the colours and easing defined in `src/app/globals.css`; don't add new ones in a component.
- Every view that loads data needs a loading, an empty and an error state. Respect reduced motion.
- Never show a button for something that doesn't exist yet.
- Text a visitor pastes runs only the student and the checker, never a paid model. `/api/try` is limited per visitor.
- The console reads one snapshot, `demo-data/demo/console.json`, through the API. `swapdown demo-export` writes it.
- `NEXT_PUBLIC_API_URL` must be set in Vercel when the site builds, or the live site calls localhost.

## The hosted app's pages

- They exist only when `SWAPDOWN_APP_API_URL` is set. Without it, `/app` is a 404. On Vercel it goes with `SWAPDOWN_PROXY_SECRET`, and both must be set before the build.
- The browser calls `/app-api/...` on this same site and `src/proxy.ts` passes it on, so the login cookie needs no cross-site rules. Use `useApp` and `callApp` from `src/lib/app.ts`.
- `null` in a measurement shows as "not measured", never as zero.
- Run them with `npx next dev -H localhost`: without `-H`, everyone on the same Wi-Fi can open the login page.
