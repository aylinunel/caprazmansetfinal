/* Çapraz Manşet data loader (ADR-0002).
   Fetches core.bin and one article pack per month, rebuilds the article objects the app has
   always used (D.A), then runs the app scripts in page order. Ledes stay on the server until
   something asks for them: window.cmLedes() loads every month's lede pack once and returns
   a Map from article id to lede. */
(function () {
  "use strict";
  var BASE = "data/";
  var app = document.getElementById("app");

  function status(title, detail) {
    app.innerHTML = '<section class="wrap page" role="status" style="padding:48px 0"><h1 style="font-size:22px">' +
      title + '</h1><p class="lede" id="cm-load">' + detail + "</p></section>";
  }

  // Packs are gzip JSON. Hosts that serve only text get them base64-encoded (".txt", see
  // pipeline/capraz_pipeline/site.py); a host may also have decoded the gzip already. Check the bytes.
  var SUFFIX = window.CM_PACK_SUFFIX || "";
  function gunzip(bytes) {
    return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
  }
  function unbase64(text) {
    var bin = atob(text), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function get(file) {
    return fetch(BASE + file).then(function (r) { if (!r.ok) throw new Error(file + " " + r.status); return r.arrayBuffer(); });
  }
  function load(name) {
    return get(name + SUFFIX).then(function (buf) {
      var u = new Uint8Array(buf), head = new TextDecoder().decode(u.slice(0, 16));
      if (head.indexOf("PARTS:") === 0) // artifact copy of a big pack: base64 text split into numbered parts
        return Promise.all(Array.from({ length: +head.slice(6) }, function (_, i) { return get(name + SUFFIX + "." + i); }))
          .then(function (ps) { return gunzip(unbase64(ps.map(function (p) { return new TextDecoder().decode(p); }).join(""))); });
      if (u[0] === 0x1f && u[1] === 0x8b) return gunzip(u);
      if (u[0] === 0x48 && u[1] === 0x34 && u[2] === 0x73 && u[3] === 0x49) // "H4sI": base64 of a gzip header
        return gunzip(unbase64(new TextDecoder().decode(u)));
      return new TextDecoder().decode(u);
    }).then(JSON.parse);
  }

  function unpack(p, packs, member) {
    var out = new Array(p.i.length);
    for (var j = 0; j < p.i.length; j++) {
      var a = { i: p.i[j], s: packs.sources[p.s[j]], t: p.t[j],
        d: p.d[j], c: packs.cats[p.c[j]], k: p.k[j].map(function (x) { return packs.keys[x]; }), v: p.v[j],
        b: packs.bands[p.b[j]], p: p.p[j], e: p.e[j] || [] };
      if (p.lv[j] != null) a.lv = p.lv[j];
      if (p.u) a.u = "https://" + p.hosts[p.h[j]] + "/" + p.u[j];  /* older packs still carry URLs */
      else if (p.nu[j]) a.nu = p.nu[j];  /* notice-rule bits for the URL (capraz_pipeline/urlpack.py) */
      if (member[a.i]) a.st = member[a.i];
      out[j] = a;
    }
    return out;
  }

  function start(core) {
    [].forEach.call(document.querySelectorAll('script[type="text/x-cm"]'), function (tpl) {
      var s = document.createElement("script");
      s.text = tpl.textContent; // inline scripts run synchronously and at global scope, as before
      document.body.appendChild(s);
    });
  }

  /* URLs: u-YYYY-MM.bin, fetched once after the page is up; resolves when every article has a.u. */
  var urls = null;
  window.cmUrls = function () {
    if (!urls) urls = Promise.all(window.DATA.meta.packs.loaded.map(function (m) { return load("u-" + m + ".bin"); }))
      .catch(function (e) { urls = null; throw e; })  /* a failed load can be retried */
      .then(function (ps) {
        var by = window.CM_ART;  /* the app's id -> article map (app.js ART); no second 388k-key map */
        ps.forEach(function (p) { for (var j = 0; j < p.i.length; j++) { var a = by[p.i[j]]; if (a) a.u = "https://" + p.hosts[p.h[j]] + "/" + p.u[j]; } });
        if (window.CM_URLS_READY) window.CM_URLS_READY();
      });
    return urls;
  };
  var ledes = null;
  window.cmLedes = function () {
    if (!ledes) ledes = Promise.all(window.DATA.meta.packs.loaded.map(function (m) { return load("l-" + m + ".bin"); }))
      .catch(function (e) { ledes = null; throw e; })  /* a failed load can be retried */
      .then(function (ps) {
        var map = new Map();
        ps.forEach(function (p) { for (var j = 0; j < p.i.length; j++) map.set(p.i[j], p.l[j]); });
        return map;
      });
    return ledes;
  };

  status("Veri yükleniyor", "Olaylar ve kurumlar hazırlanıyor…");
  window.CM_LOGO = JSON.parse(document.getElementById("cm-logo").textContent);
  /* Only recent months when the first page needs nothing older: home, or an event inside those months.
     Opening any other page reloads with every month, so the app never sees D.A change under its caches. */
  function recentOnly(core, recent) {
    var h = location.hash.replace(/^#/, "") || "/", q = h.indexOf("?"), p = q < 0 ? h : h.slice(0, q);
    if (p === "/") return true;
    if (p !== "/olay") return false;
    var id = new URLSearchParams(q < 0 ? "" : h.slice(q + 1)).get("e"), e = core.E.filter(function (x) { return x.i === id; })[0];
    return !!e && recent.indexOf(e.f.slice(0, 7)) >= 0 && recent.indexOf(e.l.slice(0, 7)) >= 0;
  }

  load("core.bin").then(function (core) {
    var all = core.meta.packs.months, days = Object.keys(core.meta.perDay).sort();
    var since = new Date(Date.parse(days[days.length - 1]) - 30 * 864e5).toISOString().slice(0, 7);
    var recent = all.filter(function (m) { return m >= since; });
    var partial = !!core.ST && recent.length < all.length && !/[?&]all\b/.test(location.search) && recentOnly(core, recent);  /* ?all: every month */
    var months = core.meta.packs.loaded = partial ? recent : all, done = 0, member = {};
    if (partial) addEventListener("hashchange", function (ev) {  /* added before the app's own listener */
      if (!recentOnly(core, recent)) { ev.stopImmediatePropagation(); location.reload(); }
    });
    core.E.forEach(function (e) { e.a.forEach(function (i) { member[i] = e.i; }); });
    status("Veri yükleniyor", "Başlıklar yükleniyor: 0 / " + months.length + " ay");
    return Promise.all(months.map(function (m) {
      return load("a-" + m + ".bin").then(function (p) {
        var el = document.getElementById("cm-load");
        if (el) el.textContent = "Başlıklar yükleniyor: " + (++done) + " / " + months.length + " ay";
        return unpack(p, core.meta.packs, member);
      });
    })).then(function (parts) {
      core.A = [].concat.apply([], parts);
      window.DATA = core;
      start(core);
      /* background prefetch; a failure is reported here and retried on the next click (cmUrls resets) */
      if (!parts.length || !parts[0].length || parts[0][0].u == null) setTimeout(function () {
        window.cmUrls().catch(function (e) { console.error("Çapraz Manşet: haber bağlantıları yüklenemedi", e); });
      }, 1500);
    });
  }).catch(function (err) {
    console.error("Çapraz Manşet data load failed", err);
    status("Veri yüklenemedi", "Veri dosyalarına şu anda erişilemiyor. Sayfayı yenileyerek yeniden deneyin.");
  });
})();
