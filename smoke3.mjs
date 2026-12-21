import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader","--ignore-gpu-blocklist","--enable-webgl","--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
page.on("pageerror", (e) => console.log("PAGEERROR:", e.message.slice(0,300)));
page.on("console", (m) => {
  const t = m.text();
  if (m.type() === "error" || /map|worker|game|quiz|lobby/i.test(t)) console.log(m.type().toUpperCase()+":", t.slice(0,250));
});
await page.goto("http://127.0.0.1:4173/?allow-software-gl", { waitUntil: "load", timeout: 60000 });
for (let i = 0; i < 18; i++) {
  await page.waitForTimeout(10000);
  const st = await page.evaluate(() => {
    const bm = document.querySelector("build-menu");
    const gv = bm?.game ?? window.__gv;
    const bar = !!document.querySelector("button[data-team-index='0']");
    return { bar, hasGameView: !!gv, ticks: gv?.ticks?.() };
  }).catch(e => ({ err: String(e).slice(0,100) }));
  console.log(`t=${(i+1)*10}s`, JSON.stringify(st));
  if (st.bar && st.hasGameView) break;
}
await browser.close();
