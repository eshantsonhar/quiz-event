import { chromium } from "playwright";
const browser = await chromium.launch({ headless: false, args: ["--window-size=1400,900"] });
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
page.on("pageerror", (e) => console.log("PAGEERROR:", e.message.slice(0,200)));
await page.goto("http://127.0.0.1:4173/", { waitUntil: "load", timeout: 60000 });
await page.waitForSelector("button[data-team-index='0']", { timeout: 120000 });
await page.waitForTimeout(15000);
const st = await page.evaluate(() => {
  const bm = document.querySelector("build-menu");
  const gv = bm?.game;
  const players = gv?.players?.() ?? [];
  return {
    ticks: gv?.ticks?.(),
    spawn: gv?.inSpawnPhase?.(),
    myClientID: gv?.myClientID?.(),
    myPlayer: gv?.myPlayer?.() ? { id: gv.myPlayer().id?.(), name: gv.myPlayer().name?.(), clientID: gv.myPlayer().clientID?.() } : null,
    names: players.slice(0, 8).map(p => ({ id: p.id?.(), name: p.name?.(), clientID: p.clientID?.(), bot: p.isBot?.() })),
  };
});
console.log(JSON.stringify(st, null, 1));
// click team 2 button and re-check
await page.click("button[data-team-index='2']");
await page.waitForTimeout(3000);
const st2 = await page.evaluate(() => {
  const gv = document.querySelector("build-menu")?.game;
  return { myClientID: gv?.myClientID?.(), myName: gv?.myPlayer?.()?.name?.() };
});
console.log("after switch:", JSON.stringify(st2));
await page.screenshot({ path: "smoke5.png", timeout: 15000 }).catch(()=>{});
await browser.close();
