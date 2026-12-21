// index.html is an EJS template rendered by the game server at request time.
// A static host (Vercel) has no renderer, so we substitute every <%- ... %>
// placeholder with the same values RenderHtml.ts would produce for a
// same-origin static deployment: hashed asset URLs come from
// static/asset-manifest.json, and BOOTSTRAP_CONFIG gets literal values.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const staticDir = path.join(__dirname, "..", "static");
const indexPath = path.join(staticDir, "index.html");

const assetManifest: Record<string, string> = JSON.parse(
  fs.readFileSync(path.join(staticDir, "asset-manifest.json"), "utf-8"),
);
const asset = (p: string) => assetManifest[p] ?? `/${p}`;

const replacements: [RegExp, string][] = [
  // Asset URLs rewritten by buildAssetHashes carry this server-side prefix.
  [/<%- locals\.cdnBaseRaw \|\| "" %>/g, ""],
  [/<%- manifestHref %>/g, asset("manifest.json")],
  [/<%- faviconHref %>/g, asset("images/Favicon.svg")],
  [/<%- gameplayScreenshotUrl %>/g, asset("images/GameplayScreenshot.png")],
  [
    /<%- backgroundImageUrl %>/g,
    asset("images/background.webp"),
  ],
  [
    /<%- mobileLogoImageUrl %>/g,
    asset("images/OF.png"),
  ],
  [
    /<%- desktopLogoImageUrl %>/g,
    asset("images/OpenFront.png"),
  ],
  // BOOTSTRAP_CONFIG block. Single-player quiz mode needs no server, auth,
  // turnstile, or CDN — every field is a literal.
  [/<%- gitCommit %>/g, JSON.stringify("static")],
  [/<%- assetManifest %>/g, JSON.stringify(assetManifest)],
  [/<%- cdnBase %>/g, JSON.stringify("")],
  [/<%- gameEnv %>/g, JSON.stringify("prod")],
  [/<%- turnstileSiteKey %>/g, JSON.stringify("")],
  [/<%- jwtAudience %>/g, JSON.stringify("quiz-event")],
  // Conditional lines for optional fields: drop them entirely.
  [
    /<%- typeof cluster !== "undefined" && cluster \?[^%]*%>/g,
    "",
  ],
  [
    /<%- typeof instanceLetter !== "undefined" && instanceLetter \?[^%]*%>/g,
    "",
  ],
  [
    /<%- typeof stripePublishableKey !== "undefined" && stripePublishableKey \?[^%]*%>/g,
    "",
  ],
  [
    /<%- typeof faroCollectorUrl !== "undefined" && faroCollectorUrl \?[^%]*%>/g,
    "",
  ],
  [
    /<%- typeof instanceId !== "undefined" && instanceId \?[^%]*%>/g,
    "",
  ],
  [
    /<%- typeof serverHost !== "undefined" && serverHost \?[^%]*%>/g,
    "",
  ],
  [
    /<%- typeof siteHost !== "undefined" && siteHost \?[^%]*%>/g,
    "",
  ],
];

let html = fs.readFileSync(indexPath, "utf-8");
for (const [re, value] of replacements) {
  html = html.replace(re, value);
}

const leftover = html.match(/<%=?[\s\S]*?%>/g);
if (leftover) {
  console.error("Unsubstituted EJS placeholders remain:", leftover);
  process.exit(1);
}

fs.writeFileSync(indexPath, html);
console.log("static/index.html: rendered all EJS placeholders for static hosting");
