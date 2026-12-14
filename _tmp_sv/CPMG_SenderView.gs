/**
 * CPMG_SenderView.gs
 * Version: v1.0   Date: Dec 14, 2026, 8:35 AM ET   Author: Claude for Randy Turner (CPMG)
 *
 * WHAT IT DOES
 *  Serves the LIVE "Owner Email Sender" screen as a web app in the CPMGDATA account.
 *  READ ONLY: it only reads the "CPMG Send Queue" Sheet (Sheet1, DNS check, Tracking, Events,
 *  Free job requests, Totals) and the Gmail draft "CPMG email1 assets v1.4" (for the email preview).
 *  It never sends, schedules, writes or changes anything. It is a separate project from the sender.
 *
 * DEPLOY: Web app, Execute as: Me, Who has access: Only myself.
 *
 * REVISION LOG
 *  v1.0 (Dec 14, 2026, 8:35 AM ET): first version. Randy: "This thing should be live ... a pulsating something."
 */
var VIEW = {
  VERSION: 'v1.0',
  QUEUE_ID: '1dji-FAhNtTVKPJinwwVvVCvaPDtgYZUQ52iZ3aEWbEs',
  TZ: 'America/New_York',
  ASSETS_DRAFT: 'CPMG email1 assets v1.4'
};

function doGet() {
  return HtmlService.createHtmlOutputFromFile('View')
    .setTitle('CPMG Owner Email Sender · Live')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/* One read of everything the screen shows. Returns a JSON string. */
function cpmgViewData() {
  try {
    var ss = SpreadsheetApp.openById(VIEW.QUEUE_ID);
    var tab = function (name, display) {
      var sh = name ? ss.getSheetByName(name) : ss.getSheets()[0];
      if (!sh) return [];
      var rg = sh.getDataRange();
      return (display ? rg.getDisplayValues() : rg.getValues()).slice(1);
    };
    var txt = function (v, dateOnly) {
      if (v instanceof Date) return Utilities.formatDate(v, VIEW.TZ, dateOnly ? 'yyyy-MM-dd' : 'yyyy-MM-dd HH:mm:ss');
      return String(v);
    };
    var dns = {};
    tab('DNS check', true).forEach(function (r) { dns[String(r[0]).toLowerCase()] = r[1]; });
    var lastSentMs = 0;
    var rows = tab(null, false).map(function (r) {
      if (r[9] instanceof Date && String(r[8]) === 'SENT') lastSentMs = Math.max(lastSentMs, r[9].getTime());
      var dom = (String(r[1]).split('@')[1] || '').toLowerCase();
      return [txt(r[0], true), txt(r[1]), txt(r[2]), txt(r[3]), txt(r[4]), txt(r[5]), txt(r[6]), txt(r[7]),
              txt(r[8]), txt(r[9]), txt(r[10]), dns[dom] || ''];
    });
    var state = { live: null, read: '', reason: '' };
    tab('Totals', true).forEach(function (r) {
      if (r[0] === 'Sender switch') { state.live = r[1] === 'ON' ? true : (r[1] === 'OFF' ? false : null); state.read = r[3] || ''; }
      if (r[0] === 'Hold reason') state.reason = r[1] || '';
    });
    return JSON.stringify({
      rows: rows,
      track: tab('Tracking', true),
      events: tab('Events', true),
      fj: tab('Free job requests', true),
      state: state,
      readAt: Utilities.formatDate(new Date(), VIEW.TZ, 'EEE MMM d, h:mm:ss a') + ' ET',
      readMs: Date.now(),
      lastSentMs: lastSentMs,
      version: VIEW.VERSION
    });
  } catch (e) {
    Logger.log('VIEW DATA ERROR: ' + e.message);
    throw new Error('Could not read the Send Queue Sheet: ' + e.message);
  }
}

/* The real v1.4 email, with its 2 pictures inside, from the same Gmail draft the sender uses. */
function cpmgViewEmail() {
  try {
    var drafts = GmailApp.getDrafts(), html = null, hero = null, gif = null;
    for (var i = 0; i < drafts.length; i++) {
      var m = drafts[i].getMessage();
      if (String(m.getSubject()).indexOf(VIEW.ASSETS_DRAFT) !== 0) continue;
      m.getAttachments().forEach(function (a) {
        var n = a.getName();
        if (/\.html$/i.test(n)) html = a.getDataAsString('UTF-8').replace(/<!--[\s\S]*?-->/g, '');
        else if (/\.jpg$/i.test(n)) hero = Utilities.base64Encode(a.getBytes());
        else if (/\.gif$/i.test(n)) gif = Utilities.base64Encode(a.getBytes());
      });
    }
    if (!html) throw new Error('Draft "' + VIEW.ASSETS_DRAFT + '" not found.');
    if (hero) html = html.split('cid:att0').join('data:image/jpeg;base64,' + hero);
    if (gif) html = html.split('cid:att1').join('data:image/gif;base64,' + gif);
    return html;
  } catch (e) {
    Logger.log('VIEW EMAIL ERROR: ' + e.message);
    throw e;
  }
}
