# Iceland365

Public demo site for Sylvia, the Iceland AI travel expert.

Live site: https://iceland365.is/

## Updating stories

Article pages (`article*.html`) are the source of truth. The home Latest cards, `news.html`, and `data/articles.json` are generated from those pages. Each new article pull request must regenerate them, or the check fails.

Give every article the same head block as the 8 December 2026 stories:

- a meta description written from the story
- a canonical link
- `og:image` and `twitter:image`, both `img/banner-east.jpg` (Seyðisfjörður, CC0). That is the only share image. The home Latest card is text.

After you add or edit a story:

```bash
node scripts/build-news.js
git add -A
git commit -m "feat: add the story"
node scripts/build-sitemap.js
git add sitemap.xml
git commit -m "chore: refresh sitemap lastmod"
```

`scripts/build-news.js` reads every `article*.html` file and rewrites:

- `data/articles.json`
- the list on `news.html` (newest first: title, date, region, one line summary, link)
- the Latest cards on `index.html`

It also adds a missing canonical link, `og:image`, and `twitter:image`, and inserts the Apollo website tracker once, immediately after the viewport meta. It stops if an article has no meta description.

`scripts/build-sitemap.js` rewrites `sitemap.xml` from the HTML pages that are allowed to be indexed. `lastmod` is that file's git commit date (`git log -1 --format=%cs`). Run it after the story commit, then commit `sitemap.xml` by itself. That second commit does not change the HTML dates, so the sitemap stays true. If you amend the story commit afterwards, run the sitemap script again and commit it again.

`node scripts/build.js` runs the news index, the business directory, the sitemap, and the local CSS/JS `?v=` content-hash stamp, then checks that every HTML page is free of the retired Apollo website tracker. `node scripts/build.js --check` exits with an error when a generated file does not match or a local stylesheet/script URL is missing the current hash. It does not write.

The directory source is `data/directory-src/` (one JSON file per Visit Iceland region, plus `v2/` for local categories that are not on the public pages). `node scripts/build-directory.js` writes the HTML under `directory/` and the search shards under `data/directory/`. `node scripts/check-directory.js` fails the build if a public directory file contains a phone, email, kennitala, legal name, or street address, a banned website host, or a footer that drops the Ferðamálastofa, OpenStreetMap, or Overture credit.

GitHub Actions runs that check on every pull request and on every push to `main` (`.github/workflows/site-build.yml`). The workflow has read permission only. A stale news list, a stale sitemap, or an HTML page missing the Apollo tracker fails the check. The action never pushes to `main`.

## How to merge

Merge this pull request with a merge commit. Do not squash it and do not rebase it.

`sitemap.xml` stores `lastmod` from each file's git commit date. A squash or rebase merge writes new commits, so those dates would no longer match the history on main and the sitemap check would fail.
