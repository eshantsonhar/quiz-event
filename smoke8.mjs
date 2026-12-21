import { chromium } from "playwright";
const browser = await chromium.launch({ headless: false, args: ["--window-size=1400,900"] });
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
page.on("pageerror", (e) => console.log("PAGEERROR:", e.message.slice(0,200)));
await page.goto("http://127.0.0.1:4173/", { waitUntil: "load", timeout: 60000 });
await page.waitForSelector("button[data-team-index='0']", { timeout: 120000 });
await page.waitForTimeout(15000);
const res = await page.evaluate(async () => {
  const r = window.__quizRunner;
  const gv = document.querySelector("build-menu")?.game;
  const p = gv.players().find(p => p.name?.() === "Pioneers");
  const before = {
    cities: p.units(0).length, // guess UnitType.City index? we'll dump types instead
    unitTypes: [...new Set(p.units().map(u => u.type?.()))],
    troops: p.troops(),
  };
  // find a tile owned by pioneers: use spawn tile
  const spawn = p.state?.spawnTile;
  // fallback: scan map for owned tile via gameView? use x/y of spawn
  let x=1035,y=223;
  if (spawn !== undefined) { try { x = gv.x(spawn)+2; y = gv.y(spawn)+2; } catch {} }
  const grant = await r.adminAction({ action: "grant_city", clientID: gv.myClientID(), x, y, level: 3 });
  await new Promise(r2=>setTimeout(r2,4000));
  const p2 = gv.players().find(p => p.name?.() === "Pioneers");
  const after = {
    unitTypes: [...new Set(p2.units().map(u => u.type?.()))],
    cityCount: p2.units().filter(u => String(u.type?.()).includes("City") || u.type?.()===7).length,
    troops: p2.troops(),
  };
  return { grant, before, after, x, y };
});
console.log(JSON.stringify(res, null, 1));
await page.screenshot({ path: "smoke8.png", timeout: 15000 }).catch(()=>{});
await browser.close();
