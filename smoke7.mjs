import { chromium } from "playwright";
const browser = await chromium.launch({ headless: false, args: ["--window-size=1400,900"] });
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
page.on("pageerror", (e) => console.log("PAGEERROR:", e.message.slice(0,200)));
await page.goto("http://127.0.0.1:4173/", { waitUntil: "load", timeout: 60000 });
await page.waitForSelector("button[data-team-index='0']", { timeout: 120000 });
await page.waitForTimeout(15000);
// grant a city to Pioneers via the debug handle
const res = await page.evaluate(async () => {
  const r = window.__quizRunner;
  const gv = document.querySelector("build-menu")?.game;
  // find a land tile owned by nobody near map center: use spawn tile of pioneers
  const p = gv.players().find(p => p.name?.() === "Pioneers");
  const st = p?.state;
  // pick any valid land ref: use player spawn tile + offset
  const spawn = p?.spawnTile?.() ?? st?.spawnTile;
  let x, y;
  if (spawn !== undefined) { x = gv.x(spawn); y = gv.y(spawn); }
  else { x = 1000; y = 500; }
  const out = await r.adminAction({ action: "grant_city", clientID: gv.myClientID(), x: x+3, y: y+3, level: 5 });
  return { out, x, y };
});
console.log("grant_city:", JSON.stringify(res));
await page.waitForTimeout(3000);
const check = await page.evaluate(() => {
  const gv = document.querySelector("build-menu")?.game;
  const p = gv.players().find(p => p.name?.() === "Pioneers");
  const cities = p.unitsOwned ? p.unitsOwned(3) : null; // UnitType.City enum value unknown; count via state
  return { name: p?.name?.(), troops: p?.state?.troops };
});
console.log("pioneers:", JSON.stringify(check));
// test negative troops
const neg = await page.evaluate(async () => {
  const r = window.__quizRunner;
  return await r.adminAction({ action: "add_troops", clientID: document.querySelector("build-menu").game.myClientID(), amount: -10000 });
});
console.log("add_troops -10k:", JSON.stringify(neg));
await page.screenshot({ path: "smoke7.png", timeout: 15000 }).catch(()=>{});
await browser.close();
