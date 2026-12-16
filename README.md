# Send a Flower

Create a seeded 3D bouquet, add a plain-text note and optional photo, then generate a recipient link, a looping WebP, a still WebP and an Open Graph image. The browser renders all three assets. The recipient needs no account.

## Static demo

After `npm ci`, run `npm run demo` and serve the generated `send-a-flower/` directory with `python3 -m http.server 3132 --bind 127.0.0.1 --directory send-a-flower`. This build does not require the Next.js server.

The `#3` link carries the seed, mood, font and only the color and card edits needed to reconstruct the gift. Custom text increases URL length. Anyone with the link can read it. Keep the mood palettes and suggested messages stable for existing links. The viewer also reads `#v1=` and `#v2=` links.

There is no real checkout, photo upload, server storage, Claude call, share logging or personalized OG image in this build. The Sticker tab previews the animation without creating a file. Only the final Share step and recipient viewer generate a downloadable WebP, using a bundled WebAssembly encoder when native WebP export is unavailable. This is a demo UI restriction, not a payment boundary. Git push deployments are disabled so publishing remains a separate approval.

## Test checkout

Both builds use **Bouquet → Card → Checkout → Share**. Review the note and one-time $0.99 USD total, select a simulated Apple Pay, Google Pay or card payment, then choose **Simulate payment**. No wallet opens, no payment details are collected and no message is sent automatically. **Edit card** returns to the draft. Check **Simulate a decline** to test a failed attempt followed by a retry.

The static demo simulates success in memory. Next.js uses the server-side mock order flow. Neither build accepts money. A real checkout requires persistent orders, provider verification and idempotent fulfillment before unlocking the gift.

## Local run

Use a current Node.js LTS (22.12+ or 24) and npm. No accounts or keys are needed.

```sh
npm ci
LOCAL_MOCK=1 NEXT_TELEMETRY_DISABLED=1 npm run dev -- -H 127.0.0.1
```

Open `http://127.0.0.1:3000` in a WebGL2 browser such as Chrome. Pick a mood, create the bouquet, edit the card and optionally add a photo. Check consent for a photo, then use mock checkout. **No charge is made.** Open the viewer to see the recipient experience and download both WebPs.

Local gifts live in one server process. Restarting it loses the links, uploads, orders and events. Loopback links do not work on another device. Sharing controls open real OS/app share surfaces; do not send, publish or deploy without Ben's approval.

## Offline viewer

`npm run offline` builds `offline/index.html`, `view.css`, and `view.js` with local fonts and no network dependencies. On the card step, open **Local preview without photo**. Append the entire `#r=...` fragment to the file URL of `offline/index.html` to view the same design without a server. The fragment is base64url UTF-8 JSON `{recipe,card}`. It is not encrypted. Photos and generated assets are deliberately excluded. The local preview does not upload the photo.

## Checks

```sh
npx playwright install chromium
npm run typecheck
npm test
LOCAL_MOCK=1 NEXT_TELEMETRY_DISABLED=1 npm run build
npm run e2e
```

Playwright builds the offline viewer, starts the built Next.js app on loopback port 3120 with mocks forced, and exercises consent, mock payment, SSR metadata, photo, card, download, mobile layout and a local file preview. It writes the recipient screenshot under `test-results/`. Sharp checks animation timing, dimensions, alpha, loop and byte limits; unit tests also decode independent VP8L and VP8+ALPH frames. Tests never invoke a share target.

## Server configuration

Set variables only in the server environment or an ignored `.env.local`. Never prefix a secret with `NEXT_PUBLIC_`. No service configuration is required for local testing.

| Variable | Purpose |
| --- | --- |
| `LOCAL_MOCK=1` | Force mock recipes and memory storage even with service credentials. Also enable mock payment in a local production build. Never use on a public deployment. |
| `ANTHROPIC_API_KEY` | Optional, server only. When unset, recipes use Mulberry32 and the requested mood and recognized English color words. Mock mode does not interpret arbitrary prose. |
| `RECIPE_MODEL` | `claude-opus-5-5` by default, or `claude-haiku-5-5`. Only mood, hints, colors and seed go to the model, never card fields or photos. |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Optional server adapter for Postgres and private Storage. Without a URL, the app uses memory. The migration in `supabase/migrations` is not applied automatically. |
| `APP_ORIGIN` | Optional absolute origin for SSR previews. Otherwise uses request host and scheme. |

The SDK adapter uses `beta.messages.create` and `betaZodOutputFormat`, low effort and the `server-side-fallback-2026-07-01` beta. It checks `stop_reason` before inspecting content. Missing credentials fall back to mock; provider errors and incomplete outputs do not silently become successful Claude responses. The recipe limiter is per process (12 requests/session and 40 per IP per minute); production needs trusted proxy configuration and shared counters.

## Data and limits

- The recipe schema clamps finite numeric ranges, reserves at least one bloom per variety, and rejects malformed fields. The database enforces a unique SHA-256 design fingerprint. Insertion retries with incremented uint32 seeds for three total attempts. The final accepted recipe is used for rendering.
- Checkout reserves a random 144-bit ID. Orders transition `pending` to `paid` before saving the bouquet, then `fulfilled` when all three assets are stored. Draft links and downloads are not public. Mock payments are enabled in development or forced local mode only. A single bouquet is priced at USD 0.99; mock checkout does not charge anyone. Credits are schema-only.
- Saved gifts use bearer links: anyone with a link can see the note, photo and assets, and the photo can appear in link previews. Photo preparation crops and re-encodes locally; only after consent and checkout does the app upload it to the configured store (localhost in mock mode). Supabase uses private Storage, signed uploads and seven-day signed reads. `DELETE /api/bouquets/:id` requires the original sender session and removes the gift and its stored files. No account recovery or deletion UI yet.
- Channel logs contain a bouquet reference, channel and time only. WhatsApp and SMS events indicate opening a composer, not verified delivery. Web Share includes the file only when supported. A browser-shared WebP is **not** an installed native WhatsApp sticker pack.
- Safari/WebP server rendering is a stub. Use desktop Chrome for export. Real payments, price packs, native sticker distribution, physical-device frame rates, and real WhatsApp previews remain open. Supabase and live Claude require separate approved integration checks.
