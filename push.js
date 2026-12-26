/* تسجيل الموبايل للإشعارات والتطبيق مقفول */
(function () {
  var ready = function () {
    var c = window.FIREBASE_CONFIG;
    return !!(c && c.apiKey !== 'PUT_HERE' && window.FIREBASE_VAPID !== 'PUT_HERE' && 'serviceWorker' in navigator && 'PushManager' in window);
  };
  var load = function (src) {
    return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  };
  var sdk;
  function messaging() {
    var base = 'https://www.gstatic.com/firebasejs/10.12.2/';
    if (!sdk) sdk = load(base + 'firebase-app-compat.js').then(function () { return load(base + 'firebase-messaging-compat.js'); })
      .then(function () { firebase.initializeApp(window.FIREBASE_CONFIG); return firebase.messaging(); })
      .catch(function (e) { sdk = null; throw e; });
    return sdk;
  }
  var sent = '';
  function sync(tell) {
    if (!ready() || ls('gof_notif') !== '1' || !window.Notification || Notification.permission !== 'granted') return;
    Promise.all([messaging(), navigator.serviceWorker.ready]).then(function (a) {
      return a[0].getToken({ vapidKey: window.FIREBASE_VAPID, serviceWorkerRegistration: a[1] });
    }).then(function (token) {
      var list = watched().map(function (m) { return { c: m.c, t1: m.t1, t2: m.t2, me: meSide(m) }; });
      var key = token + JSON.stringify(list) + ls('gof_tok');
      if (key === sent) return;
      G('pushSave', [token, list, ls('gof_tok') || '', sessionStorage.getItem('gofhub_ak') || ''], function () {
        sent = key; ls('gof_push', '1'); ls('gof_pushTok', token);
        if (tell) toast('✅ الإشعارات شغالة حتى والتطبيق مقفول');
      });
    }).catch(function (e) { console.error(e); if (tell) toast('⚠️ مقدرتش أفعّل الإشعارات'); });
  }
  window.pushSync = function () { sync(); };
  window.pushOn = function () {
    if (!ready()) { toast('الإشعارات والتطبيق مقفول لسه محتاجة إعداد'); return; }
    sent = ''; sync(true);
  };
  window.pushOff = function () {
    var t = ls('gof_pushTok');
    sent = ''; ls('gof_push', '0');
    if (t) G('pushOff', [t]);
  };
  // تحديث المقارنات المسجلة: عند الفتح، وبعد أي مقارنة، وقبل ما التطبيق يتقفل
  window.addEventListener('load', function () { setTimeout(sync, 3000); });
  window.addEventListener('message', function (e) { if (e.data && e.data.src === 'gof' && e.data.type === 'mine') setTimeout(sync, 500); });
  document.addEventListener('visibilitychange', function () { sync(); });
})();
