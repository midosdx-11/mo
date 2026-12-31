/* التايم لاين: أحداث اللعيبة وتأثيرها على مقارناتي، وسكورات كل ربع ساعة */
var feedT, feedBusy = false;
function fGet(k, d) { try { return JSON.parse(ls(k)) || d; } catch (e) { return d; } }
/* المقارنات اللي ليها إشعارات: اللي متعلّم عليها بالجرس، ولو مفيش يبقى آخر 12 */
function bells() { return fGet('gofhub_bell', []); }
function watched() {
  var b = bells(), l = mine(), s = l.filter(function (m) { return b.indexOf(m.id) > -1; });
  return (s.length ? s : l).slice(0, 12);
}
function bellToggle(id) {
  var ids = mine().map(function (m) { return m.id; }), b = bells().filter(function (x) { return ids.indexOf(x) > -1; }), i = b.indexOf(id);
  if (i > -1) b.splice(i, 1);
  else if (b.length >= 12) { toast('أقصى حاجة 12 مقارنة، شيل الجرس من واحدة الأول'); return; }
  else b.push(id);
  ls('gofhub_bell', JSON.stringify(b));
  if (window.pushSync) pushSync();
}
function feedStart() { if (!feedT) feedPoll(); }
function feedPoll() {
  clearTimeout(feedT); feedT = 1;
  if (feedBusy) return;
  feedBusy = true;
  var again = function (ms) { feedBusy = false; feedT = setTimeout(feedPoll, ms); };
  var list = watched();
  G('liveFeed', [list.map(function (m) { return [m.t1, m.t2, m.c || '']; })], function (d) {
    feedApply(d, list); again(d.playing ? 60000 : 300000);
  }, function () { again(120000); });
}
/* مفاتيح فريقين المقارنة في d.teams (ممكن تبقى ref@مسابقة لو للمسابقة كابتن مخصوص) */
function pkOf(d, m, i) { return (d.pk && d.pk[i]) || [m.t1, m.t2]; }
/* عزل اتجاه الأسماء: من غيره اسمين إنجليزي ورا بعض في سطر عربي بيتبدل مكانهم */
function iso(s) { return (/^[-+×\d]+$/.test(s) ? '\u2066' : '\u2068') + s + '\u2069'; } // الأرقام دايماً من الشمال لليمين
/* فرقك: بتتختار بـ ⭐ في مقارناتي، وبتتحفظ برقم الليغ فبتنفع في كل المسابقات */
function meRefs() { return fGet('gofhub_me', []); }
function meToggle(ref) {
  var r = meRefs(), i = r.indexOf(ref);
  if (i > -1) r.splice(i, 1); else r.push(ref);
  ls('gofhub_me', JSON.stringify(r));
  if (window.pushSync) pushSync();
}
/* 1 = الفريق الأول فريقك، 2 = التاني، 0 = مش متحدد (أو الاتنين متعلمين) */
function meSide(m) {
  var r = meRefs(), a = r.indexOf(m.t1) > -1, b = r.indexOf(m.t2) > -1;
  return a === b ? 0 : a ? 1 : 2;
}
/* ===== نص الإشعارات والفقاعات (نفس الدوال في Push.gs) ===== */
// وصف قصير للمهم بس: جول، أسيست، كلين شيت، جول في نفسه، بلنتي، طرد، بونص. غير كده بيرجع null (يفضل في التايم لاين)
function noteWords(was, is, name) {
  var W = { 1: ['⚽', 'سجل', 'اتلغى الجول'], 2: ['🅰️', 'صنع', 'اتلغى الأسيست'], 3: ['🧤', 'كلين شيت', 'راح الكلين شيت'], 5: ['😬', 'جول في نفسه', 'اتلغى جول في نفسه'],
    6: ['🧱', 'صد بلنتي', 'اتلغى صد بلنتي'], 7: ['❌', 'ضيع بلنتي', 'اتلغى ضياع بلنتي'], 9: ['🟥', 'طرد', 'اتلغى الطرد'], 11: ['⭐', 'بونص', 'البونص قل'] };
  var ic = '', tx = [], rank = 99;
  Object.keys(W).forEach(function (k) {
    var x = was[k] || [0, 0], y = is[k] || [0, 0], dp = y[0] - x[0], n = y[1] - x[1];
    if (!dp) return;
    var off = Number(k) === 3 ? dp < 0 : n < 0;
    ic += off ? (Number(k) === 3 ? '💔' : '🚫') : W[k][0];
    tx.push(off ? W[k][2] : W[k][1] + (n > 1 && k < 10 && Number(k) !== 3 ? ' ×' + n : ''));
    rank = Math.min(rank, Number(k));
  });
  return tx.length ? { full: ic + ' ' + iso(name) + ' ' + tx.join(' + '), short: ic + ' ' + iso(name), rank: rank } : null;
}
// اسم المواجهة: المسابقة، ولو ليك فيها كذا منافس (أو من غير اسم) يبقى "ضد مين". مواجهة واحدة = من غير اسم
function noteLabel(ps, p, opp) {
  if (ps.length < 2) return '';
  var same = ps.filter(function (q) { return q.comp === p.comp; }).length;
  return p.comp && same === 1 ? iso(p.comp) : 'ضد ' + iso(opp);
}
// ps = المواجهات [{x, y, me, comp}] (me: 1 أو 2 = فريقك، 0 = مش متحدد). val(الفريق) = نقطه من الحدث. متساويين = مفيش سطر
function noteRows(ps, val) {
  var out = [], at = {};
  ps.forEach(function (p) {
    if (!p.x || !p.y) return; // فريق مجاش: منقدرش نحسب الفرق
    var a = val(p.x), b = val(p.y), e = a - b, s, w = '', opp;
    if (!e) return;
    if (p.me) {
      if (p.me === 2) e = -e;
      opp = p.me === 2 ? p.x.name : p.y.name;
      s = (e > 0 ? '🟢 ' : '🔴 ') + iso('+' + Math.abs(e)); w = e > 0 ? ' ليك' : ' عليك';
    } else {
      var first = Math.abs(a) > Math.abs(b);
      if (!first) e = -e;
      opp = first ? p.y.name : p.x.name;
      s = iso(first ? p.x.name : p.y.name) + ' ' + iso((e > 0 ? '+' : '') + e);
    }
    var l = noteLabel(ps, p, opp), key = s + w + '|' + opp;
    if (!at[key]) { at[key] = { s: s, w: w, l: [] }; out.push(at[key]); }
    if (l && at[key].l.indexOf(l) < 0) at[key].l.push(l);
  });
  return out;
}
// items = [{full, short, rank, rows}]. حدث واحد = عنوانه وتأثيره، وأكتر من واحد بيتجمعوا في إشعار واحد
function noteMake(items) {
  items = items.filter(function (x) { return x.rows.length; }).sort(function (a, b) { return a.rank - b.rank; });
  var n = items.length, R = '\u200f', MAX = 6;
  if (!n) return null;
  if (n === 1) return { title: R + items[0].full, lines: items[0].rows.map(function (r) { return R + r.s + r.w + (r.l.length ? ' · ' + r.l.join('، ') : ''); }) };
  var lines = items.slice(0, MAX).map(function (x) {
    return R + x.short + ': ' + x.rows.map(function (r) { return r.s + (r.l.length ? ' ' + r.l.join('، ') : ''); }).join(' · ');
  });
  if (n > MAX) lines.push(R + '+ ' + (n - MAX) + ' كمان في التايم لاين');
  return { title: R + '⚡ ' + (n === 2 ? 'حدثين' : n + (n < 11 ? ' أحداث' : ' حدث')) + ' في مواجهاتك', lines: lines };
}
// السكورات: سطر لكل مواجهة
function noteScores(ps) {
  return ps.filter(function (p) { return p.x && p.y; }).map(function (p) {
    if (!p.me) return '\u200f' + (p.comp ? '🏆 ' + iso(p.comp) + ': ' : '') + iso(p.x.name) + ' ' + iso(p.x.total) + ' - ' + iso(p.y.total) + ' ' + iso(p.y.name);
    var m = p.me === 2 ? p.y : p.x, o = p.me === 2 ? p.x : p.y, g = m.total - o.total, l = noteLabel(ps, p, o.name) || 'ضد ' + iso(o.name);
    return '\u200f' + (g > 0 ? '🟢 متقدم بـ ' + g : g < 0 ? '🔴 متأخر بـ ' + -g : '🟡 تعادل') + ' · ' + l + ' · ' + iso(m.total + '-' + o.total);
  });
}
/* الأسلحة: لكل مقارنة بنحسب الفرق بين الفريقين، والزيادة بتتكتب للفريق اللي عنده أكتر بس.
   val(مفتاح الفريق) بترجع قيمة الفريق، وtext(الاسم، الفرق) بتكتب السطر. لو متساويين مفيش سطر.
   لو في أكتر من مقارنة بيتضاف بعد \n: ضد مين · أنهي مسابقة */
function weaponLines(d, list, val, text) {
  var out = [], at = {}, multi = list.length > 1;
  list.forEach(function (m, i) {
    var k = pkOf(d, m, i), c = (S.cs || []).filter(function (q) { return String(q.id) === String(m.c); })[0], comp = c ? c.name : '';
    var x = d.teams[k[0]], y = d.teams[k[1]];
    if (!x || !y) return; // فريق مجاش من السيرفر: منقدرش نحسب الفرق
    var a = val(k[0]), b = val(k[1]);
    if (a === b) return;
    var first = Math.abs(a) > Math.abs(b), me = first ? x : y, other = first ? y : x;
    var main = text(me.name, first ? a - b : b - a), key = main + '|' + other.name;
    if (!at[key]) { at[key] = { main: main, vs: other.name, cs: [] }; out.push(at[key]); }
    if (comp && at[key].cs.indexOf(comp) < 0) at[key].cs.push(comp); // نفس المواجهة ونفس الفرق في كذا مسابقة: سطر واحد
  });
  return out.map(function (o) { return o.main + (multi ? '\nضد ' + iso(o.vs) + (o.cs.length ? ' · ' + o.cs.map(iso).join('، ') : '') : ''); });
}
function feedApply(d, list) {
  var old = fGet('gof_snap2', null), feed = fGet('gof_feed', []), add = [], now = Date.now();
  if (old && old.gw !== d.gw) old = null;
  // كل حدث عليه رقم جولته (g): أي حاجة من جولة تانية بتتمسح فوراً، حتى لو لسه مفيش أحداث جديدة
  var had = feed.length;
  feed = feed.filter(function (x) { return x.g === d.gw; });
  if (feed.length !== had) { ls('gof_feed', JSON.stringify(feed)); if (S.view === 'feed') drawFeed(); }
  // نفس ترتيب TYPES في Feed.gs
  var KIND = ['⏱️ نقط المشاركة', '⚽ جول', '🅰️ أسيست', '🧤 كلين شيت', '🥅 أهداف مستقبلة', '😬 جول في نفسه', '🧱 صد بلنتي',
    '❌ ضيع بلنتي', '🟨 إنذار', '🟥 طرد', '✋ تصديات', '⭐ بونص', '🛡️ مجهود دفاعي'];
  var MAIN = [1, 2, 5, 6, 7, 8, 9]; // دول بس اللي بيظهروا للعيب مش في مقارناتك
  var parse = function (row) { var o = {}; for (var i = 2; i < row.length; i += 3) o[row[i]] = [row[i + 1], row[i + 2]]; return o; };
  var sign = function (n) { return (n > 0 ? '+' : '') + n; };
  var items = []; // المهم بس، للفقاعات والإشعارات
  if (old) Object.keys(d.st).forEach(function (id) {
    var a = old.st[id] || [0, 0], b = d.st[id], p = d.names[id];
    if (!p) return;
    var owned = list.some(function (m, i) { return pkOf(d, m, i).some(function (r) { return d.teams[r] && d.teams[r].w[id]; }); });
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
    var pts = b[0] - a[0], lines = [], nw = pts && noteWords(was, is, p[0]);
    if (nw) { nw.val = function (t) { return (t.w[id] || 0) * pts; }; items.push(nw); }
    list.forEach(function (m, i) {
      pkOf(d, m, i).forEach(function (r) {
        var t = d.teams[r], w = t && t.w[id];
        var line = w && pts && t.name + ' ' + sign(pts * w) + ' (' + pts + '×' + w + ')';
        if (line && lines.indexOf(line) < 0) lines.push(line);
      });
    });
    var wl = !pts ? [] : weaponLines(d, list, function (r) { return d.teams[r].w[id] || 0; }, function (name, n) {
      return name + ' ' + sign(pts * n) + ' (' + pts + '×' + n + ')';
    });
    add.push({ ts: now, h: ev.join(' + ') + ' · ' + p[0], l: lines, w: wl });
  });
  items = items.concat(feedExtra(d, add, now, list));
  var last = +ls('gof_scoreTs') || 0, ended = old && old.playing && !d.playing, done = !!(old && old.chk === 0 && d.chk === 1);
  var ps = list.map(function (m, i) {
    var k = pkOf(d, m, i), c = (S.cs || []).filter(function (q) { return String(q.id) === String(m.c); })[0];
    return { x: d.teams[k[0]], y: d.teams[k[1]], me: meSide(m), comp: c ? c.name : '' };
  });
  var mkRows = function () {
    var rows = [];
    list.forEach(function (m, i) {
      var k = pkOf(d, m, i), x = d.teams[k[0]], y = d.teams[k[1]];
      if (!x || !y) return;
      // النتيجة بس: كل فريق في سطر، وخط بين المقارنات
      if (rows.length) rows.push('──────────');
      var cs = (S.cs || []).filter(function (c) { return String(c.id) === String(m.c); })[0];
      rows.push('🏆 ' + (cs ? cs.name : 'مقارنة عامة'));
      rows.push((x.total > y.total ? '🟢 ' : '⚪ ') + x.name + ' : ' + x.total);
      rows.push((y.total > x.total ? '🟢 ' : '⚪ ') + y.name + ' : ' + y.total);
    });
    return rows;
  };
  if (list.length && ((d.after30 && now - last >= 30 * 60000) || ended)) {
    var rows = mkRows();
    if (rows.length) { add.push({ ts: now, h: ended ? '🏁 السكورات بعد الماتشات' : '📊 سكورات مقارناتي', l: rows, s: 1 }); ls('gof_scoreTs', now); }
  }
  // السكور النهائي بعد ما FPL تأكد كل حاجة (بونص، مجهود دفاعي، تصحيحات Opta)
  if (list.length && done) {
    var frows = mkRows();
    if (frows.length) add.push({ ts: now, h: '✅ السكورات النهائية للجولة (بعد تعديلات Opta)', l: frows, s: 1 });
  }
  ls('gof_snap2', JSON.stringify({ gw: d.gw, st: d.st, playing: d.playing, chk: d.chk }));
  if (!add.length) return;
  add.forEach(function (x) { x.g = d.gw; });
  ls('gof_feed', JSON.stringify(add.reverse().concat(feed).slice(0, 300)));
  // الفقاعات والإشعارات: أحداث المرة دي كلها في واحد، والسكورات في واحد
  items.forEach(function (x) { x.rows = noteRows(ps, x.val); });
  var nt = noteMake(items), sc = add.filter(function (x) { return x.s; }).slice(-1)[0], news = [];
  if (nt) news.push({ h: nt.title, l: nt.lines });
  if (sc) news.push({ h: sc.h, l: noteScores(ps), s: 1 });
  // فقاعات من فوق لأي حد مش فاتح التايم لاين
  if (S.view !== 'feed') news.forEach(bubble);
  if (news.length && ls('gof_notif') === '1' && ls('gof_push') !== '1') { // لو السيرفر بيبعت، منكررش
    if (window.Notification && Notification.permission === 'granted' && navigator.serviceWorker)
      navigator.serviceWorker.ready.then(function (r) { news.forEach(function (x) {
        var o = { body: x.l.join('\n'), icon: 'icon-192.png', dir: 'rtl', lang: 'ar' };
        if (x.s) o.tag = 'scores'; // السكور بيتحدث مكانه
        r.showNotification(x.h, o);
      }); });
  }
  if (S.view === 'feed') drawFeed();
}
/* تبديلات تلقائية، كابتن غايب، لاعب دكة في ماتشه، ونزل من الدكة (من نفس بيانات الليف، من غير طلبات إضافية) */
function feedExtra(d, add, now, list) {
  var X = fGet('gof_xs', null), FRESH = 4 * 3600000;
  if (!X || X.gw !== d.gw) X = { gw: d.gw, sn: {}, bn: {} };
  var sn = X.sn, oldBn = X.bn || {}, bnNow = {}, groups = {}, order = [];
  var sign = function (n) { return (n > 0 ? '+' : '') + n; };
  var notes = {}; // التبديل والكابتن الغايب بس هما اللي بيبعتوا إشعار
  var note = function (key, x, full, short) {
    notes[full] = { full: full, short: short, rank: 4, val: function (t) {
      return (t[key] || []).reduce(function (s, z) { return s + (z[0] === x[0] && z[2] === x[2] ? z[5] : 0); }, 0);
    } };
  };
  var wOf = {}; // سطور "مقارناتي" لكل عنوان: الفرق بين الفريقين بس
  var put = function (title, text, wl) {
    if (!groups[title]) { groups[title] = []; order.push(title); wOf[title] = wl(); }
    if (groups[title].indexOf(text) < 0) groups[title].push(text);
  };
  // تبديل/فايس: مجموع نقط نفس التبديلة عند كل فريق
  var byPts = function (key, x) {
    return function () {
      return weaponLines(d, list, function (r) {
        return (d.teams[r][key] || []).reduce(function (s, z) { return s + (z[0] === x[0] && z[2] === x[2] ? z[5] : 0); }, 0);
      }, function (name, n) { return name + ' ' + sign(n); });
    };
  };
  // دكة: وزن اللاعب عند كل فريق
  var byW = function (id) {
    return function () {
      return weaponLines(d, list, function (r) { return d.teams[r].w[id] || 0; }, function (name, n) { return name + ' · ×' + n; });
    };
  };
  Object.keys(d.teams || {}).forEach(function (ref) {
    var t = d.teams[ref];
    if (!t) return;
    // [رقم الخارج، اسمه، رقم الداخل، اسمه، المدير، النقط، وقت ماتش الخارج]
    (t.sb || []).forEach(function (x) {
      var k = 'sb|' + ref + '|' + x[0] + '|' + x[2] + '|' + x[4];
      if (sn[k] || (x[6] && now - x[6] > FRESH)) return;
      sn[k] = 1;
      note('sb', x, '🔄 ' + iso(x[3]) + ' نزل بدل ' + iso(x[1]), '🔄 ' + iso(x[3]) + ' بدل ' + iso(x[1]));
      put('🔄 خروج: ' + x[1] + ' ❌ · دخول: ' + x[3] + ' ✅', t.name + ' ' + sign(x[5]) + ' (' + x[4] + ')', byPts('sb', x));
    });
    (t.cv || []).forEach(function (x) {
      var k = 'cv|' + ref + '|' + x[0] + '|' + x[2] + '|' + x[4];
      if (sn[k] || (x[6] && now - x[6] > FRESH)) return;
      sn[k] = 1;
      note('cv', x, '👑 ' + iso(x[3]) + ' كابتن بدل ' + iso(x[1]), '👑 ' + iso(x[3]) + ' كابتن');
      put('👑 الكابتن ملعبش: ' + x[1] + ' ← ' + x[3], t.name + ' ' + sign(x[5]) + ' (' + x[4] + ')', byPts('cv', x));
    });
    // [رقم اللاعب، اسمه، المدير، وقت بداية الماتش]
    (t.bn || []).forEach(function (x) {
      var k = ref + '|' + x[0] + '|' + x[2];
      bnNow[k] = 1;
      if (sn['bn|' + k]) return;
      sn['bn|' + k] = 1;
      put('⚠️ ' + x[1] + ' مش أساسي في ماتشه', t.name + ' · ' + x[2], byW(x[0]));
    });
  });
  // كان على الدكة ودلوقتي له دقايق = نزل من الدكة
  Object.keys(oldBn).forEach(function (k) {
    if (bnNow[k]) return;
    var p = k.split('|'), ref = p[0], id = p[1], mgr = p.slice(2).join('|'), t = d.teams && d.teams[ref];
    if (!t) { bnNow[k] = 1; return; }
    if (!(d.st[id] && d.st[id][1] > 0) || sn['en|' + k]) return;
    sn['en|' + k] = 1;
    put((d.names[id] ? d.names[id][0] : 'لاعب') + ' نزل من الدكة 💀', t.name + ' · ' + mgr, byW(id));
  });
  X.bn = bnNow;
  var keys = Object.keys(sn);
  if (keys.length > 800) { var keep = {}; keys.slice(-400).forEach(function (k) { keep[k] = 1; }); X.sn = keep; }
  ls('gof_xs', JSON.stringify(X));
  order.forEach(function (title) { add.push({ ts: now, h: title, l: groups[title], w: wOf[title] }); });
  return Object.keys(notes).map(function (k) { return notes[k]; });
}
/* شكل كارت الحدث: اللون والأيقونة حسب نوعه */
function evCard(x, i, lines) {
  var h = String(x.h), kind = '', icon = '⚡';
  [['🏁', '', '🏁'], ['✅', '', '✅'], ['📊', '', '📊'], ['🔄', 'sub', '🔄'], ['👑', 'sub', '👑'], ['⚠️', 'warn', '⚠️'], ['💀', 'warn', '💀'], ['🟥', 'bad', '🟥'], ['💔', 'bad', '💔'], ['❌', 'bad', '❌'], ['😬', 'bad', '😬'],
    ['⚽', 'goal', '⚽'], ['🅰️', 'assist', '🅰️'], ['🧤', 'clean', '🧤'], ['🟨', 'yellow', '🟨'], ['⭐', 'bonus', '⭐']].some(function (k) {
    if (h.indexOf(k[0]) < 0) return false;
    kind = k[1]; icon = k[2]; return true;
  });
  var body = '';
  if (x.s) {
    var open = false;
    x.l.forEach(function (l) {
      var t = /^(🟢|⚪) (.*) : (-?\d+)$/.exec(l);
      if (l.indexOf('🏆') === 0) { body += (open ? '</div>' : '') + '<div class="mt"><h4>' + E(l) + '</h4>'; open = true; }
      else if (t) body += '<div class="tr' + (t[1] === '🟢' ? ' w' : '') + '"><bdi>' + E(t[2]) + '</bdi><b>' + t[3] + '</b></div>';
    });
    if (open) body += '</div>';
  } else body = lines.map(function (l) {
    var q = l.split('\n'), vs = q[1] ? '<small>' + q[1].split(' · ').map(function (s) { return '<bdi dir="rtl">' + E(s) + '</bdi>'; }).join(' · ') + '</small>' : ''; // ضد مين · أنهي مسابقة
    l = q[0];
    var t = /^(.*) ([+-]?\d+) \((.*)\)$/.exec(l) || /^(.*) ([+-]\d+)$/.exec(l);
    if (!t) return '<div class="ln"><span><bdi>' + E(l) + '</bdi>' + vs + '</span></div>';
    return '<div class="ln"><span><bdi>' + E(t[1]) + '</bdi>' + (t[3] ? ' <em><bdi dir="ltr">' + E(t[3]) + '</bdi></em>' : '') + vs + '</span><strong class="' + (+t[2] < 0 ? 'm' : '') + '">' + t[2] + '</strong></div>';
  }).join('');
  return '<div class="card ev ' + kind + '"><div class="eh"><span class="ic">' + icon + '</span><b>' + E(h) + '</b><small>' +
    new Date(x.ts).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' }) + '</small></div>' + body +
    (x.s ? '<button class="btn g" data-fc="' + i + '">نسخ الرسالة</button>' : '') + '</div>';
}
function drawFeed() {
  var f = fGet('gof_feed', []);
  var on = ls('gof_notif') === '1', onlyMine = ls('gof_only') === '1';
  var tabs = '<div class="seg">' + [['0', 'الكل'], ['1', '⭐ مقارناتي']].map(function (t) {
    return '<button class="' + ((t[0] === '1') === onlyMine ? 'on' : '') + '" data-ft="' + t[0] + '">' + t[1] + '</button>';
  }).join('') + '</div>';
  // الكل: كل حاجة زي ما هي. مقارناتي: السكورات + أحداث الأسلحة بس
  var linesOf = function (x) { return onlyMine && !x.s ? x.w || [] : x.l; };
  var any = f.some(function (x) { return !onlyMine || linesOf(x).length; });
  var last = $('v-feed').querySelector('.card:last-child');
  var follow = !last || last.getBoundingClientRect().top < innerHeight; // لو بيقرا حاجة قديمة منسحبوش لتحت
  $('v-feed').innerHTML = '<div class="ftop">' + tabs + '<button class="btn' + (on ? ' g' : '') + '" id="fn">' + (on ? '🔕 وقف الإشعارات' : '🔔 فعّل الإشعارات') + '</button></div>' +
    (any ? f.map(function (x, i) {
      var ln = linesOf(x);
      if (onlyMine && !ln.length) return '';
      return evCard(x, i, ln);
    }).reverse().join('') : '<div class="emp">لسه مفيش أحداث.<br>هتظهر هنا أول ما يحصل حاجة في الماتشات.</div>');
  var end = $('v-feed').querySelector('.card:last-child');
  if (end && follow) setTimeout(function () { end.scrollIntoView({ block: 'end' }); }, 30);
}
document.addEventListener('click', function (e) {
  if (e.target.id === 'fn') {
    if (ls('gof_notif') === '1') { ls('gof_notif', '0'); if (window.pushOff) pushOff(); drawFeed(); }
    else {
      // لو المتصفح مش بيدعم إشعارات النظام بتفضل الرسايل اللي جوه التطبيق
      var done = function () { ls('gof_notif', '1'); drawFeed(); if (window.pushOn) pushOn(); };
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
  b.style.cssText = 'pointer-events:auto;cursor:pointer;background:rgba(13,20,40,.95);color:#fff;border:2px solid ' + (x.s ? '#22d3ee' : '#f5b800') + ';border-radius:18px;padding:10px 16px;box-shadow:0 10px 30px #0007;font-size:.86rem;line-height:1.8;direction:rtl;transition:transform .35s,opacity .35s';
  var max = x.s ? 40 : 7, more = x.l.length > max ? '<div>…</div>' : '';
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
