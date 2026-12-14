/* gas-bridge.js
   بيحل مكان google.script.run: نفس الأسلوب (withSuccessHandler / withFailureHandler / اسم الدالة)
   بس الطلب بيروح لـ Apps Script عن طريق fetch (doPost في Api.gs) */
(function () {
  // اللينك المبعوت فيه ?k=الكود
  var k = new URLSearchParams(location.search).get('k');
  if (k) { try { localStorage.setItem('gof_tok', k); } catch (e) {} }
  var get = function (s, n) { try { return window[s].getItem(n) || ''; } catch (e) { return ''; } };
  // صفحة المقارنة لوحدها بترجع للرئيسية
  if (window.top === window && /compare\.html$/.test(location.pathname)) location.replace('./' + location.search);
  var cfgUrl = function () { return window.GAS_API_URL || ''; };

  function send(fn, args, ok, fail, user) {
    var url = cfgUrl();
    if (!url || url.indexOf('PUT_YOUR') === 0) {
      var m = 'مفيش رابط Apps Script في config.js';
      console.error(m);
      if (fail) fail(new Error(m), user); else alert(m);
      return;
    }
    var body = JSON.stringify({ fn: fn, args: args, tok: get('localStorage', 'gof_tok'), adm: get('sessionStorage', 'gofhub_ak') });
    var opts = { method: 'POST', body: body, redirect: 'follow' };
    if (body.length < 60000) opts.keepalive = true; // عشان removePresence وقت قفل الصفحة
    var tries = 0;
    (function attempt() {
      tries++;
      fetch(url, opts)
        .then(function (r) { return r.text(); })
        .then(function (t) {
          var j;
          try { j = JSON.parse(t); } catch (e) { throw new Error('رد غير مفهوم من السيرفر'); }
          if (j && j.ok) { if (ok) ok(j.result, user); }
          else { throw new Error((j && j.error) || 'خطأ في السيرفر'); }
        })
        .catch(function (err) {
          if (/^Error: LOCKED/.test(String(err)) && window.top.gofLock) window.top.gofLock();
          if (tries < 2 && /Failed to fetch|NetworkError|Load failed/i.test(String(err))) {
            setTimeout(attempt, 800); return;
          }
          if (fail) fail(err, user);
          else console.error('GAS call failed:', fn, err);
        });
    })();
  }

  function runner(ok, fail, user) {
    return new Proxy({}, {
      get: function (_, name) {
        if (name === 'withSuccessHandler') return function (f) { return runner(f, fail, user); };
        if (name === 'withFailureHandler') return function (f) { return runner(ok, f, user); };
        if (name === 'withUserObject') return function (o) { return runner(ok, fail, o); };
        if (typeof name !== 'string' || name === 'then') return undefined;
        return function () { send(name, Array.prototype.slice.call(arguments), ok, fail, user); };
      }
    });
  }

  window.google = window.google || {};
  window.google.script = {
    run: runner(null, null, undefined),
    host: { close: function () {}, setHeight: function () {}, setWidth: function () {}, origin: location.origin },
    history: { push: function () {}, replace: function () {}, setChangeHandler: function () {} }
  };
})();
