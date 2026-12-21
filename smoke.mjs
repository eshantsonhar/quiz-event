import { chromium } from "playwright";

const url = process.argv[2] || "http://127.0.0.1:4173/";
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push("PAGEERROR: " + e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push("CONSOLE: " + m.text().slice(0, 300));
});

await page.goto(url, { waitUntil: "load", timeout: 60000 });
console.log("loaded, waiting for game...");

// Wait for either the quiz team bar or an error, up to 90s (map is big).
try {
  await page.waitForSelector("button[data-team-index='0']", { timeout: 90000 });
  console.log("TEAM BAR FOUND");
} catch {
  console.log("TEAM BAR NOT FOUND");
}

// Check in-game state via build-menu hook if present.
const state = await page.evaluate(() => {
  const bm = document.querySelector("build-menu");
  const gv = bm?.game;
  if (!gv) return { hasGameView: false };
  return {
    hasGameView: true,
    ticks: gv.ticks?.(),
    inSpawnPhase: gv.inSpawnPhase?.(),
    players: gv.players?.().length,
    myClientID: gv.myClientID?.(),
    myPlayer: gv.myPlayer?.()?.name?.() ?? gv.myPlayer?.()?.username?.(),
  };
});
console.log("STATE:", JSON.stringify(state));

await page.screenshot({ path: "smoke.png" });
console.log("ERRORS:", errors.length ? errors.slice(0, 15) : "none");
await browser.close();
