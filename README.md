# Links

What does a link page show when a link expires while the page is cached, closed, left open or offline? This is my link page, and it answers the same way in all four cases: the link is gone on time, and a link that should replace it is there.

[Open the page](https://links.mdajam.com/) · [Open the schedule lab](https://links.mdajam.com/lab) · [Read the engine](src/engine)

![The schedule lab at 14:20 for a page reopened offline. A shadow falls from noon to the current time and runs through six links. Standard tickets and the live stream are shown, early tickets have ended, and a booking form that was switched off by hand is still shown, with a warning.](docs/lab.png)

The page is lit like a wall sundial. The edge of the light turns with the visitor's own clock, and the lab lays the same light over a timeline.

## Try this in the lab

The links in the lab are fictional and it never uses the network.

1. It opens at 12:00, when *Early tickets* hands over to *Standard tickets*. Move one minute back and forth: exactly one of the two is always shown.
2. Choose **Reopened offline** and select **Next change**. The booking form was switched off by hand at 13:00, after this copy was saved, so the page still shows it. No date announced it, and the lab says so.
3. Turn on **Server holds back links that are not live**. Future links are now private, and an offline page can no longer reveal them on time.

## Engineering decisions

| Question | Decision |
| --- | --- |
| When is a link visible? | From its start up to, but not including, its end. Two links that meet at noon never overlap and never leave a gap. A date that cannot be read hides the link. [`schedule.ts`](src/engine/schedule.ts) |
| How does an open page notice? | It sleeps for at most a minute at a time and reads the real clock on waking. That avoids the 24.8 day limit of `setTimeout` and timers that stop while a laptop sleeps. A hidden tab sets no timers. [`wake.ts`](src/engine/wake.ts), [`session.ts`](src/page/session.ts) |
| How old may a saved copy be? | Dates travel with the copy, so age alone never makes a scheduled link wrong. The copy is shown at once and refreshed. If that fails, it stays with a note, for up to thirty days. [`snapshot.ts`](src/engine/snapshot.ts) |
| Does the lab show the real behaviour? | The page and the lab call the same function. The engine is not allowed to read the clock, the DOM or the network, and the linter enforces it. [`page-view.ts`](src/engine/page-view.ts), [`simulate.ts`](src/lab/simulate.ts) |
| Can the offline worker serve an old release? | Its cache is written once, at install, with the files of one build. It never stores the link list, an image from another site or an error. [`service-worker.js`](src/service-worker.js) |
| Where do the links come from? | From [`links.json`](public/links.json), served next to the page. The first version read them from a separate server and showed nothing once that server was gone, so there is no longer one to lose. [`load-links.ts`](src/data/load-links.ts) |
| What does the page collect? | Nothing. The browser tests fail if it sets a cookie, sends anything or contacts another host. The host still sees requests, as every host does. [`fixtures.ts`](tests/e2e/fixtures.ts) |
| What if I mistype a date? | The page would hide the link, or never expire it, and both are easy to miss. So the build fails instead, names the link, and the version that is online stays online. [`check-links.ts`](build/check-links.ts) |

## Change the links

Edit [`public/links.json`](public/links.json). A link needs a `name` and a `url`. It can have an `icon`, a `startsAt` and an `endsAt`:

```json
{ "name": "Early tickets", "url": "https://tickets.example", "endsAt": "2027-03-01T12:00+03:00" }
```

A date without an offset is read as UTC, so that every visitor gets the same instant.

## Limits

- **Hiding a link does not make it secret.** Anyone can open `links.json` and read a link that has not started. The lab has a switch that shows what a server that holds such links back would change, and what it would cost an offline page.
- **Time** is the visitor's device clock. If it is wrong, the schedule is wrong by the same amount.
- **A link switched off by hand** disappears from an open page within sixteen minutes, and from an offline copy only when it reconnects.

## Run it

Use Node.js 22.18 or newer. No account or configuration is needed.

```sh
npm ci
npm run dev
```

The lab is at `/lab`.

```sh
npm run check       # lint, types, unit tests and the production build
npx playwright install
npm run test:e2e    # Chromium, Firefox and WebKit against a local server
```

The browser tests serve the build with the headers from [`vercel.json`](vercel.json) and fail if anything asks for another host. Offline tests run in Chromium only.

Before deploying a fork, change `public/links.json`, [`src/site.ts`](src/site.ts), the metadata in the two HTML files and `public/manifest.json`, the address in `public/sitemap.xml` and `public/robots.txt`, and `frame-ancestors` in `vercel.json`.

## License

The code is under the [MIT License](LICENSE). El Messiri and Readex Pro are under the [SIL Open Font License](public/font-licenses.txt).
