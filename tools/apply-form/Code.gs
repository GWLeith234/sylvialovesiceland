/**
 * Iceland365 creator applications.
 * Bound to a private Google Sheet. Deploy as a web app (see README.md).
 * The sheet is the only store. This script does not email applicants.
 */
var HEADERS = [
  "received_at",
  "full_name",
  "display_name",
  "handle",
  "email",
  "website",
  "other_platforms",
  "regions",
  "topics",
  "platforms",
  "followers",
  "languages",
  "bio",
  "featured_links",
  "collabs",
  "based_in_iceland",
  "news_opt_in",
  "consent_accuracy",
  "consent_listing"
];

function doPost(e) {
  var data = {};
  try {
    data = JSON.parse((e && e.postData && e.postData.contents) || "{}");
  } catch (err) {
    return json_({ ok: false });
  }
  if (data.company) return json_({ ok: true });
  if (!data.full_name || !data.email || !data.handle) return json_({ ok: false });
  if (data.consent_accuracy !== true || data.consent_listing !== true) return json_({ ok: false });

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
    if (sheet.getLastRow() === 0) sheet.appendRow(HEADERS);
    sheet.appendRow([
      new Date().toISOString(),
      text_(data.full_name),
      text_(data.display_name),
      text_(data.handle),
      text_(data.email),
      text_(data.website),
      text_(data.other_platforms),
      list_(data.regions),
      list_(data.topics),
      list_(data.platforms),
      followers_(data.followers),
      list_(data.languages),
      text_(data.bio),
      text_(data.featured_links),
      list_(data.collabs),
      text_(data.based_in_iceland),
      data.news_opt_in ? "yes" : "no",
      "yes",
      "yes"
    ]);
  } finally {
    lock.releaseLock();
  }
  return json_({ ok: true });
}

function doGet() {
  return json_({ ok: true, service: "iceland365-creator-applications" });
}

function text_(value) {
  return String(value == null ? "" : value).slice(0, 5000);
}

function list_(value) {
  if (!value) return "";
  if (Object.prototype.toString.call(value) === "[object Array]") return value.join(", ");
  return text_(value);
}

function followers_(value) {
  if (!value || typeof value !== "object") return "";
  var parts = [];
  Object.keys(value).forEach(function (key) {
    parts.push(key + ": " + value[key]);
  });
  return parts.join("; ");
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
