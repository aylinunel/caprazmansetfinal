// node artifact.cjs <artifactDir>  — loads the built artifact (base64 packs, split parts) and exits 1 unless
// every article, url and lede that core.meta.counts promises actually arrives in the page.
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const root = path.resolve(process.argv[2] || "dist/artifact");
const srv = http.createServer((q, s) => {
  const f = path.join(root, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html"));
  if (!f.startsWith(root) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { "content-type": f.endsWith(".html") ? "text/html; charset=utf-8" : "text/plain" }); s.end(fs.readFileSync(f));
}).listen(0, async () => {
  const b = await chromium.launch(), p = await b.newPage(), errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  // vendor/ 404s are expected: index.html tries a local copy, then the CDN
  p.on("response", (r) => { if (r.status() >= 400 && !r.url().includes("/vendor/")) errs.push(r.status() + " " + r.url()); });
  try {
  await p.goto(`http://127.0.0.1:${srv.address().port}/index.html#/olaylar`);  // a page that loads every month
  await p.waitForFunction(() => window.CM_ART && window.cmUrls && window.DATA, null, { timeout: 120000 });
  const got = await p.evaluate(async () => {
    await window.cmUrls(); const L = await window.cmLedes(), A = Object.values(window.CM_ART), c = window.DATA.meta.counts;
    return { articles: A.length, want: c.articles, noUrl: A.filter((a) => !a.u).length, ledes: L.size, wantLedes: c.ledes };
  });
  if (got.articles !== got.want) errs.push(`articles ${got.articles} != ${got.want}`);
  if (got.noUrl) errs.push(`${got.noUrl} articles without a url`);
  if (got.ledes !== got.wantLedes) errs.push(`ledes ${got.ledes} != ${got.wantLedes}`);
  console.log(JSON.stringify(got));
  } catch (e) { errs.push("load failed: " + e.message.split("\n")[0]); }
  console.log(errs.length ? errs.join("\n") : "artifact ok");
  await b.close(); srv.close(); process.exit(errs.length ? 1 : 0);
});
