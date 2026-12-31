#!/usr/bin/env node
/**
 * A paired agent answers a mention in a community room, and both phones see the answer (e2e/cloud/room-agent-android.sh
 * runs it, on the stack e2e/cloud/vta/ brings up). Phone A (ANDROID_AVD) pairs the agent; phone B (ANDROID_AVD2) is the
 * other member. The agent plugin runs in a container on the stack's network (PLUGIN_CONTAINER) as
 * `daemon -- /plug/agent/turn.sh`; the `claude` on its PATH is the stand-in (room-agent/claude-room.mjs), which answers
 * each room event that carries a token `rk-…` with "Room stub reply to rk-…" through the room server's `room_reply`.
 *
 * Both phones onboard, link their own VTA and join the community (the stack's admin approves). A pairs the agent as
 * agent-chat.mjs does (the plugin's plain `pair`). The admin makes two open rooms with both personas as members, each
 * with `curate` (a room's curators may add their agent where the community has not said whether agents are allowed),
 * and both phones accept both offers.
 *
 *   setup-onboarded, setup-linked, setup-joined   both phones
 *   paired             the phone shows Connected and the terminal "Approved"
 *   daemon-started     the daemon runs, with the phone's introduction kept
 *   settings-handle    the plugin holds the handle the phone gave it (keyring/agent/settings): the mention's words
 *   rooms-made         the agent's room and the control's room, both personas curators in each
 *   offer-accepted     both phones in both rooms
 *   agent-added        A, in the agent's room: room info, "Add an agent", Add to room; "What it remembers" shows (added)
 *   agent-took-offer   the plugin lists the room (connect-rooms.json), from the phone's room offer
 *   agent-baseline     the plugin read the room once to its end (connect-room-reads.json: no longer baselining); a
 *                      mention before that is never answered
 *   mention-posted     A posts "@<handle> please answer rk-…"
 *   agent-turn         the daemon ran `claude` and its room_inbox showed that mention (room-turns.jsonl)
 *   reply-queued       room_reply took the answer
 *   reply-on-A         A shows "Room stub reply to rk-…" in the room
 *   reply-on-B         B shows it too
 *   reply-author       who each phone shows the answer as (the labels by it) and under which DID: the agent's own
 *                      (`K_a`, from the pairing) or A's persona (from the plugin's introduction); a PASS records, it
 *                      does not judge the name
 *   control-not-added  THE CONTROL: in the control's room (the same members, the agent never added) A posts a mention
 *                      of the agent; within CONTROL_WAIT_S (150 s) neither phone shows an answer and no turn saw it. It
 *                      must FAIL; the detail says why (the plugin's room list has no such room)
 *   control-live-after right after, a mention in the agent's room is answered on A: the agent was answering throughout
 *   other-mention      (not in the verdict) B, another member, mentions the agent: what the agent does (with
 *                      "Answers other people" off, the plugin's fixed reply and no turn)
 *
 * Environment: VTA_A_DID, VTA_B_DID, VTC_DID, STACK_STATE, ANDROID_AVD, ANDROID_AVD2, ANDROID_APK, UDID_A, UDID_B,
 * OWNER_PIN, PLUGIN_CONTAINER, PLUG (the host folder mounted at /plug in it), CONTROL_WAIT_S, E2E_RUN_DIR.
 */
import "../lib/cli-guard.js";
import { execFile, execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { byTestId, createSession, ensureAppium, existsTestId, scrollToTestId, sleep, stopAppium, tapTestId, waitForTestId } from "../lib/driver.js";
import { completeOnboarding, handleBiometricConfirmIfPresent, CONFIRM_APPEARS_WITHIN_MS, openMyVta, returnToContacts } from "../lib/flows.js";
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
const rows = createRows({ label: "room-agent" });
const t0 = Date.now();
const log = (m) => console.log(`[room-agent] +${Math.round((Date.now() - t0) / 1000)}s ${m}`);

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

  // Pairing, on A.
  let paired;
  try {
    paired = await pair();
  } catch (e) {
    paired = { error: e.message };
    await shot.A("pair-end");
  } finally {
    if (pairProc && pairProc.exitCode === null) pairProc.kill("SIGTERM");
    writeFileSync(join(RUN, "pair-terminal.txt"), terminal);
  }
  agentDid = paired.agentDid ?? "";
  await rows.row("paired", () => ({ ok: !paired.error, detail: paired.error ? `FAILED: ${paired.error}` : `${paired.how}; agent ${agentDid}` }));
  if (paired.error) throw new Error("pairing failed");

  const run = startDaemon();
  const introduced = await until(120_000, () => status()?.introduced?.ownerPersonaDid);
  await rows.row("daemon-started", () => ({ ok: daemonAlive() && Boolean(introduced), detail: `run ${run}, pid ${daemonPid()}; the phone's introduction: ${introduced ? `kept, owner persona ${introduced}` : "not kept within 120 s"}; log: ${tail(daemonLog())}` }));
  const personaA = introduced || "";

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
} catch (e) {
  rows.fatal(e);
} finally {
  rows.summary();
  process.exitCode = rows.exitCode();
  await stopDaemon().catch(() => undefined);
  for (const d of [D.A, D.B].filter(Boolean)) await d.deleteSession().catch(() => undefined);
  stopAppium();
}
