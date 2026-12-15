/**
 * Add this to the Google Sheet's Apps Script (Extensions > Apps Script).
 * It lets the website's "Refresh now" button start the GitHub sync using the
 * token the Sheet already keeps. The token never leaves the Sheet.
 *
 * getSheetGithubToken_() must return the same token the Sheet uses today:
 * change the property name below if your script stores it under another name.
 */
var GWM_REPO = 'gowelmart-factoryprice/gowelmart.github.io-gowelmart-smartphone-status-';
var GWM_WORKFLOW = 'sync-stock.yml';

function getSheetGithubToken_() {
  return PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
}

function doGet(e) {
  var out = { ok: false };
  try {
    if (!e || !e.parameter || e.parameter.action !== 'refresh') throw new Error('Unknown request.');
    // Stop the link being spammed: at most one start every 2 minutes.
    var cache = CacheService.getScriptCache();
    if (cache.get('gwmRefresh')) { out.ok = true; out.note = 'Already started recently.'; }
    else {
      var token = getSheetGithubToken_();
      if (!token) throw new Error('The Sheet has no GitHub token saved.');
      var r = UrlFetchApp.fetch('https://api.github.com/repos/' + GWM_REPO + '/actions/workflows/' + GWM_WORKFLOW + '/dispatches', {
        method: 'post', contentType: 'application/json', muteHttpExceptions: true,
        headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' },
        payload: JSON.stringify({ ref: 'main' })
      });
      if (r.getResponseCode() !== 204) throw new Error('GitHub said ' + r.getResponseCode() + ' - the Sheet token may be expired.');
      cache.put('gwmRefresh', '1', 120);
      out.ok = true;
    }
  } catch (err) { out.error = String(err.message || err); }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
