// ==UserScript==
// @name         Pending Reports -> Orders Tab (Geom + Geom Ext)
// @namespace    http://tampermonkey.net/
// @version      2.2
// @description  Extract pending reports from Nearmap Geom and Geom Ext to Orders tab
// @author       you
// @match        https://apps.nearmap.com/geom/pending*
// @match        https://apps.nearmap.com/geom-ext/pending*
// @grant        none
// @connect      script.google.com
// @connect      script.googleusercontent.com
// ==/UserScript==

(function () {
  'use strict';

  var APP_URL = 'https://script.google.com/a/macros/cloudfactory.com/s/AKfycbxhxaPlOuoAfjeke1YsvICqY35LSpOT6rGZ9qoPmTV23GEBK7FmKnOniQtGwX9JkwcgKg/exec';

  function getPlatform() {
    if (window.location.pathname.indexOf('/geom-ext/') >= 0) return 'Geom Ext';
    if (window.location.pathname.indexOf('/geom/') >= 0) return 'Geom';
    return 'Geom';
  }

  function getPendingRows() {
    var platform = getPlatform();
    var rowEls = Array.prototype.slice.call(document.querySelectorAll('table tbody tr'));
    if (!rowEls.length) rowEls = Array.prototype.slice.call(document.querySelectorAll('[role="row"]')).slice(1);

    var out = [];
    for (var i = 0; i < rowEls.length; i++) {
      var tr = rowEls[i];
      var cellEls = tr.querySelectorAll('td, [role="cell"], [role="gridcell"]');
      var parts = [];
      for (var j = 0; j < cellEls.length; j++) parts.push(cellEls[j].innerText.replace(/^\s+|\s+$/g, ''));
      if (!parts.length) {
        var txt = tr.innerText.split('\n');
        for (var k = 0; k < txt.length; k++) {
          var t = txt[k].replace(/^\s+|\s+$/g, '');
          if (t) parts.push(t);
        }
      }
      var orderId = parts[0] || '';
      if (orderId && orderId.length > 2) {
        out.push({
          orderId: orderId,
          title: parts[1] || '',
          analystEmail: parts[2] || '',
          status: parts[3] || 'PENDING',
          platform: platform,
          raw: parts
        });
      }
    }
    return out;
  }

  function sendToOrders() {
    var platform = getPlatform();
    var pending = getPendingRows();
    if (!pending.length) { alert('No pending reports found on ' + platform); return; }
    if (!confirm('Send ' + pending.length + ' pending reports from ' + platform + ' to Orders tab?')) return;

    var btn = document.getElementById('tm-send-orders');
    if (btn) btn.textContent = 'Sending...';

    fetch(APP_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ fn: 'apiImportPendingReports', platform: platform, orders: pending })
    }).then(function(res) { return res.json(); }).then(function(out) {
      var inserted = 0;
      if (out && out.data && out.data.inserted) inserted = out.data.inserted;
      else if (out && out.inserted) inserted = out.inserted;
      if (!out || !out.ok) {
        var msg = 'API failed';
        if (out && out.error && out.error.message) msg = out.error.message;
        else if (out && out.error) msg = out.error;
        throw new Error(msg);
      }
      alert('Done: ' + inserted + ' from ' + platform + ' sent to Orders');
      if (btn) btn.textContent = 'Sent (' + platform + ')';
    }).catch(function(e) {
      alert('Failed: ' + e.message);
      if (btn) btn.textContent = 'Send Pending -> Orders';
    });
  }

  function addButton() {
    if (document.getElementById('tm-send-orders')) return;
    var platform = getPlatform();
    var btn = document.createElement('button');
    btn.id = 'tm-send-orders';
    btn.textContent = 'Send Pending -> Orders (' + platform + ')';
    btn.style.cssText = 'position:fixed;top:12px;right:12px;z-index:99999;padding:10px 14px;background:#2563eb;color:#fff;border:0;border-radius:8px;cursor:pointer;font-weight:600;box-shadow:0 4px 14px rgba(0,0,0,.25)';
    btn.onclick = sendToOrders;
    document.body.appendChild(btn);
  }

  var observer = new MutationObserver(function() {
    if (document.querySelector('table tbody tr, [role="row"]')) addButton();
  });
  observer.observe(document.body, { childList: true, subtree: true });
  setTimeout(addButton, 3000);
})();
