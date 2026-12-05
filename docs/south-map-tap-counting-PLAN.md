# South map tap counting

PLAN ONLY, needs legal review.

This draft does not count taps. It does not add an endpoint, an analytics call, a cookie, or an identifier. Do not build the counter until legal review says yes.

## What would be counted

Only two kinds of taps, and nothing else:

- A tap on **Show map**
- A tap on an interest button (**Food**, **Hikes**, **Hot springs**) or **Clear**

No personal data. No name, email, account, reader profile, story text, or precise map coordinate. The event names the control and the page path only.

## How

One anonymous event per tap.

- No cookies
- No client id, user id, or session id
- No localStorage key for the counter
- Do not store IP address or user agent
- Do not store a timestamp finer than the calendar day

Suggested record, if legal review allows event rows at all:

- `control`: `show-map`, `interest-food`, `interest-hikes`, `interest-hot-springs`, or `interest-clear`
- `page`: path only, such as `region-south.html`
- `day`: calendar date, so rows can be totalled and then deleted

Prefer a daily total per control per page over a row that could be tied to one person. The interest buttons on the page stay a device-only preference. The counter must not read that preference or send it.

## Where it would be stored

A future Iceland365 store that this site would call only after legal review. Not a third-party analytics product. Not in the browser as a profile. No endpoint is added in this pull request.

## Retention

Hold daily totals for 90 days, then delete them. Legal review can shorten that. Do not keep raw request logs that include IP addresses for this counter.

## Consent and notice

Do not show a counting notice while the counter is off. If legal review later allows the counter, show this line beside Show map and the interest buttons before the first counted tap:

Tap counts are off until legal review. If they are switched on, Iceland365 would store one anonymous total each time you tap Show map or an interest button. No name, cookie, or identifier would be stored.

The line already on the map placeholder stays as it is: "The map is provided by Google and loads only when you tap." That line is about Google loading the map. It is not consent for tap counting.
