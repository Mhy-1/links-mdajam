# Links

My calling card on the web: a name in two languages, five links and one mark. The mark is cut in ruled lines, the way portraits are engraved on banknotes. On a wide page the rules between the links run through it, and a link lights the lines that cross its row.

[Open the page](https://links.mdajam.com/) · [Read the engine](src/engine)

![A dark blue page with the name Mshary Dajam in English on the left and in Arabic on the right. Below it, five links in both languages are separated by thin gold rules that run through a large MD mark made of fine gold lines.](docs/page.png)

A link can also appear and disappear by itself, like a ticket sale or a live stream. The page gets that right while it is left open, reopened from a saved copy, or offline.

## Engineering decisions

| Question | Decision |
| --- | --- |
| When is a link visible? | From its start up to, but not including, its end. Two links that meet at noon never overlap and never leave a gap. A date that cannot be read hides the link. [`schedule.ts`](src/engine/schedule.ts) |
| How does an open page notice? | It sleeps for at most a minute at a time and reads the real clock on waking. That avoids the 24.8 day limit of `setTimeout` and timers that stop while a laptop sleeps. A hidden tab sets no timers. [`wake.ts`](src/engine/wake.ts), [`session.ts`](src/page/session.ts) |
| How old may a saved copy be? | Dates travel with the copy, so age alone never makes a scheduled link wrong. The copy is shown at once and refreshed. If that fails, it stays with a note, for up to thirty days. [`snapshot.ts`](src/engine/snapshot.ts) |
| How is time tested? | What the page shows is one function of three things: the links, what the server last said, and the time. The engine may not read the clock, the DOM or the network, and the linter enforces it, so a test can put it at any moment. [`page-view.ts`](src/engine/page-view.ts) |
| Can the offline worker serve an old release? | Its cache is written once, at install, with the files of one build. It never stores the link list, an image from another site or an error. [`service-worker.js`](src/service-worker.js) |
| Where do the links come from? | From [`links.json`](public/links.json), served next to the page. The first version read them from a separate server and showed nothing once that server was gone, so there is no longer one to lose. [`load-links.ts`](src/data/load-links.ts) |
| How is the mark drawn? | While building, from the outline in [`mark.svg`](build/mark.svg). A ruled line swells and climbs where a letter is. Visitors get finished paths, so there is nothing to calculate and every browser draws the same lines. [`engraving.ts`](build/engraving.ts) |
| How does it stay sharp? | The distance between two lines is a whole number of the screen's own pixels, also while zoomed, and a row is exactly 23 of those distances tall. Lines that fall between pixels would turn the gold grey in bands. [`page.css`](src/styles/page.css), [`pixels.ts`](src/ui/pixels.ts) |
| What does the page collect? | Nothing. The browser tests fail if it sets a cookie, sends anything or contacts another host. The host still sees requests, as every host does. [`fixtures.ts`](tests/e2e/fixtures.ts) |
| What if I mistype a date? | The page would hide the link, or never expire it, and both are easy to miss. So the build fails instead, names the link, and the version that is online stays online. [`check-links.ts`](build/check-links.ts) |

## Change the links

Edit [`public/links.json`](public/links.json). It also holds the names at the top of the page. A link needs a `name` and a `url`. It can have a `nameArabic`, a `startsAt` and an `endsAt`:

```json
{ "name": "Early tickets", "nameArabic": "التذاكر المبكرة", "url": "https://tickets.example", "endsAt": "2027-03-01T12:00+03:00" }
```

A date without an offset is read as UTC, so that every visitor gets the same instant.

## Limits

- **Hiding a link does not make it secret.** Anyone can open `links.json` and read a link that has not started.
- **Time** is the visitor's device clock. If it is wrong, the schedule is wrong by the same amount.
- **The mark can be slightly softer** in a browser that does not tell the page how far it is zoomed, or that is from before 2024 and cannot round a length in CSS.
- **A link switched off by hand** disappears from an open page within sixteen minutes, and from an offline copy only when it reconnects.

## Run it

Use Node.js 22.18 or newer. No account or configuration is needed.

```sh
npm ci
npm run dev
```

```sh
npm run check       # lint, types, unit tests and the production build
npx playwright install
npm run test:e2e    # Chromium, Firefox and WebKit against a local server
```

The browser tests serve the build with the headers from [`vercel.json`](vercel.json) and fail if anything asks for another host. Offline tests run in Chromium only.

Before deploying a fork, change `public/links.json`, `build/mark.svg`, [`src/site.ts`](src/site.ts), the metadata in `index.html` and `public/manifest.json`, the address in `public/sitemap.xml` and `public/robots.txt`, and `frame-ancestors` in `vercel.json`.

## License

The code is under the [MIT License](LICENSE). Cormorant, Alyamama, IBM Plex Sans and IBM Plex Sans Arabic are under the [SIL Open Font License](public/font-licenses.txt). The MD mark is mine and not part of the license.
