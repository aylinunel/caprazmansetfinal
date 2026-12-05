// node months.cjs <siteDir>  — the page starts with recent months only where that is safe (load-months-on-demand):
// home and recent events show the same text as with every month, fetch no older pack, and any other page
// reloads with every month. Exits 1 on any difference.
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const root = path.resolve(process.argv[2] || "public"), fails = [];
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript" };
const srv = http.createServer((q, s) => {
  const f = path.join(root, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html"));
  if (!f.startsWith(root) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { "content-type": TYPES[path.extname(f)] || "text/plain" }); s.end(fs.readFileSync(f));
}).listen(0, async () => {
  const base = `http://127.0.0.1:${srv.address().port}/index.html`, b = await chromium.launch();
  const ready = (p) => p.waitForFunction(() => window.DATA && document.querySelector("#view") && !document.querySelector("#cm-load"), null, { timeout: 120000 });
  // late-drawn parts (the spread graph) settle after the first render: wait until the text holds for 2 s
  const text = (p) => p.evaluate(async () => {
    const t = () => document.querySelector("#view").innerText, wait = (ms) => new Promise((r) => setTimeout(r, ms));
    let a = t(); for (let i = 0; i < 15; i++) { await wait(2000); const b = t(); if (b === a) return b; a = b; } return a;
  });
  const months = (reqs) => [...new Set(reqs.map((u) => (u.match(/\/data\/[alu]-(\d{4}-\d{2})/) || [])[1]).filter(Boolean))].sort();
  async function open(hash) {
    const p = await b.newPage(), reqs = [];
    p.on("request", (r) => reqs.push(r.url())); p.on("pageerror", (e) => fails.push(`${hash}: pageerror ${e.message}`));
    await p.goto(base + hash); await ready(p); return { p, reqs };
  }
  try {
    const full = await open("#/olaylar");  // not a recent-only page: every month
    const info = await full.p.evaluate(() => {
      const L = window.DATA.meta.packs.loaded, all = window.DATA.meta.packs.months, E = window.DATA.E.slice().sort((x, y) => y.n - x.n);
      const inside = (e) => L.includes(e.f.slice(0, 7)) && L.includes(e.l.slice(0, 7));
      return { all, arts: Object.keys(window.CM_ART).length, want: window.DATA.meta.counts.articles,
        recent: E.find((e) => e.l.slice(0, 7) === all[all.length - 1]).i, old: E.find((e) => e.f.slice(0, 7) === all[0]).i };
    });
    if (info.arts !== info.want) fails.push(`full load: ${info.arts} articles, core says ${info.want}`);
    for (const hash of ["#/", "#/olay?e=" + info.recent]) {
      await full.p.evaluate((h) => { location.hash = h; }, hash); await ready(full.p);
      const want = await text(full.p), part = await open(hash), got = await text(part.p);
      const loaded = await part.p.evaluate(() => window.DATA.meta.packs.loaded), fetched = months(part.reqs);
      if (loaded.length === info.all.length) fails.push(`${hash}: loaded every month, expected recent only`);
      if (fetched.some((m) => !loaded.includes(m))) fails.push(`${hash}: fetched ${fetched} with only ${loaded} loaded`);
      if (got !== want) fails.push(`${hash}: text differs from the full load (${got.length} vs ${want.length} chars)`);
      console.log(hash, "loaded", loaded.join(","), "fetched", fetched.join(","), got === want ? "same text" : "DIFFERENT");
      if (hash === "#/") {  // leaving for a page that needs every month reloads with all of them
        await part.p.evaluate(() => { location.hash = "#/kurumlar"; });
        await part.p.waitForFunction((n) => window.DATA && window.DATA.meta.packs.loaded.length === n && document.querySelector("#view"), info.all.length, { timeout: 120000 });
        const n = await part.p.evaluate(() => Object.keys(window.CM_ART).length);
        if (n !== info.want) fails.push(`#/ -> #/kurumlar: ${n} articles after reload, expected ${info.want}`);
        console.log("#/ -> #/kurumlar reloaded with", n, "articles");
      }
      await part.p.close();
    }
    const old = await open("#/olay?e=" + info.old), ol = await old.p.evaluate(() => window.DATA.meta.packs.loaded.length);
    if (ol !== info.all.length) fails.push(`old event ${info.old}: loaded ${ol} months, expected all`);
  } catch (e) { fails.push("failed: " + e.message.split("\n")[0]); }
  console.log(fails.length ? fails.join("\n") : "months ok");
  await b.close(); srv.close(); process.exit(fails.length ? 1 : 0);
});
