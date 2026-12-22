# Links

A React page for links that appear and expire on a schedule. PocketBase supplies the profile and the active links.

## Why the cache keeps the dates

A link can expire while the page is closed. A cached list may still be valid when the user returns. I keep the schedule alongside each link and check both dates before rendering the cached result.

- [Initial render](src/hooks/useLinksData.js) checks the schedule again, then refreshes the data from PocketBase.
- [Browser cache](src/utils/cache.js) discards entries older than one hour.
- [Visibility rules](src/hooks/useLinksData.js#L88-L115) hide links before their start time and after their end time.

The schedule is checked when data loads. An already open page can keep its current list until the next load.

## Local development

Use a development PocketBase instance with synthetic data. Check the [PocketBase client](src/pocketbase.js) and set the development endpoint in your local copy before running the app. The data hook reads `links_profile` and `links_social_links`. It requests active links in display order and reads `schedule_start` and `schedule_end`.

```sh
git clone https://github.com/Mhy-1/links-mdajam.git
cd links-mdajam
npm install
npm run dev
```

Use the address printed by Vite. Run `npm run build` for a production build.

## Manual check

In a development collection, add a link with an end time a few minutes ahead. Load the page, close it and reopen it after that time but within the hour. The expired link should stay hidden while the cached list loads.
