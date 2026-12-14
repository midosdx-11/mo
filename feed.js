/* التايم لاين: أحداث اللعيبة وتأثيرها على مقارناتي، وسكورات كل ربع ساعة */
var feedT, feedBusy = false;
function fGet(k, d) { try { return JSON.parse(ls(k)) || d; } catch (e) { return d; } }
function feedStart() { if (!feedT) feedPoll(); }
function feedPoll() {
  clearTimeout(feedT); feedT = 1;
  if (feedBusy) return;
  feedBusy = true;
  var again = function (ms) { feedBusy = false; feedT = setTimeout(feedPoll, ms); };
  var list = mine().slice(0, 12);
  G('liveFeed', [list.map(function (m) { return [m.t1, m.t2]; })], function (d) {
    feedApply(d, list); again(d.playing ? 60000 : 300000);
  }, function () { again(120000); });
}
function feedApply(d, list) {
  var old = fGet('gof_snap2', null), feed = fGet('gof_feed', []), add = [], now = Date.now();
  if (old && old.gw !== d.gw) { old = null; feed = []; }
  // نفس ترتيب TYPES في Feed.gs
  var KIND = ['⏱️ نقط المشاركة', '⚽ جول', '🅰️ أسيست', '🧤 كلين شيت', '🥅 أهداف مستقبلة', '😬 جول في نفسه', '🧱 صد بلنتي',
    '❌ ضيع بلنتي', '🟨 إنذار', '🟥 طرد', '✋ تصديات', '⭐ بونص', '🛡️ مجهود دفاعي'];
  var MAIN = [1, 2, 5, 6, 7, 8, 9]; // دول بس اللي بيظهروا للعيب مش في مقارناتك
  var parse = function (row) { var o = {}; for (var i = 2; i < row.length; i += 3) o[row[i]] = [row[i + 1], row[i + 2]]; return o; };
  var sign = function (n) { return (n > 0 ? '+' : '') + n; };
  if (old) Object.keys(d.st).forEach(function (id) {
    var a = old.st[id] || [0, 0], b = d.st[id], p = d.names[id];
    if (!p) return;
    var owned = list.some(function (m) { return [m.t1, m.t2].some(function (r) { return d.teams[r] && d.teams[r].w[id]; }); });
    var was = parse(a), is = parse(b), ev = [];
    KIND.forEach(function (label, k) {
      var x = was[k] || [0, 0], y = is[k] || [0, 0], dp = y[0] - x[0], n = y[1] - x[1];
      if (!dp || (!owned && MAIN.indexOf(k) < 0)) return;
      if (k === 3) label = dp > 0 ? '🧤 كلين شيت جه' : '💔 كلين شيت راح';
      else if (n < 0) label = 'اتلغى/نقص: ' + label;
      else if (n > 1 && k > 0 && k !== 4 && k < 10) label += ' ×' + n;
      ev.push(label + ' (' + sign(dp) + ')');
    });
    if (!ev.length) return;
    var pts = b[0] - a[0], lines = [];
    list.forEach(function (m) {
      [m.t1, m.t2].forEach(function (r) {
        var t = d.teams[r], w = t && t.w[id];
        var line = w && pts && t.name + ' ' + sign(pts * w) + ' (' + pts + '×' + w + ')';
        if (line && lines.indexOf(line) < 0) lines.push(line);
      });
    });
    add.push({ ts: now, h: ev.join(' + ') + ' · ' + p[0], l: lines });
  });
  var last = +ls('gof_scoreTs') || 0, ended = old && old.playing && !d.playing;
  if (list.length && ((d.after30 && now - last >= 15 * 60000) || ended)) {
    var rows = [];
    list.forEach(function (m) {
      var x = d.teams[m.t1], y = d.teams[m.t2];
      if (!x || !y) return;
      // النتيجة بس: كل فريق في سطر، وخط بين المقارنات
      if (rows.length) rows.push('──────────');
      var cs = (S.cs || []).filter(function (c) { return String(c.id) === String(m.c); })[0];
      rows.push('🏆 ' + (cs ? cs.name : 'مقارنة عامة'));
      rows.push((x.total > y.total ? '🟢 ' : '⚪ ') + x.name + ' : ' + x.total);
      rows.push((y.total > x.total ? '🟢 ' : '⚪ ') + y.name + ' : ' + y.total);
    });
    if (rows.length) { add.push({ ts: now, h: ended ? '🏁 السكورات بعد الماتشات' : '📊 سكورات مقارناتي', l: rows, s: 1 }); ls('gof_scoreTs', now); }
  }
  ls('gof_snap2', JSON.stringify({ gw: d.gw, st: d.st, playing: d.playing }));
  if (!add.length) return;
  ls('gof_feed', JSON.stringify(add.reverse().concat(feed).slice(0, 300)));
  var mineNews = add.filter(function (x) { return x.l.length; });
  // فقاعات من فوق لأي حد مش فاتح التايم لاين
  if (S.view !== 'feed') mineNews.slice(0, 3).forEach(bubble);
  if (mineNews.length && ls('gof_notif') === '1') {
    if (window.Notification && Notification.permission === 'granted' && navigator.serviceWorker)
      navigator.serviceWorker.ready.then(function (r) { mineNews.slice(0, 4).forEach(function (x) { r.showNotification(x.h, { body: x.l.join('\n'), icon: 'icon-192.png' }); }); });
  }
  if (S.view === 'feed') drawFeed();
}
function drawFeed() {
  var f = fGet('gof_feed', []);
  var on = ls('gof_notif') === '1', onlyMine = ls('gof_only') === '1';
  var tabs = '<div style="display:flex;gap:8px;margin-bottom:12px">' + [['0', 'الكل'], ['1', '⭐ مقارناتي']].map(function (t) {
    return '<button class="btn' + ((t[0] === '1') === onlyMine ? '' : ' g') + '" data-ft="' + t[0] + '" style="flex:1">' + t[1] + '</button>';
  }).join('') + '</div>';
  var any = f.some(function (x) { return !onlyMine || x.l.length; });
  var last = $('v-feed').querySelector('.card:last-child');
  var follow = !last || last.getBoundingClientRect().top < innerHeight; // لو بيقرا حاجة قديمة منسحبوش لتحت
  $('v-feed').innerHTML = tabs + '<button class="btn' + (on ? ' g' : '') + '" id="fn" style="margin-bottom:12px">' + (on ? '🔕 وقف الإشعارات' : '🔔 فعّل الإشعارات') + '</button>' +
    (any ? f.map(function (x, i) {
      if (onlyMine && !x.l.length) return '';
      return '<div class="card" style="margin-bottom:10px;line-height:1.9"><b style="font-weight:600">' + E(x.h) + '</b> <small style="color:var(--mu)">' +
        new Date(x.ts).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' }) + '</small>' +
        x.l.map(function (l) { return '<div><bdi>' + E(l) + '</bdi></div>'; }).join('') +
        (x.s ? '<button class="btn g" data-fc="' + i + '">نسخ الرسالة</button>' : '') + '</div>';
    }).reverse().join('') : '<div class="emp">لسه مفيش أحداث.<br>هتظهر هنا أول ما يحصل حاجة في الماتشات.</div>');
  var end = $('v-feed').querySelector('.card:last-child');
  if (end && follow) setTimeout(function () { end.scrollIntoView({ block: 'end' }); }, 30);
}
document.addEventListener('click', function (e) {
  if (e.target.id === 'fn') {
    if (ls('gof_notif') === '1') { ls('gof_notif', '0'); drawFeed(); }
    else {
      // لو المتصفح مش بيدعم إشعارات النظام بتفضل الرسايل اللي جوه التطبيق
      var done = function () { ls('gof_notif', '1'); drawFeed(); };
      if (window.Notification) Notification.requestPermission().then(done); else done();
    }
  }
  var c = e.target.closest('[data-fc]'), tab = e.target.closest('[data-ft]');
  if (tab) { ls('gof_only', tab.dataset.ft); drawFeed(); }
  if (c) { var x = fGet('gof_feed', [])[+c.dataset.fc]; navigator.clipboard.writeText(x.h + '\n' + x.l.join('\n')).then(function () { toast('✅ اتنسخت'); }); }
});

/* الفقاعات المنبثقة */
function bubble(x) {
  var box = document.getElementById('bubs');
  if (!box) {
    box = document.createElement('div'); box.id = 'bubs';
    box.style.cssText = 'position:fixed;top:calc(10px + env(safe-area-inset-top,0px));left:10px;right:10px;margin:auto;max-width:420px;z-index:90;display:flex;flex-direction:column;gap:8px;pointer-events:none';
    document.body.appendChild(box);
  }
  var b = document.createElement('div');
  b.style.cssText = 'pointer-events:auto;cursor:pointer;background:rgba(13,20,40,.95);color:#fff;border:1px solid #22d3ee;border-radius:18px;padding:10px 16px;box-shadow:0 10px 30px #0007;font-size:.86rem;line-height:1.8;direction:rtl;transition:transform .35s,opacity .35s';
  var max = x.s ? 40 : 4, more = x.l.length > max ? '<div>…</div>' : '';
  b.innerHTML = '<b style="font-weight:600">' + E(x.h) + '</b>' + x.l.slice(0, max).map(function (l) { return '<div><bdi>' + E(l) + '</bdi></div>'; }).join('') + more;
  var hide = function () { b.style.opacity = 0; b.style.transform = 'translateY(-30px)'; setTimeout(function () { b.remove(); }, 400); };
  b.onclick = function () { hide(); show('feed'); };
  b.style.opacity = 0; b.style.transform = 'translateY(-30px)';
  box.appendChild(b);
  requestAnimationFrame(function () { requestAnimationFrame(function () { b.style.opacity = 1; b.style.transform = 'none'; }); });
  setTimeout(hide, x.s ? 10000 : 6000);
}
/* ملء الشاشة: المتصفح بيشترط لمسة من المستخدم */
document.addEventListener('click', function () {
  var d = document.documentElement;
  if (!document.fullscreenElement && d.requestFullscreen && matchMedia('(pointer: coarse)').matches)
    d.requestFullscreen({ navigationUI: 'hide' }).catch(function () {});
}, true); // لو خرج من ملء الشاشة، أول لمسة ترجّعه
