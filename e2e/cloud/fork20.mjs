#!/usr/bin/env node
/**
 * The run the agent plugin's next tag rests on (e2e/cloud/fork20-android.sh runs it, on the stack e2e/cloud/vta/ brings
 * up). It is room-agent.mjs (an agent answering in a room, both phones seeing it) with the pairing done the newer way
 * (D63, behind its Developer switch), the delegation credential's check read from the plugin's log, and one chat turn.
 * The plugin is built in the job at one exact commit (PLUGIN_REF); its sha and the binary's sha256 are in build.txt.
 *
 *   setup-onboarded, setup-linked, setup-joined   both phones
 *   d63-switch-off      THE CONTROL, first: the switch read off, a 0.2 code pasted on A, and the phone's refusal: FAIL,
 *                       as it should (any other end is a PASS row marked BROKEN CONTROL, so the verdict fails)
 *   d63-switch-on       the switch turned on, read back from the switch itself
 *   d63-paste           a second code: its number pasted as the terminal shows it ("004 217") into the number field
 *                       (the clipboard, then the keyboard's paste); the step takes it and goes on to Approve, where
 *                       the attempt stops
 *   d63-cells-fit       the six number cells, from the page source, each whole and within the screen's width
 *   d63-number-path     how the number went in: typed into ConnectNumberField (typeExact), not a fallback
 *   paired              the D63 pairing in the plugin's own home: Connected on A, "Approved" at the terminal
 *   daemon-started      the daemon runs, with the phone's introduction kept
 *   vdc-check           the plugin's check of the phone's delegation credential (vdc::check_grant), from its log:
 *                       "acceptance is queued" (PASS) or "did not accept it" with the outcome (FAIL)
 *   chat-turn           one chat from A reaches the stub turn, and its answer shows in A's chat
 *   settings-handle … control-live-after          as room-agent.mjs
 *
 * Environment: room-agent.mjs's, and D63_MEDIATOR (the host `--pair-mediator` names, default mediator.ci.keyring.test).
 */
import "../lib/cli-guard.js";
import { execFile, execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { byTestId, createSession, ensureAppium, existsTestId, scrollToTestId, sleep, stopAppium, tapTestId, waitForTestId } from "../lib/driver.js";
import { completeOnboarding, handleBiometricConfirmIfPresent, CONFIRM_APPEARS_WITHIN_MS, openDeveloperScreen, openMyVta, returnToContacts } from "../lib/flows.js";
import { androidCaps, ANDROID_AVD, ANDROID_AVD2, APP_ID } from "../lib/config.js";
import { ADD_DOORS, agents, answerOwnerCheck } from "../lib/pages/agents.js";
import { join as joinPage } from "../lib/pages/join.js";
import { typeExact } from "../lib/typeExact.js";
import { createRows } from "../lib/rows.js";
import { readPhoneAdmin } from "../lab-agent-connect/lib/chat.mjs";
import { nextAfterLink, readPairOutput } from "../lab-agent-connect/lib/pairOutput.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, "..", "..");
const STACK = join(here, "vta", "stack.mjs");
const need = (k) => process.env[k] || (() => { throw new Error(`${k} is not set`); })();
const VTA = { A: need("VTA_A_DID"), B: need("VTA_B_DID") };
const VTC_DID = need("VTC_DID");
const STACK_STATE = need("STACK_STATE");
const UDID = { A: need("UDID_A"), B: need("UDID_B") };
const BOX = need("PLUGIN_CONTAINER");
const PLUG = need("PLUG");
const PIN = process.env.OWNER_PIN || "1111";
const CONTROL_WAIT_MS = Number(process.env.CONTROL_WAIT_S || 150) * 1000;
const RUN = process.env.E2E_RUN_DIR || join(here, "..", ".room-agent");
mkdirSync(RUN, { recursive: true });
const PEOPLE = { A: { first: "Alice", last: "Anderson" }, B: { first: "Bob", last: "Baker" } };
const HOME = join(PLUG, "home");
const rows = createRows({ label: "fork20" });
const D63_MEDIATOR = process.env.D63_MEDIATOR || "mediator.ci.keyring.test";
/** SHORT=1: only the D63 pairing, one chat turn and one room mention (no switch-off control, paste or room control). */
const SHORT = process.env.SHORT === "1";
/** VDC_ONLY=1: end after the delegation credential's check (the pairing and the daemon before it). */
const VDC_ONLY = process.env.VDC_ONLY === "1";
const t0 = Date.now();
const log = (m) => console.log(`[fork20] +${Math.round((Date.now() - t0) / 1000)}s ${m}`);

const stack = (...args) => execFileSync("node", [STACK, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], timeout: 600_000 });
const adb = (who, ...args) => execFileSync("adb", ["-s", UDID[who], ...args], { encoding: "utf8", timeout: 60_000 });
const inBox = (...args) => execFileSync("docker", ["exec", BOX, ...args], { encoding: "utf8", timeout: 120_000 });
const readText = (p) => (existsSync(p) ? readFileSync(p, "utf8") : "");
const readJson = (p) => {
  try {
    return JSON.parse(readFileSync(p, "utf8"));
  } catch {
    return undefined;
  }
};
const jsonLines = (p) => readText(p).split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return { raw: l }; } });
const tail = (s, n = 300) => s.trim().split("\n").slice(-3).join(" | ").slice(-n);

const D = {};
const shot = {};
const shotOf = (d, who) => async (label) => {
  const base = join(RUN, `${who}-${String(Math.round((Date.now() - t0) / 1000)).padStart(5, "0")}-${label}`);
  try {
    writeFileSync(`${base}.png`, Buffer.from(await d.takeScreenshot(), "base64"));
    writeFileSync(`${base}.xml`, await d.getPageSource());
  } catch (e) {
    log(`${who}: no screenshot for ${label}: ${e.message}`);
  }
};
const owner = (who) => (tag) => answerOwnerCheck(D[who], tag, { pin: PIN, adb: (...a) => adb(who, ...a) });
const decode = (s) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#10;/g, " ");
async function texts(d) {
  const src = await d.getPageSource();
  return [...src.matchAll(/ (?:text|content-desc)="([^"]+)"/g)].map((m) => decode(m[1]));
}
async function both(fn) {
  const [a, b] = await Promise.allSettled([fn("A"), fn("B")]);
  const fails = [a, b].map((r, i) => (r.status === "rejected" ? `${i ? "B" : "A"}: ${r.reason?.message ?? r.reason}` : null)).filter(Boolean);
  return { ok: !fails.length, values: [a.value, b.value], fails };
}

// ---- the app's JavaScript (as vta-names.mjs) ----

async function jsLoaded(who) {
  const d = D[who];
  for (let attempt = 0; attempt <= 3; attempt++) {
    for (const until = Date.now() + 60_000; Date.now() < until; await sleep(2000)) {
      const page = await d.getPageSource().catch(() => "");
      if (/Unable to load script/.test(page)) break;
      if (/resource-id="com\.ariesbifold:id\//.test(page)) return attempt ? `loaded after ${attempt} restart(s) on localhost:8081` : "loaded";
    }
    if (attempt === 3) break;
    adb(who, "reverse", "tcp:8081", "tcp:8081");
    const prefs = `<?xml version='1.0' encoding='utf-8' standalone='yes' ?>\n<map>\n    <string name="debug_http_host">localhost:8081</string>\n</map>\n`;
    await d.terminateApp(APP_ID).catch(() => undefined);
    const local = join(RUN, `prefs-${who}.xml`);
    writeFileSync(local, prefs);
    adb(who, "push", local, "/data/local/tmp/e2e-dev-host-prefs.xml");
    adb(who, "shell", "run-as", APP_ID, "mkdir", "-p", "shared_prefs");
    adb(who, "shell", "run-as", APP_ID, "cp", "/data/local/tmp/e2e-dev-host-prefs.xml", `shared_prefs/${APP_ID}_preferences.xml`);
    await d.activateApp(APP_ID);
  }
  await shot[who]("js-not-loaded");
  throw new Error("the app's JS did not load from Metro");
}

// ---- the daemon (as agent-chat.mjs) ----

let daemonRuns = 0;
function startDaemon() {
  daemonRuns++;
  execFileSync("docker", ["exec", "-d", "-w", "/plug/home", BOX, "sh", "-c", `echo $$ > /plug/daemon.pid; exec vta-agent-memory daemon -- /plug/agent/turn.sh >> /plug/daemon-${daemonRuns}.log 2>&1`], { timeout: 60_000 });
  return daemonRuns;
}
const daemonPid = () => inBox("sh", "-c", "cat /plug/daemon.pid 2>/dev/null").trim();
const daemonAlive = () => {
  const pid = daemonPid();
  return Boolean(pid) && inBox("sh", "-c", `[ -d /proc/${pid} ] && echo up || echo down`).trim() === "up";
};
async function stopDaemon() {
  const pid = daemonPid();
  if (!pid) return "no pid";
  inBox("sh", "-c", `kill -TERM ${pid} 2>/dev/null; true`);
  for (const until = Date.now() + 60_000; Date.now() < until; await sleep(1000)) if (!daemonAlive()) return `pid ${pid} gone`;
  inBox("sh", "-c", `kill -KILL ${pid} 2>/dev/null; true`);
  return `pid ${pid} killed`;
}
const daemonLog = () => readText(join(PLUG, `daemon-${daemonRuns}.log`));
/** The plugin's `status` (its files only; nothing contacted), parsed. */
const status = () => {
  try {
    return JSON.parse(inBox("vta-agent-memory", "status"));
  } catch (e) {
    return { error: e.message.slice(0, 200) };
  }
};
const offeredRooms = () => {
  const j = readJson(join(HOME, "connect-rooms.json"));
  const list = Array.isArray(j) ? j : (j?.rooms ?? []);
  return (Array.isArray(list) ? list : Object.values(list)).map((r) => r.roomId ?? r.room_id).filter(Boolean);
};
const readPlace = (roomId) => readJson(join(HOME, "connect-room-reads.json"))?.rooms?.[roomId];
const roomTurns = () => jsonLines(join(PLUG, "room-turns.jsonl"));
const turnSaw = (token) => roomTurns().filter((s) => s.step === "room_inbox" && JSON.stringify(s.views ?? []).includes(token));
const replied = (token) => roomTurns().filter((s) => s.step === "room_reply" && s.token === token);
const inboxHas = (token) => readText(join(HOME, "connect-room-inbox.jsonl")).includes(token);
const claudeCalls = () => readText(join(PLUG, "claude-calls.log")).split("\n").filter(Boolean).length;
async function until(ms, probe, every = 3000) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(every)) {
    const got = await probe();
    if (got) return got;
  }
  return undefined;
}

// ---- the phones: rooms (as polls-rooms.mjs) ----

const roomHandle = (id) => id.replace(/[^A-Za-z0-9]/g, "").slice(-10);
const roomNames = {};

async function toMyVta(who) {
  const d = D[who];
  await returnToContacts(d).catch(() => undefined);
  await tapTestId(d, "Settings", 30000);
  await scrollToTestId(d, "MyVtaRow", 8, { direction: "up" }).catch(() => undefined);
  await openMyVta(d, 30000);
}

async function openRooms(who) {
  const d = D[who];
  let last;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      await toMyVta(who);
      const card = await scrollToTestId(d, "RoomsCard", 8, { from: 0.7 }).catch(() => undefined);
      if (!card) throw new Error("no Rooms card on Your agent");
      await tapTestId(d, "RoomsCard", 15000);
      await waitForTestId(d, "RoomsHome", 30000);
      return;
    } catch (e) {
      last = e;
      log(`${who}: rooms list, try ${attempt}: ${e.message}`);
      await shot[who](`rooms-try-${attempt}`);
    }
  }
  throw last;
}

async function openRoom(who, roomId) {
  const d = D[who];
  await openRooms(who);
  const row = `RoomRow_${roomHandle(roomId)}`;
  const el = await scrollToTestId(d, row, 6, { from: 0.6 }).catch(() => undefined);
  if (!el) throw new Error(`no ${row} in the rooms list`);
  await el.click();
  await waitForTestId(d, "RoomScreen", 30000);
}

async function acceptOffer(who, roomId) {
  const d = D[who];
  // A new offer's notice can open its Room offer screen by itself: when one is open and names this room, it is the one.
  const label = (await existsTestId(d, "RoomOfferAccept", 3000)) ? (await texts(d)).join(" ") : "";
  const already = label && roomNames[roomId] && label.includes(roomNames[roomId]);
  if (!already) {
    await openRooms(who);
    const row = `RoomOfferRow_${roomHandle(roomId)}`;
    let el;
    for (const end = Date.now() + 240_000; Date.now() < end && !el; ) {
      el = await scrollToTestId(d, row, 2, { from: 0.6 }).catch(() => undefined);
      if (!el) await sleep(8000);
    }
    if (!el) {
      await shot[who](`no-offer-${roomHandle(roomId)}`);
      throw new Error(`no ${row} within 240 s`);
    }
    await el.click();
  }
  await waitForTestId(d, "RoomOfferAccept", 60000);
  for (let tap = 1; tap <= 3; tap++) {
    await tapTestId(d, "RoomOfferAccept", 15000);
    await handleBiometricConfirmIfPresent(d, { appearWithin: CONFIRM_APPEARS_WITHIN_MS }).catch(() => undefined);
    await owner(who)("accept room offer");
    if (await existsTestId(d, "RoomScreen", 45000)) return tap > 1 ? `in the room after ${tap} taps` : "in the room";
    if (!(await existsTestId(d, "RoomOfferAccept", 2000))) break;
  }
  if (await existsTestId(d, "RoomScreen", 45000)) return "in the room";
  await shot[who](`accept-stuck-${roomHandle(roomId)}`);
  throw new Error("the room did not open after Join room");
}

async function post(who, text) {
  const d = D[who];
  await waitForTestId(d, "RoomComposerInput", 30000);
  await typeExact(await byTestId(d, "RoomComposerInput"), text, { platform: "android" });
  await sleep(1500);
  await shot[who]("composed");
  await tapTestId(d, "RoomComposerSend", 15000);
  await handleBiometricConfirmIfPresent(d, { appearWithin: CONFIRM_APPEARS_WITHIN_MS }).catch(() => undefined);
  await owner(who)("post");
  for (const end = Date.now() + 120_000; Date.now() < end; await sleep(2000)) {
    const page = await d.getPageSource();
    if (/RoomPostNotSent|RoomPostsFailed/.test(page)) throw new Error("the post was not sent");
    if (decode(page).includes(text) && !/RoomPostSending/.test(page)) return "sent";
  }
  throw new Error("the post did not show as sent within 120 s");
}

/** Whether `words` shows in the room on `who`, the room re-opened every 25 s, for up to `ms`; the texts around it. */
async function seesInRoom(who, roomId, words, ms) {
  const d = D[who];
  for (const end = Date.now() + ms; Date.now() < end; ) {
    if (!(await existsTestId(d, "RoomScreen", 1000))) await openRoom(who, roomId).catch((e) => log(`${who}: open: ${e.message}`));
    const all = await texts(d).catch(() => []);
    const i = all.findIndex((t) => t.includes(words));
    if (i >= 0) {
      await shot[who](`sees-${words.replace(/[^a-z0-9]+/gi, "-").slice(-24)}`);
      return { seen: true, around: all.slice(Math.max(0, i - 4), i + 3) };
    }
    await sleep(25000);
    await d.back().catch(() => undefined);
    await openRoom(who, roomId).catch((e) => log(`${who}: reopen: ${e.message}`));
  }
  await shot[who](`not-seen-${words.replace(/[^a-z0-9]+/gi, "-").slice(-24)}`);
  return { seen: false, around: [] };
}

/** A, in the room: room info, "Add an agent", Add to room. Value: what the phone showed, in words. */
async function addAgent(roomId) {
  const d = D.A;
  if (!(await existsTestId(d, "RoomScreen", 2000))) await openRoom("A", roomId);
  await tapTestId(d, "RoomDetailsOpen", 30000);
  await waitForTestId(d, "RoomInfo", 30000);
  let add;
  for (const end = Date.now() + 90_000; Date.now() < end && !add; ) {
    add = await scrollToTestId(d, "AgentRoomAdd", 6, { from: 0.7 }).catch(() => undefined);
    if (!add) {
      if (await existsTestId(d, "AgentRoomLoadFailed", 500)) await tapTestId(d, "AgentRoomLoadFailed", 5000).catch(() => undefined);
      await sleep(5000);
    }
  }
  await shot.A("room-info");
  if (!add) throw new Error(`no "Add an agent" in room info within 90 s: ${(await texts(d)).slice(0, 20).join(" | ")}`);
  const disabled = (await add.getAttribute("enabled").catch(() => "true")) === "false";
  const why = (await existsTestId(d, "AgentRoomSetting", 500)) ? await (await byTestId(d, "AgentRoomSetting")).getText().catch(() => "") : "";
  if (disabled) throw new Error(`"Add an agent" is off: ${why || "no reason shown"}`);
  await add.click();
  if (await existsTestId(d, "AgentPickerSheet", 5000)) {
    await shot.A("picker");
    await tapTestId(d, "AgentPickerRow", 15000);
  }
  await waitForTestId(d, "AgentRoomSheet", 30000);
  await shot.A("add-sheet");
  await tapTestId(d, "AgentRoomSheetAdd", 15000);
  await handleBiometricConfirmIfPresent(d, { appearWithin: CONFIRM_APPEARS_WITHIN_MS }).catch(() => undefined);
  await owner("A")("add the agent to the room");
  for (const end = Date.now() + 180_000; Date.now() < end; await sleep(1500)) {
    if (await existsTestId(d, "WhatItRemembers", 500)) {
      await shot.A("added");
      const access = (await existsTestId(d, "WhatItRemembersRoomAccess", 500)) ? await (await byTestId(d, "WhatItRemembersRoomAccess")).getText().catch(() => "") : "";
      await tapTestId(d, "WhatItRemembersDone", 15000).catch(() => undefined);
      return `added ("What it remembers" shown${access ? `: ${access.slice(0, 160)}` : ""})${why ? `; room info said: ${why}` : ""}`;
    }
    if (await existsTestId(d, "AgentRoomSheetOutcome", 500)) {
      await shot.A("add-outcome");
      const line = await (await byTestId(d, "AgentRoomSheetOutcome")).getText().catch(() => "");
      await tapTestId(d, "AgentRoomSheetDone", 15000).catch(() => undefined);
      throw new Error(`the add sheet ended with: ${line}`);
    }
  }
  await shot.A("add-stuck");
  throw new Error("neither 'What it remembers' nor an outcome within 180 s of Add to room");
}

// ---- pairing (as agent-chat.mjs, on phone A) ----

let terminal = "";
let pairProc;
function startPair(granterDid) {
  const p = spawn("docker", ["exec", "-i", "-w", "/plug/home", BOX, "vta-agent-memory", "pair", "--vta-did", VTA.A, "--granter-did", granterDid], { stdio: ["pipe", "pipe", "pipe"] });
  let answered = false;
  const take = (chunk) => {
    terminal += chunk.toString();
    if (!answered && /Type your VTA's DID again to confirm/.test(terminal)) {
      answered = true;
      p.stdin.write(`${VTA.A}\n`);
    }
  };
  p.stdout.on("data", take);
  p.stderr.on("data", take);
  p.exited = new Promise((r) => p.on("close", (code) => r(code)));
  return p;
}
async function untilTerminal(want, ms, what) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(500)) {
    const out = readPairOutput(terminal);
    if (out.refusal) throw new Error(`the plugin refused: ${out.refusal.why} (${out.refusal.line})`);
    if (want(out)) return out;
    if (pairProc.exitCode !== null) throw new Error(`the plugin exited ${pairProc.exitCode} before ${what}`);
  }
  throw new Error(`the terminal showed no ${what} in ${Math.round(ms / 1000)} s`);
}
async function fillName(name) {
  const d = D.A;
  await typeExact(await byTestId(d, "ConnectAgentName"), name, { platform: "android" });
  await tapTestId(d, "ConnectAgentContinue", 30000);
}
async function afterLinkScreen(name) {
  const d = D.A;
  let named = false;
  for (const end = Date.now() + 120000; Date.now() < end; await sleep(1000)) {
    if (!named && (await existsTestId(d, "ConnectAgentName", 500))) {
      await fillName(name);
      named = true;
      continue;
    }
    if (await existsTestId(d, "ConnectNumber", 500)) return "number";
    if (await existsTestId(d, "ConnectApprove", 500)) return "approve";
    if (await existsTestId(d, "ConnectFailure", 500)) return "failure";
  }
  return "other";
}
/** "Connect an agent" opens the scanner first on the HCP lane, else the name form first: whichever shows. */
async function toScanner(name) {
  const d = D.A;
  await returnToContacts(d).catch(() => undefined);
  await tapTestId(d, "MyAgent", 30000);
  await waitForTestId(d, "AgentList", 60000);
  await tapTestId(d, "AgentListConnect", 30000);
  for (const end = Date.now() + 120000; Date.now() < end; await sleep(1000)) {
    if (await existsTestId(d, "ConnectScan", 500)) return;
    if (await existsTestId(d, "ConnectAgentName", 500)) {
      await fillName(name);
      await waitForTestId(d, "ConnectScan", 60000);
      return;
    }
    if (await existsTestId(d, "ConnectFailure", 500)) throw new Error(`"Connect an agent" ended at once: ${(await texts(d)).slice(0, 6).join(" | ")}`);
  }
  throw new Error('"Connect an agent" showed neither the scanner nor the name form');
}
async function pair() {
  const d = D.A;
  const admin = await readPhoneAdmin({ repo, baseUrl: "http://127.0.0.1:8101", vtaDid: VTA.A, adminSeedFile: join(STACK_STATE, "admin.seed") });
  if (!admin.did) throw new Error(`no granter: ${admin.error}`);
  await toScanner("CI agent");
  pairProc = startPair(admin.did);
  const printed = await untilTerminal((o) => o.link, 90000, "link");
  await tapTestId(d, "ConnectScanPaste", 30000);
  await typeExact(await byTestId(d, "ConnectScanLink"), printed.link, { platform: "android" });
  await tapTestId(d, "ConnectScanLinkContinue", 30000);
  const after = await afterLinkScreen("CI agent");
  await shot.A(`pair-after-link-${after}`);
  const next = nextAfterLink(after, readPairOutput(terminal));
  if (next.action === "stop") throw new Error(next.why);
  const how = next.action === "typeNumber" ? "a number typed from the terminal" : next.note;
  if (next.action === "typeNumber") {
    await typeExact(await byTestId(d, "ConnectNumberField"), next.number, { platform: "android" });
    await tapTestId(d, "ConnectNumberContinue", 30000);
    await waitForTestId(d, "ConnectApprove", 90000);
  }
  await tapTestId(d, "ConnectApproveButton", 30000);
  await handleBiometricConfirmIfPresent(d, { appearWithin: CONFIRM_APPEARS_WITHIN_MS }).catch(() => undefined);
  await owner("A")("approve the agent");
  for (const end = Date.now() + 240000; Date.now() < end; await sleep(1000)) {
    if (await existsTestId(d, "ConnectConnected", 500)) break;
    if (await existsTestId(d, "ConnectFailure", 500)) throw new Error("the phone ended the pairing after Approve");
  }
  await shot.A("pair-connected");
  if (!(await existsTestId(d, "ConnectConnected", 2000))) throw new Error("the phone did not reach Connected in 4 minutes");
  const done = await untilTerminal((o) => o.approved, 300000, '"Approved"');
  const exit = await pairProc.exited;
  if (exit !== 0) throw new Error(`the plugin exited ${exit} after Approved`);
  return { how, agentDid: done.agentDid };
}

// ---- D63 (as agent-chat.mjs) ----

async function d63Switch() {
  const src = await D.A.getPageSource();
  const at = src.indexOf("ToggleEnableD63Pairing");
  if (at < 0) return "";
  return (src.slice(at).match(/class="android\.widget\.Switch"[^>]*?checked="(true|false)"/) || [])[1] ?? "";
}

/** The switch set to `on`, read back from the switch itself (from the Settings tab's first screen). */
async function setD63(on) {
  const d = D.A;
  await returnToContacts(d).catch(() => undefined);
  await tapTestId(d, "Settings", 15000);
  if (await existsTestId(d, "JoinDone", 2000)) await tapTestId(d, "JoinDone", 10000).catch(() => undefined);
  await tapTestId(d, "Settings", 15000).catch(() => undefined);
  await sleep(1000);
  await openDeveloperScreen(d);
  const row = await scrollToTestId(d, "ToggleEnableD63Pairing", 10);
  const before = await d63Switch();
  if (before !== String(on)) {
    await row.click();
    await sleep(1500);
  }
  const after = await d63Switch();
  await shot.A(`d63-switch-${on ? "on" : "off"}`);
  await returnToContacts(d).catch(() => undefined);
  return { ok: after === String(on), detail: `switch ${before || "unread"} -> ${after || "unread"}` };
}

function numberCells(src) {
  const width = Number((src.match(/<hierarchy[^>]*\swidth="(\d+)"/) || [])[1] ?? 0);
  const cells = [...src.matchAll(/resource-id="com\.ariesbifold:id\/ConnectNumberCell"[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/g)].map((m) => m.slice(1).map(Number));
  const widths = cells.map(([l, , r]) => r - l);
  const ok = cells.length === 6 && width > 0 && cells.every(([l, , r]) => l >= 0 && r <= width) && Math.max(...widths) - Math.min(...widths) <= 3;
  const box = (src.match(/resource-id="com\.ariesbifold:id\/ConnectNumberCells"[^>]*?bounds="(\[[^"]+)"/) || [])[1] ?? "not listed";
  return { ok, detail: `screen width ${width}; ConnectNumberCells ${box}; ${cells.length} cell(s): ${cells.map(([l, t, r, b]) => `[${l},${t}][${r},${b}]`).join(" ")}; widths ${widths.join("/")}` };
}

const stopPairIn = (home) => {
  try {
    inBox("sh", "-c", `for p in /proc/[0-9]*; do n=\${p#/proc/}; [ "$n" = "$$" ] && continue; tr '\\0' ' ' < $p/cmdline 2>/dev/null | grep -q -- ' pair .*${home}/notice.txt' && kill $n 2>/dev/null; done; true`);
  } catch (e) {
    log(`stopping the pair in ${home}: ${String(e.message).split("\n")[0]}`);
  }
};

/**
 * The number into the step: `how` "type" types it into ConnectNumberField (typeExact) when the field is listed, else
 * with adb's input text (said in the value); "paste" puts it on the clipboard as the terminal shows it ("004 217") and
 * pastes it into the focused field with the keyboard's paste key. Value: the path taken, in words.
 */
async function enterNumber(digits, how = "type") {
  const d = D.A;
  const listed = await existsTestId(d, "ConnectNumberField", 3000);
  if (how === "paste") {
    const spaced = `${digits.slice(0, 3)} ${digits.slice(3)}`;
    await d.setClipboard(Buffer.from(spaced).toString("base64"), "plaintext");
    if (listed) await (await byTestId(d, "ConnectNumberField")).click().catch(() => undefined);
    adb("A", "shell", "input", "keyevent", "KEYCODE_PASTE");
    await sleep(1500);
    return `pasted "${spaced.replace(/\d/g, "#")}" (clipboard, then KEYCODE_PASTE) into ${listed ? "ConnectNumberField" : "the focused field (ConnectNumberField not listed)"}`;
  }
  if (listed) {
    await typeExact(await byTestId(d, "ConnectNumberField"), digits, { platform: "android" });
    return "typed into ConnectNumberField (typeExact)";
  }
  adb("A", "shell", "input", "text", digits);
  await sleep(1000);
  return "FALLBACK: ConnectNumberField not listed; typed with adb input text";
}

/**
 * One D63 attempt on A: `pair --d63` in `home`, its code pasted into "Connect an agent", the number entered as
 * `how` says. `stopAt` "approve" ends at the Approve step (the attempt then backs out); "connected" approves.
 */
async function d63Attempt(granterDid, { home, name, how = "type", stopAt = "connected" }) {
  const d = D.A;
  const notice = `${home}/notice.txt`;
  inBox("mkdir", "-p", home);
  let text = "";
  const args = ["pair", "--d63", "--pair-mediator", D63_MEDIATOR, "--vta-did", VTA.A, "--granter-did", granterDid, "--name", name, "--notice-file", notice];
  const env = home === HOME_IN_BOX ? [] : ["-e", `HOME=${home}`, "-e", `XDG_CONFIG_HOME=${home}/.config`, "-e", `VTA_AGENT_MEMORY_CONFIG=${home}/config.json`];
  const p = spawn("docker", ["exec", "-i", "-w", home, ...env, BOX, "vta-agent-memory", ...args], { stdio: ["pipe", "pipe", "pipe"] });
  p.stdout.on("data", (c) => (text += c.toString()));
  p.stderr.on("data", (c) => (text += c.toString()));
  const out = { link: null, screen: "", asked: false, cells: null, path: "", words: [], terminal: "", agentDid: "" };
  try {
    await toScanner(name);
    for (const end = Date.now() + 120_000; Date.now() < end && !out.link && p.exitCode === null; await sleep(500)) {
      out.link = (text.match(/https:\/\/[^\s]+\/t#[^\s]*_type=[^\s]*\/vti\/flow\/agent-connect\/0\.2[^\s]*/) || [])[0] ?? null;
    }
    if (out.link) {
      await tapTestId(d, "ConnectScanPaste", 30000);
      await typeExact(await byTestId(d, "ConnectScanLink"), out.link, { platform: "android" });
      await tapTestId(d, "ConnectScanLinkContinue", 30000);
      out.screen = await afterLinkScreen(name);
      if (out.screen === "number") {
        out.asked = true;
        out.cells = numberCells(await d.getPageSource());
        await shot.A(`d63-${name}-number-step`);
        let number = "";
        for (const end = Date.now() + 60_000; Date.now() < end && !number; await sleep(1000)) {
          number = (inBox("sh", "-c", `cat ${notice} 2>/dev/null || true`).match(/\b(\d{3})[ -]?(\d{3})\b/) || []).slice(1).join("");
        }
        if (number) {
          out.path = await enterNumber(number, how);
          log(`D63 ${name}: the number ${out.path}`);
          await shot.A(`d63-${name}-number-entered`);
          await tapTestId(d, "ConnectNumberContinue", 30000);
          for (const end = Date.now() + 90_000; Date.now() < end && out.screen === "number"; await sleep(1000)) {
            if (await existsTestId(d, "ConnectApprove", 500)) out.screen = "approve";
            else if (await existsTestId(d, "ConnectFailure", 500)) out.screen = "failure";
          }
          if (out.screen === "approve" && stopAt === "connected") {
            await tapTestId(d, "ConnectApproveButton", 30000);
            await handleBiometricConfirmIfPresent(d, { appearWithin: CONFIRM_APPEARS_WITHIN_MS }).catch(() => undefined);
            await owner("A")(`approve ${name}`);
            for (const end = Date.now() + 180_000; Date.now() < end; await sleep(1000)) {
              if (await existsTestId(d, "ConnectConnected", 500)) {
                out.screen = "connected";
                break;
              }
              if (await existsTestId(d, "ConnectFailure", 500)) {
                out.screen = "failure";
                break;
              }
            }
            for (const end = Date.now() + 60_000; Date.now() < end && !/^Approved\./m.test(text); await sleep(1000));
          }
        }
      }
    }
    out.words = (await texts(d)).filter((t) => t.length > 3).slice(0, 14);
    await shot.A(`d63-${name}-${out.screen || "no-link"}`);
  } finally {
    if (stopAt !== "connected" || out.screen !== "connected") {
      if (p.exitCode === null) p.kill("SIGTERM");
      stopPairIn(home);
    } else {
      await new Promise((r) => (p.exitCode !== null ? r() : p.on("close", r)));
    }
    await sleep(1000);
    out.terminal = text;
    out.agentDid = (text.match(/^Approved\. This agent now signs in as (did:\S+)/m) || [])[1] ?? "";
    writeFileSync(join(RUN, `d63-${name}-terminal.txt`), text);
    for (const key of ["ConnectFailureClose", "ConnectNumberCancel"]) if (await existsTestId(d, key, 1000)) await tapTestId(d, key, 5000).catch(() => undefined);
    await returnToContacts(d).catch(() => undefined);
  }
  return out;
}
const d63Words = (o) => `phone: ${o.screen || "(no code to paste)"} ${JSON.stringify(o.words).slice(0, 240)}; terminal: ${o.terminal.trim().split("\n").slice(-3).join(" | ").slice(0, 300)}`;
const HOME_IN_BOX = "/plug/home";

// ---- the agent's chat on A (as agent-chat.mjs) ----

async function openAgentChat(name) {
  const d = D.A;
  await returnToContacts(d).catch(() => undefined);
  await tapTestId(d, "MyAgent", 30000);
  await waitForTestId(d, "AgentList", 60000);
  // The row whose texts name the agent; the first row when none does.
  const rowsOpen = await d.$$(`android=new UiSelector().resourceId("com.ariesbifold:id/AgentRowOpen")`);
  let opened = false;
  for (const r of rowsOpen) {
    const words = await r.getAttribute("content-desc").catch(() => "") || (await r.getText().catch(() => ""));
    if (!opened && String(words).includes(name)) {
      await r.click();
      opened = true;
    }
  }
  if (!opened) await tapTestId(d, "AgentRowOpen", 30000);
  await waitForTestId(d, "AgentDetails", 30000);
  await scrollToTestId(d, "AgentDetailsMessage", 6).catch(() => undefined);
  await tapTestId(d, "AgentDetailsMessage", 30000);
  await waitForTestId(d, "AgentChat", 30000);
}

async function sendChat(text) {
  const d = D.A;
  await typeExact(await byTestId(d, "AgentChatInput"), text, { platform: "android" });
  const send = await d.$("~send");
  if (await send.isExisting()) await send.click();
  else await d.$('//*[@content-desc="send" or @resource-id="send"]').click();
  for (const end = Date.now() + 30_000; Date.now() < end; await sleep(1000)) if ((await texts(d)).some((t) => t.includes(text))) return;
  throw new Error("the message did not show in the chat");
}

// ---- the run ----

let personas = [];
let agentDid = "";
try {
  await ensureAppium();
  D.A = await createSession("android");
  // Its own UiAutomator2 port: both on the default 8200 share one host forward (#91).
  D.B = await createSession("android", { ...androidCaps(ANDROID_AVD2), "appium:systemPort": 8201 });
  rows.setDriver(D.B);
  shot.A = shotOf(D.A, "A");
  shot.B = shotOf(D.B, "B");
  log(`A on ${ANDROID_AVD} (${UDID.A}), B on ${ANDROID_AVD2} (${UDID.B}); plugin container ${BOX}`);
  const loaded = await both(jsLoaded);
  if (!loaded.ok) throw new Error(`the app's JS did not load: ${loaded.fails.join("; ")}`);

  const onboarded = await both(async (who) => {
    await completeOnboarding(D[who], { firstName: PEOPLE[who].first, lastName: PEOPLE[who].last });
    await shot[who]("onboarded");
    return "onboarded";
  });
  await rows.row("setup-onboarded", () => ({ ok: onboarded.ok, detail: onboarded.ok ? "both onboarded" : onboarded.fails.join("; ") }));
  if (!onboarded.ok) throw new Error("onboarding failed");
  for (const who of ["A", "B"]) {
    adb(who, "shell", "locksettings", "set-pin", PIN);
    adb(who, "shell", "svc", "power", "stayon", "true");
  }
  await sleep(8000);

  const linked = await both(async (who) => {
    const d = D[who];
    await toMyVta(who);
    let door;
    for (const key of ADD_DOORS) if (!door && (await existsTestId(d, key, 1500))) door = key;
    if (!door) await agents.add(d, { owner: owner(who) });
    const got = await agents.linkTo(d, {
      did: VTA[who],
      slug: `vta-${who.toLowerCase()}`,
      grant: async (temp) => {
        log(`${who}: granting the temporary key ${temp}`);
        stack("grant", who.toLowerCase(), temp);
      },
      owner: owner(who),
    });
    await shot[who]("linked");
    return got?.path ?? "linked";
  });
  await rows.row("setup-linked", () => ({ ok: linked.ok, detail: linked.ok ? `A ${linked.values[0]}, B ${linked.values[1]}` : linked.fails.join("; ") }));
  if (!linked.ok) throw new Error("linking failed");

  let approved = "";
  const approver = new Promise((r) => {
    execFile("node", [STACK, "approve", "2", "600"], { encoding: "utf8", timeout: 700_000 }, (err, out, errOut) => {
      approved = `${out}${err ? `\nexit ${err.code}: ${String(errOut).trim().split("\n").slice(-3).join(" | ")}` : ""}`;
      r();
    });
  });
  const joined = await both(async (who) => {
    const d = D[who];
    await returnToContacts(d).catch(() => undefined);
    await joinPage.openCommunity(d, { did: VTC_DID, name: "CI community", via: "paste" });
    await joinPage.ask(d, { owner: owner(who), tag: `join ${who}` });
    for (const end = Date.now() + 600_000; Date.now() < end; await sleep(5000)) {
      if (await existsTestId(d, "JoinMemberCheck", 2000)) {
        await shot[who]("member");
        return "member";
      }
      if (await existsTestId(d, "JoinCheckAgain", 1000)) await tapTestId(d, "JoinCheckAgain", 5000).catch(() => undefined);
    }
    throw new Error("not a member within 10 min");
  });
  await approver;
  personas = [...approved.matchAll(/^MEMBER (\S+)/gm)].map((m) => m[1]);
  await rows.row("setup-joined", () => ({ ok: joined.ok && personas.length === 2, detail: `${joined.ok ? "both members" : joined.fails.join("; ")}; personas ${personas.join(" ")}` }));
  if (!(joined.ok && personas.length === 2)) throw new Error("joining failed");

  // D63 on A: the control (switch off) first, then the switch on, a paste attempt, and the pairing itself.
  const admin = await readPhoneAdmin({ repo, baseUrl: "http://127.0.0.1:8101", vtaDid: VTA.A, adminSeedFile: join(STACK_STATE, "admin.seed") });
  if (!admin.did) throw new Error(`no granter: ${admin.error}`);
  if (!SHORT) {
  const off = await setD63(false);
  const ctl = await d63Attempt(admin.did, { home: "/plug/home-d63-off", name: "ci-off", stopAt: "approve" });
  const refused = off.ok && Boolean(ctl.link) && ctl.screen === "failure";
  await rows.row("d63-switch-off", () => ({
    ok: !refused,
    detail: refused ? `refused: ${off.detail}; ${d63Words(ctl)}` : `BROKEN CONTROL (${!off.ok ? "the switch was not read off" : !ctl.link ? "no 0.2 code to paste" : `the phone showed ${ctl.screen || "nothing"}`}): ${off.detail}; ${d63Words(ctl)}`,
  }));
  }
  const on = await setD63(true);
  await rows.row("d63-switch-on", () => on);
  if (!on.ok) throw new Error("the D63 switch did not turn on");
  if (!SHORT) {
  const pasted = await d63Attempt(admin.did, { home: "/plug/home-d63-paste", name: "ci-paste", how: "paste", stopAt: "approve" });
  await rows.row("d63-paste", () => ({ ok: pasted.asked && pasted.screen === "approve" && /^pasted/.test(pasted.path), detail: `${pasted.path || "no number step"}; ${d63Words(pasted)}` }));
  }

  let real;
  try {
    real = await d63Attempt(admin.did, { home: HOME_IN_BOX, name: "ci-agent", how: "type" });
  } catch (e) {
    real = { error: e.message, screen: "", terminal: "", words: [], path: "", cells: null };
    await shot.A("pair-end");
  }
  terminal = real.terminal;
  writeFileSync(join(RUN, "pair-terminal.txt"), terminal);
  await rows.row("d63-cells-fit", () => (real.cells ? real.cells : { ok: false, detail: "no number step to read" }));
  await rows.row("d63-number-path", () => ({ ok: /^typed into ConnectNumberField \(typeExact\)/.test(real.path), detail: real.path || "no number entered" }));
  agentDid = real.agentDid ?? "";
  const pairedOk = !real.error && real.screen === "connected" && /^Approved\./m.test(real.terminal);
  await rows.row("paired", () => ({ ok: pairedOk, detail: real.error ? `FAILED: ${real.error}` : `D63; agent ${agentDid}; ${d63Words(real)}` }));
  if (!pairedOk) {
    // So the chat and room rows still run (and fail, or pass, for their own reasons): today's pairing in a cleared home.
    stopPairIn(HOME_IN_BOX);
    inBox("sh", "-c", `rm -rf ${HOME_IN_BOX}/* ${HOME_IN_BOX}/.config 2>/dev/null; true`);
    let fb;
    try {
      fb = await pair();
    } catch (e) {
      fb = { error: e.message };
    } finally {
      if (pairProc && pairProc.exitCode === null) pairProc.kill("SIGTERM");
      writeFileSync(join(RUN, "pair-fallback-terminal.txt"), terminal);
    }
    agentDid = fb.agentDid ?? "";
    await rows.row("paired-fallback", () => ({ ok: !fb.error, detail: fb.error ? `FAILED: ${fb.error}` : `today's pairing, after D63 failed: ${fb.how}; agent ${agentDid}` }));
    if (fb.error) {
      // No pairing completed: the rows after it cannot be reached. Recorded as FAIL with that reason, so a control
      // plugin's run says so row by row rather than leaving them absent.
      for (const r of ["chat-turn", "reply-on-A", "reply-on-B"]) await rows.row(r, () => ({ ok: false, detail: "not reached: no paired agent (neither D63 nor today's pairing completed)" }));
      throw new Error("pairing failed, D63 and today's");
    }
  }

  const run = startDaemon();
  const introduced = await until(120_000, () => status()?.introduced?.ownerPersonaDid);
  await rows.row("daemon-started", () => ({ ok: daemonAlive() && Boolean(introduced), detail: `run ${run}, pid ${daemonPid()}; the phone's introduction: ${introduced ? `kept, owner persona ${introduced}` : "not kept within 120 s"}; log: ${tail(daemonLog())}` }));
  const personaA = introduced || "";

  // The delegation credential's check (vdc::check_grant), from the plugin's log beside its config.
  const vdcLine = await until(180_000, () => readText(join(HOME, "vta-agent-memory.log")).split("\n").find((l) => /kept a VDC grant/.test(l)));
  await rows.row("vdc-check", () => ({
    ok: Boolean(vdcLine) && /acceptance is queued for Keyring/.test(vdcLine),
    detail: vdcLine ? vdcLine.replace(/^.*?(inbox: kept a VDC grant)/, "$1").slice(0, 400) + (/did not accept/.test(vdcLine) ? ` [${(vdcLine.match(/outcome=([^ ]+(?: [^ ]+)?)/) || [])[1] ?? "outcome in the line"}]` : "") : `no "kept a VDC grant" line in vta-agent-memory.log within 180 s; its last lines: ${tail(readText(join(HOME, "vta-agent-memory.log")), 400)}`,
  }));
  if (VDC_ONLY) throw Object.assign(new Error("VDC_ONLY: stopping after the delegation credential's check"), { done: true });

  // One chat turn: A writes to the agent, the stub turn runs, and its answer shows in A's chat.
  const chatWords = `ci chat ${Date.now().toString(36)}`;
  let chatOut = "";
  try {
    await openAgentChat(pairedOk ? "ci-agent" : "CI agent");
    await sendChat(chatWords);
    const turn = await until(180_000, () => jsonLines(join(PLUG, "turns.jsonl")).findIndex((t) => JSON.stringify(t).includes(chatWords)) + 1);
    if (!turn) throw new Error("no turn had it within 180 s");
    const reply = `Stub turn ${turn}: received.`;
    const shown = await until(90_000, async () => (await texts(D.A)).some((t) => t.includes(reply)));
    await shot.A("chat-turn");
    chatOut = shown ? `turn ${turn} carried it; "${reply}" shows in A's chat` : `FAILED: turn ${turn} carried it, but "${reply}" did not show in A's chat within 90 s`;
  } catch (e) {
    chatOut = `FAILED: ${e.message}`;
  }
  await rows.row("chat-turn", () => ({ ok: !chatOut.startsWith("FAILED"), detail: chatOut }));
  await returnToContacts(D.A).catch(() => undefined);

  // The handle the phone gave the agent (keyring/agent/settings): what a mention by name must say.
  const handle = await until(240_000, () => status()?.settings?.handle);
  await rows.row("settings-handle", () => ({ ok: Boolean(handle), detail: handle ? `the plugin holds handle "${handle}"; settings ${JSON.stringify(status()?.settings ?? {}).slice(0, 300)}` : `no handle in the plugin's settings within 240 s: ${JSON.stringify(status()).slice(0, 400)}` }));
  if (!handle) throw new Error("no handle to mention");

  // Two open rooms, both personas curators in each.
  const stamp = new Date().toISOString().slice(11, 16);
  const made = {};
  for (const [k, label] of [["agent", `Agent room ${stamp}`], ["control", `Control room ${stamp}`]]) {
    const out = stack("room", label, "nonames", ...personas.map((p) => `${p}+curate`));
    made[k] = (out.match(/^ROOM (\S+)/m) || [])[1];
    if (made[k]) roomNames[made[k]] = label;
  }
  await rows.row("rooms-made", () => ({ ok: Boolean(made.agent && made.control), detail: `agent's room ${made.agent}, control's room ${made.control}; members ${personas.join(", ")}, each read, write and curate` }));
  if (!(made.agent && made.control)) throw new Error("the rooms were not made");

  const accepted = await both(async (who) => `${await acceptOffer(who, made.agent)}, then ${await acceptOffer(who, made.control)}`);
  await rows.row("offer-accepted", () => ({ ok: accepted.ok, detail: accepted.ok ? `A ${accepted.values[0]}; B ${accepted.values[1]}` : accepted.fails.join("; ") }));
  if (!accepted.ok) throw new Error("the offers were not accepted");

  // A adds the agent to the agent's room.
  let added;
  try {
    await D.A.back().catch(() => undefined);
    await openRoom("A", made.agent);
    added = await addAgent(made.agent);
  } catch (e) {
    added = `FAILED: ${e.message}`;
  }
  await rows.row("agent-added", () => ({ ok: !added.startsWith("FAILED"), detail: added }));
  if (added.startsWith("FAILED")) throw new Error("the agent was not added");

  const took = await until(180_000, () => offeredRooms().includes(made.agent));
  const keptLine = daemonLog().split("\n").filter((l) => /kept a room offer/.test(l)).slice(-1)[0] ?? "";
  await rows.row("agent-took-offer", () => ({ ok: Boolean(took), detail: took ? `connect-rooms.json lists the room; ${keptLine.slice(-260) || "no 'kept a room offer' line"}` : `connect-rooms.json lists ${JSON.stringify(offeredRooms())} after 180 s; log: ${tail(daemonLog(), 400)}` }));
  if (!took) throw new Error("the agent did not take the room");

  const base = await until(240_000, () => {
    const p = readPlace(made.agent);
    return p && !p.baselining ? p : undefined;
  });
  await rows.row("agent-baseline", () => ({ ok: Boolean(base), detail: base ? `read to its end: watermark ${base.watermark}` : `still ${JSON.stringify(readPlace(made.agent) ?? "unread")} after 240 s; log: ${tail(daemonLog().split("\n").filter((l) => /room/i.test(l)).join("\n"), 400)}` }));

  // The mention, by A (the agent's owner).
  const tok = { main: `rk-${Date.now().toString(36)}a`, ctl: `rk-${Date.now().toString(36)}c`, after: `rk-${Date.now().toString(36)}z`, other: `rk-${Date.now().toString(36)}o` };
  const say = (t) => `@${handle} please answer ${t}`;
  const reply = (t) => `Room stub reply to ${t}`;
  let mention;
  try {
    if (!(await existsTestId(D.A, "RoomScreen", 2000))) await openRoom("A", made.agent);
    mention = await post("A", say(tok.main));
  } catch (e) {
    mention = `FAILED: ${e.message}`;
  }
  await rows.row("mention-posted", () => ({ ok: mention === "sent", detail: `"${say(tok.main)}": ${mention}` }));

  const saw = await until(300_000, () => turnSaw(tok.main).length > 0);
  await rows.row("agent-turn", () => ({ ok: Boolean(saw), detail: saw ? `the stand-in claude's room_inbox showed it (${claudeCalls()} claude call(s)); ${JSON.stringify(turnSaw(tok.main)[0].views.find((v) => JSON.stringify(v).includes(tok.main))).slice(0, 400)}` : `no turn showed it within 300 s; ${claudeCalls()} claude call(s); in the plugin's room inbox: ${inboxHas(tok.main) ? "yes" : "no"}; log: ${tail(daemonLog().split("\n").filter((l) => /room/i.test(l)).join("\n"), 500)}` }));
  const queued = replied(tok.main);
  await rows.row("reply-queued", () => ({ ok: queued.some((q) => q.ok), detail: queued.length ? JSON.stringify(queued[0]).slice(0, 400) : "room_reply was not called for it" }));

  const seen = await both((who) => seesInRoom(who, made.agent, reply(tok.main), 300_000));
  const [atA, atB] = seen.values;
  await rows.row("reply-on-A", () => ({ ok: Boolean(atA?.seen), detail: atA?.seen ? `A shows "${reply(tok.main)}"` : `not within 300 s${seen.fails.length ? `; ${seen.fails.join("; ")}` : ""}; log: ${tail(daemonLog().split("\n").filter((l) => /repl|writ/i.test(l)).join("\n"), 400)}` }));
  await rows.row("reply-on-B", () => ({ ok: Boolean(atB?.seen), detail: atB?.seen ? `B shows "${reply(tok.main)}"` : `not within 300 s${seen.fails.length ? `; ${seen.fails.join("; ")}` : ""}` }));

  // Who the answer shows as: the texts by it on each phone, against the agent's DID and A's persona.
  const tailOf = (did) => (did ? did.slice(-6) : "------");
  const names = (around) => {
    const words = (around ?? []).join(" | ");
    return `[${words.slice(0, 260)}]; carries the agent DID's end ${tailOf(agentDid)}: ${words.includes(tailOf(agentDid)) ? "yes" : "no"}, A's persona's end ${tailOf(personaA)}: ${words.includes(tailOf(personaA)) ? "yes" : "no"}, "CI agent": ${/CI agent/i.test(words) ? "yes" : "no"}, "Alice": ${/Alice/.test(words) ? "yes" : "no"}`;
  };
  const writes = jsonLines(join(HOME, "connect-room-writes.jsonl")).slice(-2);
  await rows.row("reply-author", () => ({
    ok: Boolean(atA?.seen && atB?.seen),
    detail: `agent DID ${agentDid}; A's persona ${personaA}; on A: ${names(atA?.around)}; on B: ${names(atB?.around)}; the plugin's write intents: ${JSON.stringify(writes).slice(0, 400)}`,
  }));

  if (!SHORT) {
  // The control: the control's room, the agent never added there.
  let ctlPosted;
  try {
    await D.A.back().catch(() => undefined);
    await openRoom("A", made.control);
    ctlPosted = await post("A", say(tok.ctl));
  } catch (e) {
    ctlPosted = `FAILED: ${e.message}`;
  }
  const ctlSeen = await both((who) => seesInRoom(who, made.control, reply(tok.ctl), CONTROL_WAIT_MS));
  const offeredNow = offeredRooms();
  await rows.row("control-not-added", () => {
    const answered = ctlSeen.values.some((v) => v?.seen) || turnSaw(tok.ctl).length > 0 || inboxHas(tok.ctl);
    const why = `the plugin's rooms: ${offeredNow.length} (${offeredNow.includes(made.control) ? "the control's room among them" : "not the control's room"}${offeredNow.includes(made.agent) ? ", the agent's room among them" : ""}); in its room inbox: ${inboxHas(tok.ctl) ? "yes" : "no"}; turns that saw it: ${turnSaw(tok.ctl).length}`;
    if (!ctlPosted || ctlPosted.startsWith("FAILED")) return { ok: true, detail: `BROKEN CONTROL: the control's mention was not posted (${ctlPosted})` };
    return { ok: answered, detail: answered ? `answered where the agent was never added: A ${ctlSeen.values[0]?.seen}, B ${ctlSeen.values[1]?.seen}; ${why}` : `no answer on A or B within ${CONTROL_WAIT_MS / 1000} s; ${why}` };
  });

  let afterPosted;
  try {
    await D.A.back().catch(() => undefined);
    await openRoom("A", made.agent);
    afterPosted = await post("A", say(tok.after));
  } catch (e) {
    afterPosted = `FAILED: ${e.message}`;
  }
  const afterSeen = afterPosted === "sent" ? await seesInRoom("A", made.agent, reply(tok.after), 300_000) : { seen: false };
  await rows.row("control-live-after", () => ({ ok: afterSeen.seen, detail: afterSeen.seen ? `A shows "${reply(tok.after)}" in the agent's room, posted right after the control's window` : `${afterPosted}; no answer within 300 s` }));

  // Not in the verdict: another member's mention.
  let otherPosted;
  try {
    await D.B.back().catch(() => undefined);
    await openRoom("B", made.agent);
    otherPosted = await post("B", say(tok.other));
  } catch (e) {
    otherPosted = `FAILED: ${e.message}`;
  }
  await sleep(90_000);
  const otherTexts = await texts(D.B).catch(() => []);
  const iOther = otherTexts.findIndex((t) => t.includes(tok.other));
  await shot.B("other-mention");
  await rows.row("other-mention", () => ({ ok: true, detail: `INFO: B's mention ${otherPosted}; turns that saw it: ${turnSaw(tok.other).length}; in the room inbox: ${inboxHas(tok.other) ? "yes" : "no"}; B's room after 90 s, by the mention: [${otherTexts.slice(Math.max(0, iOther), iOther + 6).join(" | ").slice(0, 300)}]` }));
  }
} catch (e) {
  if (e?.done) log(e.message);
  else rows.fatal(e);
} finally {
  rows.summary();
  process.exitCode = rows.exitCode();
  await stopDaemon().catch(() => undefined);
  for (const d of [D.A, D.B].filter(Boolean)) await d.deleteSession().catch(() => undefined);
  stopAppium();
}
