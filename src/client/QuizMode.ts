import {
  Difficulty,
  GameMapSize,
  GameMapType,
  GameMode,
  GameType,
  UnitType,
} from "../core/game/Game";
import type { ClientID, GameStartInfo } from "../core/Schemas";
import { generateID } from "../core/Util";
import type { TileRef } from "../core/game/GameMap";
import type { ClientGameRunner } from "./ClientGameRunner";
import type { GameView } from "./view/GameView";

/**
 * Quiz-event mode: one device, four human teams (Pioneers, Voyagers,
 * Explorers, Challengers) plus NPC nations, played on the World map.
 * A top bar switches which team the device controls; a quiz-master panel
 * assigns cities and hands out troop rewards.
 */

export interface QuizTeam {
  name: string;
  color: string;
  clientID: ClientID;
}

export const QUIZ_TEAMS: { name: string; color: string }[] = [
  { name: "Pioneers", color: "#e5484d" },
  { name: "Voyagers", color: "#3e9b4f" },
  { name: "Explorers", color: "#3b82f6" },
  { name: "Challengers", color: "#f5a524" },
];

// Only TransportShip (the boat) stays buildable. Cities are quiz-master
// grants only — players cannot build them, and NPC nations don't either.
const DISABLED_UNITS = (
  Object.values(UnitType) as UnitType[]
).filter((u) => u !== UnitType.TransportShip);

let teams: QuizTeam[] | null = null;
let activeIndex = 0;
let runner: ClientGameRunner | null = null;
let switchPlayer: ((clientID: ClientID) => void) | null = null;
let pendingCityAssign: number | null = null; // team index awaiting a map click
let cityLevels: number[] = [1, 1, 1, 1];
let uiRoot: HTMLElement | null = null;

function getTeams(): QuizTeam[] {
  if (teams === null) {
    teams = QUIZ_TEAMS.map((t) => ({ ...t, clientID: generateID() }));
  }
  return teams;
}

export function quizActiveClientID(): ClientID | undefined {
  return teams?.[activeIndex]?.clientID;
}

let quizGameStartInfo: GameStartInfo | null = null;

/** True only for the auto-started quiz game (not other singleplayer games). */
export function isQuizGameStartInfo(info: GameStartInfo | undefined): boolean {
  return info !== undefined && info === quizGameStartInfo;
}

/** GameStartInfo for the auto-started quiz game. */
export function buildQuizGameStartInfo(): GameStartInfo {
  const ts = getTeams();
  cityLevels = [1, 1, 1, 1];
  quizGameStartInfo = {
    gameID: generateID(),
    lobbyCreatedAt: Date.now(),
    config: {
      gameMap: GameMapType.World,
      gameMapSize: GameMapSize.Normal,
      gameType: GameType.Singleplayer,
      gameMode: GameMode.FFA,
      difficulty: Difficulty.Hard,
      nations: 40,
      bots: 0,
      randomSpawn: true,
      infiniteGold: false,
      infiniteTroops: false,
      instantBuild: false,
      donateGold: false,
      donateTroops: false,
      disabledUnits: DISABLED_UNITS,
    },
    players: ts.map((t) => ({
      clientID: t.clientID,
      username: t.name,
      clanTag: null,
      cosmetics: { color: { color: t.color } },
    })),
  };
  return quizGameStartInfo;
}

/** Called once the local game runner exists. */
export function attachQuizRunner(
  r: ClientGameRunner,
  onSwitch: (clientID: ClientID) => void,
): void {
  runner = r;
  switchPlayer = onSwitch;
  // Debug/testing handle (also handy for the quiz-master console).
  (window as unknown as { __quizRunner?: ClientGameRunner }).__quizRunner = r;
  initQuizUI();
}

export function detachQuizRunner(): void {
  runner = null;
  switchPlayer = null;
  pendingCityAssign = null;
  uiRoot?.remove();
  uiRoot = null;
}

export function switchTeam(index: number): void {
  const ts = getTeams();
  if (index < 0 || index >= ts.length) return;
  activeIndex = index;
  switchPlayer?.(ts[index].clientID);
  refreshTeamBar();
}

export function activeTeamIndex(): number {
  return activeIndex;
}

/**
 * Map-click hook called from ClientGameRunner.inputEvent. Returns true when
 * the click was consumed by quiz-master city assignment.
 */
export function handleMapClick(gameView: GameView, tile: TileRef): boolean {
  if (pendingCityAssign === null || runner === null) return false;
  const teamIndex = pendingCityAssign;
  pendingCityAssign = null;
  const x = gameView.x(tile);
  const y = gameView.y(tile);
  const level = cityLevels[teamIndex];
  void runner
    .adminAction({
      action: "grant_city",
      clientID: getTeams()[teamIndex].clientID,
      x,
      y,
      level,
    })
    .then((res) => toast(res.message, res.ok));
  refreshMasterPanel();
  return true;
}

export function isAwaitingCityAssign(): boolean {
  return pendingCityAssign !== null;
}

async function admin(
  action: "grant_city" | "add_troops" | "set_troops" | "add_gold",
  teamIndex: number,
  extra: { x?: number; y?: number; level?: number; amount?: number } = {},
): Promise<void> {
  if (runner === null) return;
  const res = await runner.adminAction({
    action,
    clientID: getTeams()[teamIndex].clientID,
    ...extra,
  });
  toast(res.message, res.ok);
}

export function rewardTroops(teamIndex: number, amount: number): void {
  void admin("add_troops", teamIndex, { amount });
}

export function setPendingCityAssign(teamIndex: number | null): void {
  pendingCityAssign = teamIndex;
  refreshMasterPanel();
}

export function setCityLevel(teamIndex: number, level: number): void {
  cityLevels[teamIndex] = Math.max(1, Math.min(100, level));
  refreshMasterPanel();
}

// ── UI ──────────────────────────────────────────────────────────────────

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  style: Partial<CSSStyleDeclaration> = {},
  text = "",
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  Object.assign(e.style, {
    fontFamily: "inherit",
    ...style,
  });
  if (text) e.textContent = text;
  return e;
}

function toast(message: string, ok: boolean): void {
  const t = el("div", {
    position: "fixed",
    bottom: "90px",
    left: "50%",
    transform: "translateX(-50%)",
    background: ok ? "#14532d" : "#7f1d1d",
    color: "#fff",
    padding: "12px 20px",
    borderRadius: "12px",
    fontSize: "18px",
    fontWeight: "600",
    zIndex: "99999",
    pointerEvents: "none",
    transition: "opacity 0.3s",
    maxWidth: "80vw",
    textAlign: "center",
  });
  t.textContent = message;
  document.body.appendChild(t);
  setTimeout(() => {
    t.style.opacity = "0";
    setTimeout(() => t.remove(), 350);
  }, 2200);
}

function initQuizUI(): void {
  if (uiRoot !== null || typeof document === "undefined") return;
  uiRoot = el("div", {
    position: "fixed",
    top: "0",
    left: "0",
    right: "0",
    display: "flex",
    gap: "8px",
    padding: "8px",
    zIndex: "90000",
    pointerEvents: "none",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap",
  });
  for (let i = 0; i < QUIZ_TEAMS.length; i++) {
    const btn = el(
      "button",
      {
        pointerEvents: "auto",
        border: "3px solid transparent",
        borderRadius: "14px",
        padding: "12px 22px",
        fontSize: "20px",
        fontWeight: "800",
        color: "#fff",
        cursor: "pointer",
        textShadow: "0 1px 3px rgba(0,0,0,0.6)",
        minWidth: "140px",
      },
      QUIZ_TEAMS[i].name,
    );
    btn.style.background = QUIZ_TEAMS[i].color;
    btn.onclick = () => switchTeam(i);
    btn.dataset.teamIndex = String(i);
    uiRoot.appendChild(btn);
  }
  const masterBtn = el(
    "button",
    {
      pointerEvents: "auto",
      border: "3px solid #a855f7",
      borderRadius: "14px",
      padding: "12px 22px",
      fontSize: "20px",
      fontWeight: "800",
      color: "#fff",
      cursor: "pointer",
      background: "#6b21a8",
      minWidth: "140px",
    },
    "Quiz Master",
  );
  masterBtn.onclick = () => toggleMasterPanel();
  uiRoot.appendChild(masterBtn);
  document.body.appendChild(uiRoot);
  buildMasterPanel();
  refreshTeamBar();
  // Live troops/cap/city-count stats per team for the quiz master.
  setInterval(refreshMasterStats, 1000);
}

function fmtTroops(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`;
  return String(Math.round(n));
}

function refreshMasterStats(): void {
  if (masterPanel === null || runner === null) return;
  masterPanel
    .querySelectorAll<HTMLElement>("[data-team-stats]")
    .forEach((statsEl) => {
      const i = parseInt(statsEl.dataset.teamStats ?? "-1", 10);
      const s = runner?.playerStats(getTeams()[i].clientID);
      statsEl.textContent = s
        ? `${fmtTroops(s.troops)}/${fmtTroops(s.maxTroops)} · ${s.cities} cities`
        : "—";
    });
}

function refreshTeamBar(): void {
  if (uiRoot === null) return;
  const buttons = uiRoot.querySelectorAll<HTMLButtonElement>(
    "button[data-team-index]",
  );
  buttons.forEach((b, i) => {
    const active = i === activeIndex;
    b.style.borderColor = active ? "#fff" : "transparent";
    b.style.transform = active ? "scale(1.08)" : "scale(1)";
    b.style.boxShadow = active ? "0 0 0 3px rgba(255,255,255,0.5)" : "none";
  });
}

let masterPanel: HTMLElement | null = null;

function toggleMasterPanel(): void {
  if (masterPanel === null) return;
  const hidden = masterPanel.style.display === "none";
  masterPanel.style.display = hidden ? "flex" : "none";
}

function bigButton(
  label: string,
  bg: string,
  onClick: () => void,
): HTMLButtonElement {
  const b = el(
    "button",
    {
      border: "none",
      borderRadius: "12px",
      padding: "14px 10px",
      fontSize: "17px",
      fontWeight: "800",
      color: "#fff",
      cursor: "pointer",
      background: bg,
      flex: "1 1 30%",
      minWidth: "110px",
    },
    label,
  );
  b.onclick = onClick;
  return b;
}

function buildMasterPanel(): void {
  masterPanel = el("div", {
    position: "fixed",
    top: "70px",
    right: "12px",
    width: "min(420px, 92vw)",
    maxHeight: "80vh",
    overflowY: "auto",
    background: "rgba(10,10,20,0.92)",
    border: "2px solid #a855f7",
    borderRadius: "16px",
    padding: "14px",
    zIndex: "90001",
    display: "none",
    flexDirection: "column",
    gap: "12px",
    color: "#fff",
  });
  const title = el(
    "div",
    { fontSize: "20px", fontWeight: "900", textAlign: "center" },
    "Quiz Master",
  );
  masterPanel.appendChild(title);
  const hint = el(
    "div",
    { fontSize: "13px", opacity: "0.8", textAlign: "center" },
    "Assign a city: pick a team, set its level, then tap a land tile on the map to build it there. Troops buttons add or remove instantly.",
  );
  masterPanel.appendChild(hint);

  for (let i = 0; i < QUIZ_TEAMS.length; i++) {
    const team = QUIZ_TEAMS[i];
    const row = el("div", {
      display: "flex",
      flexDirection: "column",
      gap: "8px",
      background: "rgba(255,255,255,0.06)",
      borderRadius: "12px",
      padding: "10px",
      borderLeft: `6px solid ${team.color}`,
    });
    const name = el(
      "div",
      { fontSize: "18px", fontWeight: "900", display: "flex", justifyContent: "space-between", alignItems: "center" },
      team.name,
    );
    const stats = el(
      "span",
      { fontSize: "13px", fontWeight: "700", opacity: "0.85", fontVariantNumeric: "tabular-nums" },
      "—",
    );
    stats.dataset.teamStats = String(i);
    name.appendChild(stats);
    row.appendChild(name);

    const levelRow = el("div", { display: "flex", alignItems: "center", gap: "8px" });
    const lvlLabel = el("span", { fontSize: "15px", fontWeight: "700", minWidth: "60px" }, "Level");
    levelRow.appendChild(lvlLabel);
    const lvl = el("input", {
      width: "90px",
      fontSize: "18px",
      fontWeight: "800",
      textAlign: "center",
      borderRadius: "8px",
      border: "none",
      padding: "6px",
    }) as HTMLInputElement;
    lvl.type = "range";
    lvl.min = "1";
    lvl.max = "100";
    lvl.value = String(cityLevels[i]);
    const lvlVal = el("span", { fontSize: "18px", fontWeight: "900", minWidth: "24px" }, String(cityLevels[i]));
    lvl.oninput = () => {
      setCityLevel(i, parseInt(lvl.value, 10));
      lvlVal.textContent = lvl.value;
    };
    levelRow.append(lvl, lvlVal);
    row.appendChild(levelRow);

    const btnRow = el("div", { display: "flex", gap: "8px", flexWrap: "wrap" });
    const assign = bigButton("Add City", "#7c3aed", () => {
      setPendingCityAssign(i);
      toast(`Tap a land tile on the map to build a city for ${team.name}`, true);
    });
    assign.dataset.assignTeam = String(i);
    btnRow.appendChild(assign);
    btnRow.appendChild(bigButton("-50k", "#7f1d1d", () => rewardTroops(i, -50_000)));
    btnRow.appendChild(bigButton("-10k", "#991b1b", () => rewardTroops(i, -10_000)));
    btnRow.appendChild(bigButton("+10k", "#166534", () => rewardTroops(i, 10_000)));
    btnRow.appendChild(bigButton("+50k", "#15803d", () => rewardTroops(i, 50_000)));
    btnRow.appendChild(bigButton("+100k", "#16a34a", () => rewardTroops(i, 100_000)));
    btnRow.appendChild(bigButton("+250k", "#65a30d", () => rewardTroops(i, 250_000)));
    row.appendChild(btnRow);
    masterPanel.appendChild(row);
  }
  document.body.appendChild(masterPanel);
}

function refreshMasterPanel(): void {
  if (masterPanel === null) return;
  masterPanel.querySelectorAll<HTMLButtonElement>("[data-assign-team]").forEach((b) => {
    const i = parseInt(b.dataset.assignTeam ?? "-1", 10);
    const pending = pendingCityAssign === i;
    b.textContent = pending ? "Tap a tile…" : "Add City";
    b.style.outline = pending ? "3px solid #fff" : "none";
  });
}

/** Auto-start the quiz game on page load. */
export function autoStartQuizGame(): void {
  if (typeof document === "undefined") return;
  const gameStartInfo = buildQuizGameStartInfo();
  // Let the Client finish registering its join-lobby listener first.
  setTimeout(() => {
    document.dispatchEvent(
      new CustomEvent("join-lobby", {
        detail: {
          gameID: gameStartInfo.gameID,
          gameStartInfo,
          source: "singleplayer",
        },
      }),
    );
  }, 500);
}
