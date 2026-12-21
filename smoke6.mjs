import { chromium } from "playwright";
const browser = await chromium.launch({ headless: false, args: ["--window-size=1400,900"] });
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
page.on("pageerror", (e) => console.log("PAGEERROR:", e.message.slice(0,200)));
page.on("console", m => { const t=m.text(); if(/quiz|admin|city|troops/i.test(t)) console.log("LOG:", t.slice(0,200)); });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "load", timeout: 60000 });
await page.waitForSelector("button[data-team-index='0']", { timeout: 120000 });
await page.waitForTimeout(20000);
const names = await page.evaluate(() => {
  const gv = document.querySelector("build-menu")?.game;
  return gv?.players?.().slice(0,6).map(p => p.name?.());
});
console.log("first players:", JSON.stringify(names));
// Open quiz master panel, click +100k for team 0 (Pioneers)
await page.click("button >> text=Quiz Master");
await page.waitForTimeout(500);
const troopBtns = await page.$$("button:has-text('+100k')");
console.log("troop buttons:", troopBtns.length);
await troopBtns[0].click();
await page.waitForTimeout(3000);
const troops = await page.evaluate(() => {
  const gv = document.querySelector("build-menu")?.game;
  const p = gv?.players?.().find(p => p.name?.() === "Pioneers");
  return { name: p?.name?.(), troops: p?.state?.troops ?? p?.troops?.() };
});
console.log("pioneers after +100k:", JSON.stringify(troops));
await page.screenshot({ path: "smoke6.png", timeout: 15000 }).catch(()=>{});
await browser.close();
