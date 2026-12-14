/**
 * Iceland365 creator applications.
 * Bound to a private Google Sheet. Deploy as a web app (see README.md).
 * The sheet is the only store. This script does not email applicants.
 *
 * doPost reads a JSON field named "application" and answers with a small page
 * that postMessages {ok, nonce} to the parent. The site only opens the
 * received page after it reads ok:true. ContentService cannot add CORS
 * headers, so a fetch() cannot read this reply.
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
  var data = readData_(e);
  var result = { ok: false, nonce: String(data.nonce || "") };
  try {
    if (data.company) {
      result.ok = true;
    } else if (data.full_name && data.email && data.handle && data.consent_accuracy === true && data.consent_listing === true) {
      writeRow_(data);
      result.ok = true;
    }
  } catch (err) {
    result.ok = false;
  }
  return htmlMessage_(result);
}

function doGet() {
  return htmlMessage_({ ok: true, nonce: "", service: "iceland365-creator-applications" });
}

function readData_(e) {
  var param = e && e.parameter ? e.parameter : {};
  var raw = param.application || "";
  if (!raw && e && e.postData && e.postData.contents) raw = e.postData.contents;
  var data = {};
  try { data = JSON.parse(raw || "{}"); } catch (err) { data = {}; }
  if (!data.nonce && param.nonce) data.nonce = param.nonce;
  if (param.company) data.company = param.company;
  return data;
}

function writeRow_(data) {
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

function htmlMessage_(result) {
  var json = JSON.stringify(result).replace(/</g, "\\u003c");
  var html = "<!DOCTYPE html><html><head><meta charset=\"utf-8\"></head><body><script>" +
    "(function(msg){var w=window;while(w.parent&&w.parent!==w){w=w.parent;try{w.postMessage(msg,\"*\");}catch(e){}}})(" +
    json + ");</script></body></html>";
  return HtmlService.createHtmlOutput(html);
}
