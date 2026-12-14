# Creator application sheet

The apply form on `/creators/apply/` posts to a Google Apps Script web app. The script appends one row to a private Google Sheet in the Iceland365 Google account. Nothing is sent until the endpoint URL is pasted into `js/creators-config.js`.

Until that placeholder is replaced, the form shows "Applications are not open yet" and does not submit.

## Deploy

1. Create a Google Sheet in the Iceland365 account. Name it `Iceland365 creator applications`. Keep the sheet private. Do not turn on link sharing.
2. Extensions, Apps Script. Replace the default file with `Code.gs` from this folder. Save.
3. Deploy, New deployment, type Web app.
4. Execute as Me. Who has access: Anyone. (The site is public, so the browser must be able to post. The sheet itself stays private to the account that owns the script.)
5. Copy the web app URL. It ends in `/exec`.
6. Paste that URL into `js/creators-config.js`, replacing `PASTE_APPS_SCRIPT_WEB_APP_URL`. Commit that change only after George says the endpoint is the right one.
7. Send one test application from the form, confirm a row appears, then delete the test row.

A new deployment is required after each script change. Update the URL if Google issues a new deployment id.

## What the browser does

The page posts JSON as `text/plain` so the request is a simple POST. Apps Script web apps do not answer a CORS preflight, so the browser uses `no-cors` and cannot read the script's reply. If the network request completes, the page opens `/creators/apply/sent/`. If the request fails, the form shows: "Something went wrong and your application was not sent. Please try again."

The script drops a submission when the hidden company field is filled. It also refuses a row when the two required consent flags are missing.

## Sheet columns

received_at, full_name, display_name, handle, email, website, other_platforms, regions, topics, platforms, followers, languages, bio, featured_links, collabs, based_in_iceland, news_opt_in, consent_accuracy, consent_listing.

Email and other contact details stay in the sheet. They are not copied into `data/creators/creators.json`.
