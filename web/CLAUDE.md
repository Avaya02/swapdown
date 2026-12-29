@AGENTS.md

# The website

Next.js App Router, TypeScript and Tailwind. Two public pages: the landing page (`/`) and the result on real data (`/results`). The hosted app's pages are under `/app`, behind the login at `/login`.

- Check with `npm run lint && npm run build`, then look at the page at phone, tablet and desktop width.
- Avaya wants only real data on the site (2026-12-30): no invoices, no made-up examples, no live demo. The order of the landing page: hero, the real result, how a job changes hands, when an answer fails, start. Details belong on `/results`.
- Few numbers, and only real ones from `src/lib/training-run.json`. The text behind them belongs to a company, so it is never shown.
- The site is dark only. Use the colours and easing defined in `src/app/globals.css`; don't add new ones in a component.
- Every view that loads data needs a loading, an empty and an error state. Respect reduced motion.
- Never show a button for something that doesn't exist yet.
- The public pages call no server. The router's demo API still exists in the kit, but the site does not use it.

## The hosted app's pages

- They exist only when `SWAPDOWN_APP_API_URL` is set. Without it, `/login` and `/app` are a 404 and the header has no "Log in". On Vercel it goes with `SWAPDOWN_PROXY_SECRET`, and both must be set before the build.
- The browser calls `/app-api/...` on this same site and `src/proxy.ts` passes it on, so the login cookie needs no cross-site rules. Use `useApp` and `callApp` from `src/lib/app.ts`. A 401 sends the visitor to `/login?next=…` and back afterwards.
- `null` in a measurement shows as "not measured", never as zero.
- Run them with `npx next dev -H localhost`: without `-H`, everyone on the same Wi-Fi can open the login page.
