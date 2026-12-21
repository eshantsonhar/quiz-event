import { chromium } from "playwright";
const browser = await chromium.launch({ headless: false, args: ["--window-size=1400,900"] });
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
page.on("pageerror", (e) => console.log("PAGEERROR:", e.message.slice(0,200)));
await page.goto("http://127.0.0.1:4173/", { waitUntil: "load", timeout: 60000 });
for (let i = 0; i < 24; i++) {
  await page.waitForTimeout(5000);
  const st = await page.evaluate(() => {
    const bm = document.querySelector("build-menu");
    const gv = bm?.game;
    return {
      bar: !!document.querySelector("button[data-team-index='0']"),
      gameView: !!gv,
      ticks: gv?.ticks?.(),
      spawn: gv?.inSpawnPhase?.(),
      players: gv?.players?.().length,
      me: gv?.myPlayer?.()?.name?.(),
    };
  }).catch(e => ({ err: String(e).slice(0,120) }));
  console.log(`t=${(i+1)*5}s`, JSON.stringify(st));
  if (st.bar && st.gameView && (st.ticks ?? 0) > 5) break;
}
await page.screenshot({ path: "smoke4.png", timeout: 15000 }).catch(()=>{});
await browser.close();
