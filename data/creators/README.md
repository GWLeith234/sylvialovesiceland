# Creator listings

`creators.json` is the only source for public influencer listings. It ships as an empty array. The home page then shows the "Creators wanted" state.

Add a real creator only after the Iceland365 team has reviewed the application, the creator's consent is on file, and George has said yes to that listing. Run:

```
node scripts/build-creators.js
node scripts/build-sitemap.js
```

The build refuses the file if any record has `"example": true`, `"fictional": true`, or the letters EXAMPLE in the name or handle. Do not paste the mockup profiles into this file. Those profiles live only in `scripts/fixtures/creators-example-rejected.json`, which CI must reject.

Do not put email addresses or other private contact details in this file. Applications stay in the private Google Sheet. Enquiries go through Iceland365.

A listing looks like this:

```json
{
  "slug": "north-wind",
  "name": "North Wind",
  "handle": "@northwind",
  "region": "Reykjavík and Capital Region",
  "regions": ["Reykjavík and Capital Region"],
  "topics": ["Food", "Culture and history"],
  "platforms": [
    {"name": "Instagram", "followers": 1200, "checked": "2026-12-01"}
  ],
  "languages": ["English"],
  "bio": "Two or three sentences about the work.\n\nA second paragraph is optional.",
  "featured": [{"title": "A calm walk"}],
  "collabs": ["Hosted trips"],
  "added": "2026-12-01"
}
```

`region` is one of: Reykjavík and Capital Region, Reykjanes, South Iceland, West Iceland, Westfjords, North Iceland, East Iceland, Highlands, Whole island (creators who cover several regions).

`topics` (up to three): Northern Lights, Hiking, Food, Road trips, Photography, Luxury, Family, Wildlife and nature, Culture and history, Winter travel.

`platforms.name`: Instagram, TikTok, YouTube, Facebook, Pinterest, Blog or website. For a blog, set `"unit": "monthly readers"` when the figure is readers rather than followers.

`checked` is the date the Iceland365 team opened the public profile and recorded the count (YYYY-MM-DD in the file). The page shows that date in words. Counts the creator typed on the form are not published on their own.
