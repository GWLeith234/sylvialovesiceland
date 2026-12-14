# Creator application sheet

The apply form on `/creators/apply/` posts to a Google Apps Script web app. The script appends one row to a private Google Sheet in the Iceland365 Google account. Nothing is sent until the endpoint URL is pasted into `js/creators-config.js`.

Until that placeholder is replaced, the form shows "Applications are not open yet" and does not submit. The received page shows the same line, and it is left out of the sitemap.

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

The submit button stays disabled until the page script runs. The form is `method="post"` and `action="#"`, so a submit without that script does not put the name or email in the address bar.

When the endpoint is set, the script posts the form into a hidden frame. `Code.gs` writes the row only when the required fields and both consent flags are present, then returns a page that `postMessage`s `{ok, nonce}` to the parent. The directory page redirects to `/creators/apply/sent/` only after it reads `ok: true` for the nonce it just sent. A missing or failed reply stays on the form and shows: "Something went wrong and your application was not sent. Please try again."

Apps Script `ContentService` cannot add CORS headers, so a `fetch` from this site cannot read a JSON body. The frame reply is the readable result.

The script writes nothing when the hidden company field is filled.

## Sheet columns

received_at, full_name, display_name, handle, email, website, other_platforms, regions, topics, platforms, followers, languages, bio, featured_links, collabs, based_in_iceland, news_opt_in, consent_accuracy, consent_listing.

Email and other contact details stay in the sheet. They are not copied into `data/creators/creators.json`.
