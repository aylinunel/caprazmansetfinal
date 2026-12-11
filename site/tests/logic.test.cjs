const test = require("node:test"), assert = require("node:assert");
const L = require("../js/v7/logic.js");

test("weekEvents filters, orders by score desc, unknown week", () => {
  const N = { a: { score: 0.2 }, b: { score: 0.9 }, c: { score: 0.5 }, d: {} };
  const NW = [{ k: "w8", keys: ["a", "b", "c", "d"] }];
  assert.deepEqual(L.weekEvents(N, NW, "w8", (k) => k !== "c"), ["b", "a", "d"]);
  assert.deepEqual(L.weekEvents(N, NW, "w99", () => true), []);
});
test("narrGroups", () => {
  const rows = [["a", "Şüpheliler"], ["b", "Şüpheliler"], ["c", "Çete"], ["d", ""]].map(([s, blame]) => ({ s, blame }));
  const g = L.narrGroups(rows, "blame");
  assert.deepEqual(g.map((x) => [x.value, x.outlets.length]), [["Şüpheliler", 2], ["Çete", 1], ["", 1]]);
});
test("orderOutlets nulls last", () => {
  const r = L.orderOutlets([{ s: "x" }, { s: "y" }, { s: "z" }], (s) => ({ x: null, y: 2, z: 1 })[s]);
  assert.deepEqual(r.map((o) => o.s), ["z", "y", "x"]);
});
test("dimShares", () => {
  const N = { a: { focus: ["frame", "hero"] }, b: { focus: ["frame"] } };
  const s = L.dimShares(N, ["a", "b"]);
  assert.equal(s.frame, 1); assert.equal(s.hero, 0.5); assert.equal(s.moral, 0);
});
test("blameByBloc", () => {
  const N = { a: { rows: [{ s: "l", blame: "X" }, { s: "n", blame: "X" }, { s: "r", blame: "" }] } };
  const bloc = (s) => ({ l: "left", n: "none", r: "right" })[s];
  assert.deepEqual(L.blameByBloc(N, ["a"], bloc), [{ value: "X", left: 1, mid: 0, right: 0, none: 1 }]);
});
test("yzText", () => {
  const f = { mechanisms: [{ role: "advocate", text: "Birinci. İkinci." }], alternatives: [{ role: "skeptic", text: "Şüphe bir. Şüphe iki." }] };
  assert.equal(L.yzText(f, { status: "rejected" }), null);
  assert.deepEqual(L.yzText(f, { status: "corrected", note: "not" }), { noticed: "not", why: "", editor: true });
  assert.deepEqual(L.yzText({ ...f, explain: { noticed: "n", why: "w" } }, null), { noticed: "n", means: "", why: "w", editor: false });
  assert.equal(L.yzText({ ...f, explain: { noticed: "n", means: "m", why: "w" } }, null).means, "m");
  assert.deepEqual(L.yzText(f, null), { noticed: "Birinci.", why: "Şüphe bir.", editor: false });
});
test("ilanSearch", () => {
  const items = [{ t: "İSTANBUL 3. İCRA DAİRESİ", d: "2026-01-02", s: "a", family: "f" }, { t: "Başka", d: "2026-03-01", s: "b", family: "g" }];
  assert.equal(L.ilanSearch(items, { text: "icra" }).length, 1);
  assert.deepEqual(L.ilanSearch(items, {}).map((i) => i.d), ["2026-03-01", "2026-01-02"]);
  assert.equal(L.ilanSearch(items, { from: "2026-02-01" }).length, 1);
  assert.equal(L.ilanSearch(items, { family: "f" }).length, 1);
});
test("safeDecode: a malformed escape falls back to the raw text instead of throwing", () => {
  assert.equal(L.safeDecode("seçim%20sonucu"), "seçim sonucu");
  assert.equal(L.safeDecode("100%"), "100%");
  assert.equal(L.safeDecode("%E0%A4%A"), "%E0%A4%A");
});
test("redirectRoute", () => {
  assert.equal(L.redirectRoute("/yanlilik", { t: "kutuphane" }), "/yontem?s=kavramlar");
  assert.equal(L.redirectRoute("/yanlilik", {}), "/oruntu?q=dil");
  assert.equal(L.redirectRoute("/bulgular/x", {}), "/oruntu?q=secim");
  assert.equal(L.redirectRoute("/olaylar", {}), null);
  assert.equal(L.redirectRoute("/anlati", {}), null);
});
test("redirectRoute v8 table", () => {
  const R = L.redirectRoute;
  assert.equal(R("/kurumlar", { t: "genel" }), "/kurumlar?t=liste");
  assert.equal(R("/kurumlar", { t: "siralama" }), "/kurumlar?t=liste");
  assert.equal(R("/kurumlar", { t: "guven" }), "/kurumlar?t=kayit");
  assert.equal(R("/kurumlar", { t: "xyz" }), "/kurumlar?t=liste");
  assert.equal(R("/harita", {}), "/kurumlar?t=liste&v=harita");
  assert.equal(R("/karsilastir", {}), "/kurumlar?t=karsilastir");
  assert.equal(R("/olaylar", { t: "konular" }), "/olaylar?t=liste&f=konu");
  assert.equal(R("/olaylar", { t: "kapsama" }), "/yontem?s=kapsama");
  assert.equal(R("/olaylar", { t: "kor" }), null);
  assert.equal(R("/ilan", {}), "/olaylar?t=ilan");
  assert.equal(R("/yontem", { s: "9" }), null);
  assert.equal(R("/bulgular", {}), "/oruntu?q=secim");
  assert.equal(L.NAV_SUB["/yontem"], "Yöntem, sözlük ve sınırlar");
});
test("trFold", () => assert.equal(L.trFold("İSTANBUL IŞIK çğöü"), "istanbul isik cgou"));

test("pickWeek: existing-but-empty stays; unknown and v1 fall back to latest non-empty", () => {
  const { pickWeek } = require("../js/v7/logic.js");
  const NW = [{ k: "v1", keys: ["a"] }, { k: "w1", keys: ["b"] }, { k: "w2", keys: ["c"] }, { k: "w3", keys: [] }];
  const N = { a: {}, b: {}, c: {} }, ok = () => true;
  assert.deepStrictEqual(pickWeek(NW, N, ok, "w3"), { week: "w3", empty: true });
  assert.deepStrictEqual(pickWeek(NW, N, (k) => k !== "b", "w1"), { week: "w1", empty: true });
  assert.deepStrictEqual(pickWeek(NW, N, ok, "zzz"), { week: "w2", empty: false });
  assert.deepStrictEqual(pickWeek(NW, N, ok, "v1"), { week: "w2", empty: false });
  assert.deepStrictEqual(pickWeek(NW, N, ok, "w1"), { week: "w1", empty: false });
});

test("yontemAnchor maps old numeric anchors, passes new ids through", () => {
  const m = { 2: "veri", 3: "olay", 5: "olay", 4: "dil", 6: "anlati", 7: "dil", 11: "yz", 12: "yzicerik", v5: "veri", kutuphane: "kavramlar" };
  for (const k of Object.keys(m)) assert.equal(L.yontemAnchor(k), m[k]);
  assert.equal(L.yontemAnchor("turkiye"), "turkiye");
  assert.equal(L.yontemAnchor("kayit"), "kayit");
  assert.equal(L.yontemAnchor(undefined), "");
  assert.equal(L.yontemAnchor("constructor"), "constructor");
});

test("weeklySplits: window, both sides, >=6 outlets, exclude, order, empty", () => {
  const six = ["a", "b", "c", "d", "e", "f"];
  const ev = (i, f, p, s) => ({ i, f, p, s: s || six });
  const evs = [ev(1, "2026-11-05T09:00", 30), ev(2, "2026-11-04T09:00", 50), ev(3, "2026-10-29T23:59", 90), ev(4, "2026-11-01T09:00", 50, six.concat("g")),
    ev(5, "2026-11-02T09:00", 40, ["a", "b"]), ev(6, "2026-11-03T09:00", 99), ev(7, null, 99), ev(8, "2026-11-06T00:00", 99), ev(9, "2026-10-30T00:00", 10)];
  const cov = (e) => (e.i === 6 ? [0, 3, 3] : e.i === 4 || e.i === 1 || e.i === 2 || e.i === 9 || e.i === 5 ? [1, 2, 1] : [1, 0, 1]);
  const ids = (o) => L.weeklySplits(evs, "2026-11-05", Object.assign({ cov }, o)).map((e) => e.i);
  assert.deepEqual(ids(), [4, 2, 1, 9]);
  assert.deepEqual(ids({ exclude: [2] }), [4, 1, 9]);
  assert.deepEqual(L.weeklySplits([], "2026-11-05", { cov }), []);
  assert.deepEqual(L.weeklySplits(evs, "2026-11-05", { cov: () => [0, 1, 1] }), []);
});

test("whatDiffers rules", () => {
  assert.equal(L.whatDiffers({ p: 45 }), "Birinde belirgin biçimde daha sert bir dil var");
  assert.equal(L.whatDiffers({ p: 25 }), "Birinde daha yüklü bir dil var");
  assert.equal(L.whatDiffers({ p: 5 }), "Aynı olay, farklı sözcükler");
  assert.equal(L.whatDiffers({ p: 45 }, { rows: [{ blame: "A" }, { blame: "B" }] }), "Sorumlu tutulan farklı");
  assert.equal(L.whatDiffers({ p: 45 }, { rows: [{ blame: "A" }, { blame: "A" }] }), "Birinde belirgin biçimde daha sert bir dil var");
});
test("glossTerms wraps first occurrence outside tags only", () => {
  const h = L.glossTerms("Bu bir kör nokta olayı, ikinci kör nokta.");
  assert.equal((h.match(/data-gl="kör nokta"/g) || []).length, 1);
  assert.equal(L.glossTerms('<a title="kör nokta">x</a>'), '<a title="kör nokta">x</a>');
  assert.equal(L.glossTerms("düz metin"), "düz metin");
  assert.ok(Object.keys(L.GLOSSARY).length === 7 && L.GLOSSARY["φ"]);
});

test("outletKisaca: placed, band edges, unplaced, empty nb", () => {
  const base = { name: "Takvim", events: 50, total: 200, mean: 10, blocMean: 10, placed: true, nb: ["Sabah", "Sözcü"] };
  const k = (o) => L.outletKisaca(Object.assign({}, base, o));
  assert.deepEqual(k({}), ["Takvim bu dönemde 50 olayı verdi (olayların %25’i).", "Başlıkları kendi bloğunun ortalamasına yakın.", "Gündemi en çok Sabah ve Sözcü’ye benziyor."]);
  assert.ok(k({ mean: 11 })[1].includes("yakın"));
  assert.ok(k({ mean: 9 })[1].includes("yakın"));
  assert.ok(k({ mean: 11.01 })[1].includes("biraz daha yüklü"));
  assert.ok(k({ mean: 8.99 })[1].includes("daha sakin"));
  const u = k({ placed: false, nb: [] });
  assert.equal(u.length, 1);
  assert.equal(k({ blocMean: null }).length, 2);
  assert.equal(k({ mean: null }).length, 2);
  assert.equal(k({ nb: [] }).length, 2);
  assert.ok(!k({ total: 0 }).join(" ").match(/NaN|undefined/));
  assert.ok(k({ events: 24, total: 200 })[0].includes("%12’si"));
  assert.ok(k({ events: 40, total: 200 })[0].includes("%20’si"));
  assert.ok(k({ nb: ["Birgün", "Hürriyet"] })[2].endsWith("Birgün ve Hürriyet’e benziyor."));
  assert.ok(k({ nb: ["Sabah"] })[2].includes("Sabah’a benziyor"));
});
test("recentSplits: recency, opposite bloc only, <=5, min 5 outlets", () => {
  const bl = { a: "left", b: "left", c: "right", d: "right", m: "mid", z: "none" };
  const load = (e, s) => (e.v && e.v[s] != null ? e.v[s] : null);
  const opt = { bloc: (s) => bl[s], load };
  const ss = ["a", "b", "c", "d", "m"];
  const ev = (i, f, v, s) => ({ i, f, v, s: s || ss });
  const evs = [];
  for (let i = 1; i <= 8; i++) evs.push(ev(i, "2026-11-0" + i + "T10:00", { a: 10, b: 30, c: 12, d: 20 + i, m: 50 }));
  evs.push(ev(9, "2026-11-09T10:00", { a: 10, c: 11 }, ["a", "c", "d"]));
  const r = L.recentSplits(evs, "a", opt);
  assert.deepEqual(r.map((x) => x.e.i), [8, 7, 6, 5, 4]);
  assert.ok(r.every((x) => x.other === "d"));
  const rb = L.recentSplits([ev(1, "2026-11-01T10:00", { a: 10, b: 90, c: 12, d: 15, m: 80 })], "a", opt);
  assert.equal(rb[0].other, "d");
  assert.equal(L.recentSplits(evs, "m", opt)[0].other, "a");
  assert.deepEqual(L.recentSplits([ev(1, "2026-11-01T10:00", { a: 10 })], "a", opt), []);
  assert.deepEqual(L.recentSplits(evs, "z", opt), []);
});
test("recentSplits: min difference threshold and empty case", () => {
  const bl = { a: "left", c: "right", d: "right", e: "left", f: "right" };
  const opt = { bloc: (s) => bl[s], load: (e, s) => e.v[s] ?? null, min: 20 };
  const ss = ["a", "c", "d", "e", "f"];
  const hi = { i: 1, f: "2026-11-02T10:00", s: ss, v: { a: 10, c: 12, d: 30, e: 11, f: 14 } };
  const lo = { i: 2, f: "2026-11-03T10:00", s: ss, v: { a: 10, c: 12, d: 29, e: 11, f: 14 } };
  assert.deepEqual(L.recentSplits([lo, hi], "a", opt).map((x) => x.e.i), [1]);
  assert.deepEqual(L.recentSplits([lo], "a", opt), []);
  assert.equal(L.recentSplits([lo], "a", { bloc: opt.bloc, load: opt.load }).length, 1);
});
test("glossary: kör nokta follows the site rule", () => {
  assert.ok(/az vermesi/.test(L.GLOSSARY["kör nokta"]) && !/hiç/.test(L.GLOSSARY["kör nokta"]));
});
test("kuDat reads acronyms and digits as spoken", () => {
  const k = (n) => L.outletKisaca({ name: "X", events: 1, total: 2, placed: false, nb: [n] })[1];
  assert.ok(k("NTV").endsWith("NTV’ye benziyor."));
  assert.ok(k("Halk TV").endsWith("Halk TV’ye benziyor."));
  assert.ok(k("Bloomberg HT").endsWith("Bloomberg HT’ye benziyor."));
  assert.ok(k("TELE1").endsWith("TELE1’e benziyor."));
  assert.ok(k("Star").endsWith("Star’a benziyor."));
});
test("kuDat: letter names and spoken numbers", () => {
  const k = (n) => L.outletKisaca({ name: "X", events: 1, total: 2, placed: false, nb: [n] })[1];
  for (const n of ["AF", "BŞ", "KY", "XZ", "TRT HE", "NTV"]) assert.ok(k(n).endsWith(n.split(" ").pop() + "’ye benziyor."), n);
  for (const n of ["AA", "TRO", "XU"]) assert.ok(k(n).endsWith(n + "’ya benziyor."), n);
  assert.ok(k("AX").endsWith("AX’e benziyor."));
  assert.ok(k("T20").endsWith("T20’ye benziyor."));
  assert.ok(k("T24").endsWith("T24’e benziyor."));
  assert.ok(k("T10").endsWith("T10’a benziyor."));
  assert.ok(k("T100").endsWith("T100’e benziyor."));
  assert.ok(k("T50").endsWith("T50’ye benziyor."));
  assert.ok(k("TELE1").endsWith("TELE1’e benziyor."));
});

test("pNums: screenshot sentence", () => {
  assert.deepEqual(L.pNums("Jandarmanın 32 ilde FETÖ'ye yönelik düzenlediği operasyonlarda 72 şüpheli yakalandı, bunlardan 41'i tutuklandı."),
    [{ n: 32, label: "il" }, { n: 72, label: "şüpheli" }, { n: 41, label: "tutuklama" }]);
});
test("pNums: each rejected pattern is dropped even with two valid hits beside it", () => {
  const ok = [{ n: 3, label: "kişi" }, { n: 2, label: "ölü" }];
  for (const s of ["4-1 il ve 3 kişi ve 2 ölü", "2030'a kadar 5 kişi", "4. il ve 3 kişi ve 2 ölü", "11'leri ve 3 kişi ve 2 ölü", "18,3 il ve 3 kişi ve 2 ölü", "57-58'i il ve 3 kişi ve 2 ölü", "14 yaşındaki 3 kişi ve 2 ölü"])
    assert.deepEqual(L.pNums(s), s.startsWith("2030") ? [] : ok, s);
  assert.deepEqual(L.pNums("2030'a kadar 5 kişi ve 2 ölü"), [{ n: 5, label: "kişi" }, { n: 2, label: "ölü" }]);
  assert.deepEqual(L.pNums("kazandı 3 kişi"), [], "needs 2 hits");
  assert.deepEqual(L.pNums("3,5 kişi ve 2 ölü"), [], "decimal is not a count");
  assert.deepEqual(L.pNums("5 ölü, 12 yaralı, 3 kayıp, 9 gözaltına alındı"), [{ n: 5, label: "ölü" }, { n: 12, label: "yaralı" }, { n: 3, label: "kayıp" }]);
});

const OUT = [["sondakika", "Son Dakika", "right"], ["hurriyet", "Hürriyet", "mid"], ["haberler", "Haberler.com", "mid"], ["aksam", "Akşam", "right"],
  ["yenisafak", "Yeni Şafak", "right"], ["trthaber", "TRT Haber", "right"], ["star", "Star", "right"], ["tgrt", "TGRT Haber", "right"], ["ntv", "NTV", "mid"],
  ["haberturk", "Habertürk", "right"], ["mynet", "Mynet", "right"], ["sabah", "Sabah", "right"], ["cumhuriyet", "Cumhuriyet", "left"], ["aa", "AA", "mid"],
  ["birgun", "BirGün", "left"], ["karar", "Karar", "right"], ["ahaber", "A Haber", "right"], ["diken", "Diken", "left"], ["tele1", "Tele1", "left"],
  ["dirilis", "Diriliş Postası", "right"], ["takvim", "Takvim", "right"]].map(([s, name, bloc]) => ({ s, name, bloc }));
const DIFF1 = "hurriyet, aksam, trthaber, tgrt, ntv, aa, birgun ve ahaber 41 tutuklamayı; sondakika, yenisafak, star, haberturk, mynet ve karar 72 gözaltıyı öne çıkarıyor; haberler, yenisafak, mynet ve cumhuriyet İçişleri Bakanlığı duyurusunu anıyor; sabah 'sözde yardım kuruluşlarına finans' gerekçesini, ahaber 'ağır darbe' ifadesini ekliyor.";
const DIFF2 = "Gözaltı sayısı kurumlara göre değişiyor (trthaber, diken, tele1, dirilis 36; takvim 41; sabah 53 gözaltı kararı; star 53 şüpheli); habertürk ve dirilis operasyonu Bakan Gürlek'in adıyla duyuruyor; ntv kadınların fotoğraftan seçildiği ayrıntıyı, ahaber aldatılan eşin CİMER ihbarını, takvim 2 milyon euroluk ağı öne çıkarıyor.";

test("pSplitPoints: w10-s5316 gives 4 panels with blocs", () => {
  const p = L.pSplitPoints(DIFF1, OUT);
  assert.deepEqual(p.map((x) => x.bloc), ["right", "right", "right", "right"]);
  assert.deepEqual(p.map((x) => x.outlets.length), [8, 6, 4, 2]);
  assert.deepEqual(p[0].outlets, ["hurriyet", "aksam", "trthaber", "tgrt", "ntv", "aa", "birgun", "ahaber"]);
  assert.equal(p[3].word, "sözde yardım kuruluşlarına finans");
  assert.equal(p[0].word, "");
  assert.equal(p[1].text, "sondakika, yenisafak, star, haberturk, mynet ve karar 72 gözaltıyı öne çıkarıyor");
});
test("pSplitPoints: w8-s1652 keeps ';' inside parentheses", () => {
  const p = L.pSplitPoints(DIFF2, OUT);
  assert.equal(p.length, 3);
  assert.ok(p[0].text.startsWith("Gözaltı sayısı") && p[0].text.endsWith("53 şüpheli)"));
  assert.deepEqual(p[0].outlets.sort(), ["dirilis", "diken", "sabah", "star", "takvim", "trthaber", "tele1"].sort());
  assert.deepEqual(p[1].outlets, ["haberturk", "dirilis"]);
  assert.deepEqual(p[2].outlets, ["ntv", "ahaber", "takvim"]);
  assert.deepEqual(p.map((x) => x.bloc), ["right", "right", "right"]);
});
test("pSplitPoints: names, slugs, folded spellings, 've', 'diğerleri'", () => {
  const p = L.pSplitPoints("TRT Haber, ahaber ve habertürk 5 kişi dedi; birgun ve tele1 başka dedi; diğerleri sustu", OUT);
  assert.deepEqual(p[0].outlets, ["trthaber", "ahaber", "haberturk"]);
  assert.deepEqual(p[1], { text: "birgun ve tele1 başka dedi", outlets: ["birgun", "tele1"], bloc: "left", word: "" });
  assert.equal(p[2].outlets.length, OUT.length - 5);
  assert.ok(!p[2].outlets.includes("birgun") && !p[2].outlets.includes("trthaber"));
  assert.equal(p.length, 3);
});
test("pSplitPoints: caps at 5 panels", () => {
  assert.equal(L.pSplitPoints("a; b; c; d; e; f; g", []).length, 5);
});
test("pSplitPoints: no separator → one mid panel", () => {
  assert.deepEqual(L.pSplitPoints("tek cümle", []), [{ text: "tek cümle", outlets: [], bloc: "mid", word: "" }]);
});
test("pSplitPoints: panel bloc is the majority, ties and empty are mid", () => {
  const O = [["a", "right"], ["b", "right"], ["c", "left"]].map(([s, bloc]) => ({ s, name: s, bloc }));
  assert.equal(L.pSplitPoints("a, b, c", O)[0].bloc, "right");
  assert.equal(L.pSplitPoints("a ve c", O)[0].bloc, "mid");
  assert.equal(L.pSplitPoints("hiçbiri", O)[0].bloc, "mid");
});

test("axisDist and nearestParty", () => {
  const ax = (eco, soc, sec, st, nat, cul) => ({ eco, soc, sec, st, nat, cul });
  const o = ax(50, 50, 50, 50, 50, 50);
  assert.equal(L.axisDist(o, ax(53, 54, 50, 50, 50, 50)), 5);
  assert.equal(L.axisDist(o, { eco: 1 }), null);
  const ps = [{ s: "far", ...ax(0, 0, 0, 0, 0, 0) }, { s: "near", ...ax(52, 50, 50, 50, 50, 50) }, { s: "gap", eco: 50 }];
  const n = L.nearestParty(o, ps);
  assert.equal(n.p.s, "near"); assert.equal(n.d, 2);
  assert.equal(L.partyRank(o, ps).length, 2);
  assert.equal(L.nearestParty({ eco: 1 }, ps), null);
});
test("a minor party never ranks ahead of a major one", () => {
  const o = { eco: 50, soc: 50, sec: 50, st: 50, nat: 50, cul: 50 };
  const mk = (s, v, minor) => ({ s, minor, eco: v, soc: v, sec: v, st: v, nat: v, cul: v });
  assert.equal(L.nearestParty(o, [mk("small", 50, true), mk("big", 80)]).p.s, "big");
});
test("alias matching: hits, suffixes, false positives", () => {
  const P = ["akp", "chp", "dem", "tip", "deva", "zafer", "yep", "dp", "saadet"].map((s) => ({ s }));
  const c = L.compileAliases(P);
  const m = (t) => L.matchParties(t, c).sort();
  assert.deepEqual(m("CHP'li belediye başkanı gözaltına alındı"), ["chp"]);
  assert.deepEqual(m("AK Parti ile CHP arasında gerilim"), ["akp", "chp"]);
  assert.deepEqual(m("AK PARTİ'den açıklama"), ["akp"]);
  assert.deepEqual(m("DEM Parti heyeti Bahçeli ile görüştü"), ["dem"]);
  assert.deepEqual(m("Zafer Partisi Genel Başkanı konuştu"), ["zafer"]);
  assert.deepEqual(m("TİP milletvekili önerge verdi"), ["tip"]);
  /* false positives */
  assert.deepEqual(m("Kachpa ve archpoint haberi"), []);
  assert.deepEqual(m("Milli takım büyük zafer kazandı"), []);
  assert.deepEqual(m("Çay için dem zamanı"), []);
  assert.deepEqual(m("Tıp fakültesi ve tip değişikliği"), []);
  assert.deepEqual(m("Bu deva değil, saadet zinciri"), []);
  assert.deepEqual(m("ABD'de Demokrat Parti adayı Yeni Parti kuracak"), ["yep"]);
  assert.deepEqual(m("Murat Cem Akpınar"), []);
  assert.deepEqual(m("AKPM Başkanı konuştu"), []);
  assert.deepEqual(m("AKP'li vekil istifa etti"), ["akp"]);
  assert.deepEqual(m("YENİ Partili Murat Emir"), ["yep"]);
  assert.deepEqual(m("YENİ PARTİ kuruldu"), ["yep"]);
  assert.deepEqual(m("Bakan yeni parti kurdu"), []);
});
test("mentionStats, mentionShares and n<10 suppression", () => {
  const c = L.compileAliases([{ s: "chp" }, { s: "mhp" }]);
  const rows = [{ s: "a", t: "CHP açıklama", v: 40 }, { s: "a", t: "Hava durumu", v: 0 }, { s: "b", t: "CHP ve MHP", v: 20 }, { s: "b", t: "Spor", v: 0 }];
  const st = L.mentionStats(rows, c);
  assert.deepEqual(st.a, { n: 2, any: 1, m: { chp: { c: 1, sum: 40 } } });
  assert.equal(st.b.m.mhp.c, 1);
  const sh = L.mentionShares(st, ["chp", "mhp"], () => "left");
  assert.equal(sh.a.chp.rate, 0.5); assert.equal(sh.a.chp.bloc, 0.5); assert.equal(sh.a.mhp.rate, 0);
  assert.deepEqual(L.toneCell({ c: 9, sum: 90 }), { n: 9, mean: null });
  assert.deepEqual(L.toneCell({ c: 10, sum: 100 }), { n: 10, mean: 10 });
  assert.deepEqual(L.toneCell(undefined), { n: 0, mean: null });
});
test("anEmpty", () => {
  for (const v of ["", null, "—", "Belirtilmiyor", "Başlıkta yok", "  "]) assert.equal(L.anEmpty(v), true, String(v));
  assert.equal(L.anEmpty("Şüpheliler"), false);
  /* real narrative values that merely contain "yok" are values, not "unset" */
  for (const v of ["Kadroda yok", "Uzun yokluk", "4 hafta yokluk", "Olumsuz durum yok", "— alıntı"]) assert.equal(L.anEmpty(v), false, v);
  assert.equal(L.anEmpty(" yok "), true);
});
test("narrHabits: skip and repeat against the other outlets in the same events", () => {
  /* outlet a leaves blame empty in all 4 events, b/c never do; a always picks frame X, b picks X once */
  const N = {};
  for (let i = 0; i < 4; i++) N["e" + i] = { rows: [{ s: "a", frame: "X", blame: "" }, { s: "b", frame: i ? "Y" : "X", blame: "B" }, { s: "c", frame: "Z", blame: "B" }] };
  const H = L.narrHabits(N, Object.keys(N), ["frame", "blame"]), a = H.find((h) => h.s === "a"), b = H.find((h) => h.s === "b");
  assert.equal(a.n, 4);
  assert.equal(a.skip.blame.k, 4); assert.equal(a.skip.blame.e, 0); assert.equal(a.skip.blame.z, 0); /* zero variance: no z */
  assert.equal(a.rep.frame.val, "X"); assert.equal(a.rep.frame.k, 4); assert.equal(a.rep.frame.e, 0.5);
  assert.equal(b.skip.blame.k, 0); assert.equal(b.skip.blame.e, 2); /* half of the others (a) are empty in each event */
  assert.equal(b.rep.frame && b.rep.frame.val, "Y");
  assert.deepEqual(L.narrHabits({ x: { rows: [{ s: "a" }] } }, ["x"]), []); /* one-outlet events have nobody to compare with */
});
test("narrFindings thresholds, kinds and order", () => {
  const h = (s, n, rep, skip) => ({ s, n, rep, skip });
  const H = [h("a", 20, { frame: { val: "X", k: 12, e: 4, v: 4, z: 4 } }, { blame: { k: 18, e: 10, v: 4, z: 4.5 } }),
    h("b", 20, {}, { moral: { k: 2, e: 8, v: 4, z: -3 } }),
    h("c", 20, { frame: { val: "Q", k: 5, e: 4.5, v: .01, z: 5 } }, {}), /* big z but < 8 points: dropped */
    h("d", 5, { frame: { val: "X", k: 5, e: 0, v: 1, z: 9 } }, {})]; /* under minN */
  const F = L.narrFindings(H, 10);
  assert.deepEqual(F.map((f) => [f.s, f.kind, f.d]), [["a", "skip", "blame"], ["a", "rep", "frame"], ["b", "fill", "moral"]]);
});
test("narrTimeline counts per week and side", () => {
  const N = { a: { rows: [{ s: "l", frame: "X" }, { s: "r", frame: "Y" }, { s: "r", frame: "" }] }, b: { rows: [{ s: "l", frame: "Y" }] } };
  const T = L.narrTimeline(N, [{ k: "w1", l: "1", keys: ["a"] }, { k: "w2", l: "2", keys: ["b"] }], "frame", 1, (s) => (s === "l" ? "left" : "right"), true);
  assert.deepEqual(T.vals, ["Y", ""]);
  assert.equal(T.weeks[0].side.right.n, 2); assert.equal(T.weeks[0].side.right.c.Y, 1); assert.equal(T.weeks[0].side.right.c[""], 1);
  assert.equal(T.weeks[1].side.left.c.Y, 1); assert.equal(T.weeks[0].side.left.c.X, undefined);
});
test("narrMatrix shared slots and alone counts", () => {
  const M = L.narrMatrix([{ s: "a", frame: "X", blame: "P" }, { s: "b", frame: "X", blame: "Q" }, { s: "c", frame: "Z", blame: "" }], ["frame", "blame"]);
  assert.deepEqual(M.slot.frame, { X: 0 }); assert.deepEqual(M.slot.blame, {});
  assert.deepEqual(M.alone, { a: 1, b: 1, c: 1 }); /* P, Q and Z are each chosen by one outlet */
});
test("biasBrief: Turkish one-liner, alias, missing, empty", () => {
  const reg = { "salience-bias": { tr: "Belirginlik yanlılığı", en: "Salience Bias", df: "Göze çarpan bilgiye odaklanmak." }, "base-rate": { tr: "Taban oranı", en: "Base rate", df: "Genel oranı yok saymak." }, empty: { tr: "X", en: "X", df: "" } };
  assert.deepEqual(L.biasBrief("salience-bias", reg, (x) => x), { name: "Belirginlik yanlılığı", en: "Salience Bias", text: "Göze çarpan bilgiye odaklanmak." });
  assert.equal(L.biasBrief("base-rate-fallacy", reg, (x) => ({ "base-rate-fallacy": "base-rate" })[x] || x).name, "Taban oranı");
  assert.equal(L.biasBrief("nope", reg, (x) => x), null);
  assert.equal(L.biasBrief("empty", reg, (x) => x), null);
});
test("anPage: which Anlatı page a query shows", () => {
  assert.equal(L.anPage({}), "nasil");
  assert.equal(L.anPage({ t: "sezon" }), "sezon");
  assert.equal(L.anPage({ n: "w9-s1" }), "olay");
  assert.equal(L.anPage({ w: "w9", v: "ag" }), "olay");
  assert.equal(L.anPage({ t: "bogus" }), "nasil");
  assert.equal(L.anPage({ t: "nasil", n: "x" }), "nasil");
});

/* Review status badges (docs/superpowers/plans/2026-11-14-review-status-and-feedback.md) */
const RV_F = { id: "framing-effect", tier: "ai_confident" }, RV_N = { id: "salience-bias", tier: "needs_human" };
const rv = (status, extra) => Object.assign({ status, note: "", pack: "p1", text: "h1" }, extra || {});
test("verified review on the current pack shows İnsan doğruladı", () => {
  assert.equal(L.reviewState(RV_F, rv("verified"), "p1", "h1").label, "İnsan doğruladı");
});
test("corrected review shows İnsan düzeltti", () => {
  assert.equal(L.reviewState(RV_N, rv("corrected", { note: "x" }), "p1", "h1").label, "İnsan düzeltti");
});
test("rejected review marks the finding rejected", () => {
  assert.equal(L.reviewState(RV_F, rv("rejected"), "p1", "h1").state, "reddedildi");
});
test("review from another pack is ignored and the tier is shown", () => {
  assert.equal(L.reviewState(RV_F, rv("rejected", { pack: "p0" }), "p1", "h1").state, "ai_onayli");
  assert.equal(L.reviewValid(rv("rejected", { pack: "p0" }), "p1", "h1"), false);
});
test("review on changed event text is ignored", () => {
  assert.equal(L.reviewState(RV_N, rv("verified", { text: "h0" }), "p1", "h1").state, "insan_bekliyor");
});
test("unreviewed ai_confident shows Hipotez with the fixed tooltip", () => {
  const s = L.reviewState(RV_F, null, "p1", "h1");
  assert.equal(s.label, "Hipotez");
  assert.equal(s.tip, "Bu bir hipotez, doğrulanmış bir bulgu değil: AI bu örüntüyü öne sürdü ve sorgulayan inceleme reddetmedi ya da koşullardan en az birini doğruladı. Henüz insan kontrolünden geçmedi.");
});
test("unreviewed needs_human shows İnsan kontrolü bekliyor", () => {
  assert.equal(L.reviewState(RV_N, null, "p1", "h1").label, "İnsan kontrolü bekliyor");
});
test("finding without a tier (older data) waits for a person", () => {
  assert.equal(L.reviewState({ id: "x" }, null, "p1", "h1").state, "insan_bekliyor");
});
test("review saved before packs were recorded still applies", () => {
  assert.equal(L.reviewState(RV_F, { status: "corrected", note: "n" }, "p1", "h1").state, "duzeltildi");
});
test("reviewsExport carries pack and text for every review", () => {
  const out = L.reviewsExport({ "e1__framing-effect": rv("verified", { at: "t" }), "narr__k": { status: "rejected", note: "", at: "t" } }, "p1");
  assert.equal(out.pack, "p1");
  assert.deepEqual(out.reviews.map((r) => r.key), ["e1__framing-effect", "narr__k"]);
  assert.deepEqual(Object.keys(out.reviews[0]).sort(), ["at", "key", "note", "pack", "status", "text"]);
});
test("reviewOrder sorts human-checked first, waiting last", () => {
  const states = ["insan_bekliyor", "ai_onayli", "duzeltildi", "dogrulandi"];
  assert.deepEqual(states.slice().sort((a, b) => L.reviewOrder(a) - L.reviewOrder(b)), ["dogrulandi", "duzeltildi", "ai_onayli", "insan_bekliyor"]);
});
test("reviewCounts line lists only non-zero groups", () => {
  assert.equal(L.reviewCountsLine({ ai_onayli: 2, insan_bekliyor: 1 }), "2 bulgu hipotez · 1 bulgu insan kontrolü bekliyor");
  assert.equal(L.reviewCountsLine({ insan_bekliyor: 3 }), "3 bulgu insan kontrolü bekliyor");
  assert.equal(L.reviewCountsLine({}), "");
});
test("reviewsExport carries the new-pattern flag only when set", () => {
  const out = L.reviewsExport({ "e1__a": rv("corrected", { note: "n", new_pattern: true }), "e1__b": rv("verified") }, "p1");
  assert.equal(out.reviews[0].new_pattern, true);
  assert.equal("new_pattern" in out.reviews[1], false);
});

/* Medyanın oyunları (docs/superpowers/plans/2026-11-14-medyanin-oyunlari.md) */
const done = (findings) => ({ status: "review_complete", findings });
test("media group comes first and behavioural second", () => {
  const g = L.findingGroups(done([{ id: "framing-effect" }]), done([{ id: "labeling" }]));
  assert.deepEqual(g.map((x) => x.group), ["Medyanın oyunları", "Davranışsal yanlılıklar"]);
  assert.deepEqual(g.map((x) => x.state), ["ok", "ok"]);
});
test("event without a media review shows incelenemedi, not an empty group", () => {
  const g = L.findingGroups(done([{ id: "framing-effect" }]), null);
  assert.deepEqual([g[0].group, g[0].state, g[0].findings.length], ["Medyanın oyunları", "incelenemedi", 0]);
});
test("incomplete media review shows incelenemedi", () => {
  assert.equal(L.findingGroups(done([]), { status: "analysis_incomplete", findings: [] })[0].state, "incelenemedi");
});
test("group with a completed review and no findings is omitted", () => {
  assert.deepEqual(L.findingGroups(done([]), done([{ id: "labeling" }])).map((x) => x.group), ["Medyanın oyunları"]);
  assert.deepEqual(L.findingGroups(done([]), done([])), []);
});
test("event with no behavioural review has no groups at all", () => {
  assert.deepEqual(L.findingGroups(null, null), []);
});
test("mediaCoverage sorts 26 concepts into live, not live, retired and not measurable", () => {
  const c = L.mediaCoverage(["fear-appeal", "anchoring-bias"], ["labeling"]);
  assert.equal(L.MEDIA_CONCEPTS.length, 26);
  assert.equal(c.notMeasurable.length, 9);
  assert.equal(c.ai.length + c.notLive.length, 12);
  assert.deepEqual(c.retired, ["Kişiye saldırı", "Seçmeci kanıt kullanımı", "Yanlış ikilem", "Korkuya başvurma", "Korkuluk safsatası"]);
  assert.deepEqual(c.ai.map((x) => x.id), ["labeling"]);
  assert.deepEqual(c.scorer.map((x) => x.id), ["fear-appeal"]);
  assert.ok(c.notMeasurable.includes("Kaynak seçimi"));
});
test("mediaRuleCounts counts only media-technique rule keys across an event's headlines", () => {
  const arts = [{ k: ["fear-appeal", "anchoring-bias"] }, { k: ["fear-appeal"] }, { k: [] }];
  assert.deepEqual(L.mediaRuleCounts(arts), [{ id: "fear-appeal", tr: "Korkuya başvurma", n: 2 }]);
});

test("profileSig / profileKey", () => {
  const m = [{ a: "x", b: "y", rho: .5, q: .01 }, { a: "ai1", b: "ai2", rho: .9, q: .001 }, { a: "x", b: "ai1", rho: -.7, q: .02 }, { a: "y", b: "z", rho: .8, q: .2 }, { a: "z", b: "x", rho: null, q: null }];
  assert.equal(L.profileSig(m[0]), true); assert.equal(L.profileSig(m[3]), false); assert.equal(L.profileSig(m[4]), false); assert.equal(L.profileSig(null), false);
  const kind = (k) => (k.startsWith("ai") ? "ai" : "kural");
  assert.deepEqual(L.profileKey(m, kind).map((c) => c.rho), [-.7, .5]);  // AI x AI dropped, |rho| order, q >= .05 dropped
});
test("profileDistance", () => {
  const ms = [{ k: "a" }, { k: "b" }];
  const os = [{ s: "p", m: { a: 0, b: 0 } }, { s: "q", m: { a: 0, b: 0 } }, { s: "r", m: { a: 10, b: null } }];
  const r = L.profileDistance(os, ms);
  assert.equal(r[0].o.s, "r");                          // the outlier first
  assert.equal(r[0].top.length, 1);                     // only measures it has
  assert.ok(Math.abs(r[0].d - Math.SQRT2) < 1e-9);      // z of 10 among {0,0,10}: (10-10/3)/sd
  assert.equal(r[2].d, r[1].d);
});

test("notices: a custom URL rule is not cached before the URL packs arrive", () => {
  // load it as the page does (as a plain script, it registers the global CM3 that its own tail calls)
  const ctx = {}; require("vm").runInNewContext(require("fs").readFileSync(require("path").join(__dirname, "../js/turkish-layer.js"), "utf8"), ctx);
  const CM3 = ctx.CM3;
  const A = [{ i: "a1", s: "o", t: "haber", d: "2026-11-01T10:00", k: [], v: 0, p: 1 }];
  const D = { S: [{ s: "o" }], A, E: [{ i: "e1", a: ["a1"], s: ["o"] }], FD: [], meta: {} };
  const rule = { url: "\\/duyuru\\/", keywords: ["MAHKEMESİ"] };
  assert.equal(CM3.notices(D, rule).total, 0);          // URLs not loaded yet: provisional "no"
  A[0].u = "https://x.com/duyuru/1";                       // the URL packs arrive
  assert.equal(CM3.notices(D, rule).total, 1);          // recomputed, not the cached provisional answer
  A[0].u = undefined; A[0].nu = 1;                         // built-in rule: precomputed bit, cached as before
  assert.equal(CM3.notices(D).total, 1);
});

/* AI denetim masası (Yönetim › Bilişsel inceleme): structured expert reviews that train the AI. */
test("deskDoc maps verdicts onto review statuses and requires the why", () => {
  assert.equal(L.deskDoc({}).error, "Bir karar seçin.");
  assert.deepEqual(L.deskDoc({ verdict: "correct", conditions: ["met", "unclear"] }),
    { status: "verified", verdict: "correct", conditions: ["met", "unclear"], reason: "", card: "", note: "" });
  assert.equal(L.deskDoc({ verdict: "wrong" }).error, "Yanlış kararı için bir neden seçin.");
  assert.equal(L.deskDoc({ verdict: "wrong", reason: "quoted_speaker" }).status, "rejected");
  assert.equal(L.deskDoc({ verdict: "partly", note: "  " }).error, "Kısmen doğru için ne düzeltilmesi gerektiğini yazın.");
  assert.equal(L.deskDoc({ verdict: "partly", note: "alıntı eksik" }).status, "corrected");
  assert.equal(L.deskDoc({ verdict: "wrong", reason: "wrong_concept" }).error, "Doğru kavramı seçin.");
  assert.equal(L.deskDoc({ verdict: "wrong", reason: "wrong_concept", card: "anchoring-bias" }).card, "anchoring-bias");
  assert.equal(L.deskDoc({ verdict: "correct", conditions: ["met", "maybe"] }).error, "Koşul yanıtı tanınmadı.");
});
test("deskQueue filters by state, concept and outlet, groups by concept", () => {
  const items = [{ key: "e1__b", card: "b", name: "Beta", outlets: ["x"], size: 3 }, { key: "e2__a", card: "a", name: "Alfa", outlets: ["y"], size: 9 },
    { key: "e3__a", card: "a", name: "Alfa", outlets: ["x"], size: 20 }];
  const rev = { "e2__a": { status: "verified" } };
  assert.deepEqual(L.deskQueue(items, rev, {}).map((i) => i.key), ["e3__a", "e1__b"]);
  assert.deepEqual(L.deskQueue(items, rev, { state: "done" }).map((i) => i.key), ["e2__a"]);
  assert.deepEqual(L.deskQueue(items, rev, { state: "all", outlet: "x" }).map((i) => i.key), ["e3__a", "e1__b"]);
  assert.deepEqual(L.deskQueue(items, rev, { state: "all", card: "a" }).map((i) => i.key), ["e3__a", "e2__a"]);
});
test("deskStats counts kept reviews per concept with the same lower bound as the Python gate", () => {
  const items = [1, 2, 3].map((n) => ({ key: "e" + n + "__a", card: "a", name: "Alfa" })).concat([{ key: "e9__b", card: "b", name: "Beta" }]);
  const rev = { "e1__a": { status: "verified" }, "e2__a": { status: "corrected" }, "e3__a": { status: "rejected" } };
  const s = L.deskStats(items, rev, 20);
  assert.equal(s.done, 3); assert.equal(s.total, 4); assert.equal(s.measurable, 0);
  const a = s.cards.find((c) => c.card === "a");
  assert.deepEqual([a.reviewed, a.kept, a.need], [3, 2, 17]);
  assert.ok(Math.abs(a.lower - 0.2535) < 1e-3);   /* wilson_lower(2, 3) in validation/feedback/stats.py */
  assert.equal(s.cards.find((c) => c.card === "b").lower, null);
});
test("reviewsExport carries the structured review", () => {
  const out = L.reviewsExport({ "e1__a": { status: "rejected", verdict: "wrong", reason: "quoted_speaker", conditions: ["unmet"], card: "", ms: 4200, note: "" } }, "p1");
  assert.deepEqual([out.reviews[0].verdict, out.reviews[0].reason, out.reviews[0].conditions, out.reviews[0].ms], ["wrong", "quoted_speaker", ["unmet"], 4200]);
});
test("lensSentence: strong wording only when strong", () => {
  assert.equal(L.lensSentence("Sabah", "loaded", { n: 40, rr: 2.4, lo: 1.8, hi: 3.1, strong: true }),
    "Sabah aynı haberlerde sistematik olarak daha sık yüklü başlık atıyor (2,4 kat; %95 aralık 1,8–3,1; 40 haber).");
  assert.equal(L.lensSentence("Sabah", "first", { n: 30, rr: 0.6, lo: 0.4, hi: 0.9, strong: false }),
    "Sabah, aynı haberlerde “ilk veriş” bakımından diğer kurumların 0,6 katı (%95 aralık 0,4–0,9; 30 haber).");
  assert.equal(L.lensSentence("Sabah", "loaded", { n: 25, rr: 0, lo: null, hi: null, strong: false }),
    "Sabah · bu 25 haberin hiçbirinde “yüklü başlık” yok; diğer kurumlarda var.");
  assert.equal(L.lensSentence("Sabah", "loaded", { n: 25, rr: null, lo: null, hi: null, strong: false }),
    "Sabah · bu 25 haberde “yüklü başlık” yalnızca bu kurumda var; diğer kurumlarda yok.");
});
test("lensSentence: nobody does it is not 'only this outlet'; tiny bounds print <0,1", () => {
  assert.equal(L.lensSentence("Tele1", "harsher", { n: 45, rr: null, lo: null, hi: null, none: true, strong: false }),
    "Tele1 · bu 45 haberin hiçbirinde “haberinden sert başlık” ne bu kurumda ne diğer kurumlarda var.");
  assert.equal(L.lensSentence("Diken", "loaded", { n: 30, rr: 0.4, lo: 0.02, hi: 0.9, strong: false }),
    "Diken, aynı haberlerde “yüklü başlık” bakımından diğer kurumların 0,4 katı (%95 aralık <0,1–0,9; 30 haber).");
});
test("lensSentence: strong and rr<1 says daha seyrek", () => {
  assert.match(L.lensSentence("Sabah", "skip", { n: 40, rr: 0.5, lo: 0.3, hi: 0.8, strong: true }), /daha seyrek büyük olayları atlıyor/);
});
test("lensDistanceText", () => {
  assert.equal(L.lensDistanceText(1.6), "Ortalamada diğer kurumlardan 1,6 kat farklı davranıyor.");
  assert.equal(L.lensDistanceText(null), "Bu dilimde yeterli haber yok.");
});

test("blind helpers", () => {
  assert.equal(L.blindKey("b-A1", "e1__c1"), "blind__b-A1__e1__c1");
  assert.equal(L.blindOpen({ not_before: null }, "2026-11-21"), true);
  assert.equal(L.blindOpen({ not_before: "2026-12-05" }, "2026-12-04"), false);
  assert.equal(L.blindOpen({ not_before: "2026-12-05" }, "2026-12-05"), true);
  const pk = { id: "n-A2", kind: "narrative", items: [{ item: "k1__sabah" }, { item: "k1__ntv" }] };
  assert.deepEqual(L.blindProgress(pk, { "blind__n-A2__k1__sabah": { answers: { blame_level: "none", frame_category: "Spor" } },
                                         "blind__n-A2__k1__ntv": { answers: { blame_level: "none" } } }), { done: 1, total: 2 });
});
test("blindHidden hides an unfinished packet's items from the regular queues", () => {
  const blind = { packets: [
    { id: "b-A1", kind: "behaviour", items: [{ item: "e1__c1", event: "e1" }, { item: "e1__c2", event: "e1" }] },
    { id: "n-A2", kind: "narrative", items: [{ item: "k1__sabah", event: "k1" }, { item: "k1__ntv", event: "k1" }] }] };
  const done = (id, i) => ({ ["blind__" + id + "__" + i]: { answers: { present: "yes", blame_level: "none", frame_category: "Spor" } } });
  assert.deepEqual([...L.blindHidden(blind, {})].sort(), ["e1__c1", "e1__c2", "narr__k1"]);
  assert.deepEqual([...L.blindHidden(blind, done("b-A1", "e1__c1"))].sort(), ["e1__c1", "e1__c2", "narr__k1"]);
  const all = { ...done("b-A1", "e1__c1"), ...done("b-A1", "e1__c2") };
  assert.deepEqual([...L.blindHidden(blind, all)], ["narr__k1"]);
  assert.equal(L.blindHidden(null, {}).size, 0);
});
const BLIND_CATS = { categories: ["Spor", "Diğer"], packets: [] };
test("blind item shows no AI", () => {
  const pk = { id: "b-A1", kind: "behaviour", events: { e1: { baslik: "Başlık", metin: "[sabah · 10:00] Haber" } } };
  const h = L.blindItemHtml(BLIND_CATS, pk, { item: "e1__c1", event: "e1", card: "c1", ad: "Card", tanim: "Tanım", kosullar: ["k1"] }, {});
  assert.ok(h.includes("[sabah · 10:00] Haber") && h.includes("Tanım"));
  assert.ok(!/AI|Yapay|kanıt|Doğrulan|Belirsiz|#\/olay/.test(h));
});
test("blind narrative item and saved answer", () => {
  const pk = { id: "n-A2", kind: "narrative", events: { g: { olay: "Gemi battı." } } };
  const h = L.blindItemHtml(BLIND_CATS, pk, { item: "g__ntv", event: "g", kurum: "NTV", baslik: "Gemi alabora oldu" }, { blame_level: "implied", frame_category: "Spor" });
  assert.ok(h.includes("Gemi battı.") && h.includes("NTV") && h.includes("Gemi alabora oldu"));
  assert.ok(/aria-checked="true"[^>]*data-v="implied"/.test(h) && /<option value="Spor" selected/.test(h) && h.includes("Emin değilim"));
});
test("export keeps blind answers", () => {
  const x = L.reviewsExport({ "blind__b-A1__e1__c1": { status: "coded", answers: { present: "yes" } } }, "p1");
  assert.deepEqual(x.reviews[0].answers, { present: "yes" });
});
test("narrQualityLine", () => {
  assert.equal(L.narrQualityLine(undefined), "");
  assert.equal(L.narrQualityLine({ events: 5, blame_level: { agreement: 0.8 } }), "");
  const nq = { events: 61, codebook_approved: true, blame_level: { agreement: 0.824 }, frame_category: { agreement: 0.6 } };
  assert.equal(L.narrQualityLine(nq),
    "Bu kodlama, elle kodlanmış 61 olayda insan kodlamasıyla karşılaştırıldı: sorumlu tutmada %82, çerçevede %60 uyum.");
  assert.ok(L.narrQualityLine({ ...nq, codebook_approved: false }).endsWith(" Kategori listesi henüz onaylanmadı."));
});
