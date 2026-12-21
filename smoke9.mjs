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
  const grant = await r.adminAction({ action: "grant_city", clientID: gv.myClientID(), x: 1026, y: 624, level: 3 });
  await new Promise(r2=>setTimeout(r2,5000));
  const p2 = gv.players().find(p => p.name?.() === "Pioneers");
  const units = p2.units();
  return {
    grant,
    unitCount: units.length,
    unitTypes: units.map(u => u.type?.()),
    cityLevels: units.map(u => u.level?.()),
    troops: p2.troops(),
  };
});
console.log(JSON.stringify(res, null, 1));
await browser.close();
