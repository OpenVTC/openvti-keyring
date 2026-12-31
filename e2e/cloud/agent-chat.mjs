#!/usr/bin/env node
/**
 * A chat message sent while the agent is stopped, delivered once it starts (e2e/cloud/agent-android.sh runs it, on the
 * stack e2e/cloud/vta/ brings up). One phone (ANDROID_AVD) and the agent plugin, the fork's Linux release, in a
 * container on the stack's network (PLUGIN_CONTAINER), run there with `docker exec` as a person runs it in a terminal.
 *
 * The phone onboards, links its own VTA (VTA_A_DID) and joins the community (a persona is what "Connect an agent"
 * needs). Then it pairs the agent the way the app shows it: "Connect an agent" (the scanner, then the agent's name),
 * the plugin's `pair --vta-did --granter-did` (the granter is the key the phone manages its VTA with, read from the
 * VTA's access list, as the app's own pair command names it), the link pasted, the number typed when the phone asks,
 * Approve answered with the screen lock's PIN. The agent then runs as `daemon -- <turn command>`, where the turn
 * command is a stub (agent/turn.sh) that keeps each turn's input line and answers "Stub turn N: received." No model and
 * no AI account: this tests delivery.
 *
 *   setup-onboarded, setup-linked, setup-joined
 * The newer pairing (D63, sign-in style with a number check), behind Developer options' "Pair agents with a number from
 * the terminal", first (D63=1, the default; D63=0 leaves it out). Each attempt runs the plugin's `pair --d63` (with a
 * `--name` of its own, which the phone shows) in a home of its own (/plug/home-d63-<n>), its pairing messages through
 * the stack's mediator (`--pair-mediator`, by host), the number to a notice file, and pastes its link into "Connect an
 * agent" (the scanner or the name form first, whichever the app shows):
 *   d63-switch-off      the control first: the switch read off, the 0.2 link pasted, and the phone's refusal: FAIL,
 *                       as it should. A control that did not run so (switch unread, no link, another screen) is a PASS
 *                       row marked BROKEN CONTROL, so the verdict fails
 * Each D63 row also names the plugin's "A message was dropped" lines and whether the phone showed its offline banner.
 *   d63-switch-on       the switch turned on, read back from the switch itself
 *   d63-link            the terminal printed a version 0.2 agent link
 *   d63-number-asked    THE CLAIM'S FIRST STEP: with the switch on, the phone takes the link and asks for the number
 *   d63-paired          THE CLAIM: the phone reaches Connected and the terminal "Approved"
 * Then, with the switch left on, today's pairing, and the rest:
 *   paired              the phone shows Connected and the terminal "Approved"
 *   daemon-started      the daemon is running, with the agent's chat
 *   chat-live           a message sent with the daemon running reaches a turn (the stub's input) within 180 s
 *   chat-live-reply     the stub's answer shows in the phone's chat
 *   daemon-stopped      the daemon stopped (SIGTERM, as a service manager stops it) and gone
 *   sent-while-stopped  a message sent while it is stopped shows as sent on the phone
 *   held-while-stopped  60 s later, still stopped, that message has reached no turn (nothing else delivers it)
 *   delivered-on-start  the daemon started again: that message reaches a turn within 180 s
 *   delivered-once      it reached exactly one turn (no second copy)
 *   control-not-started a message sent with the daemon stopped, which then stays stopped for CONTROL_WAIT_S (120 s):
 *                       THE CONTROL, it must FAIL (no turn has it), so the delivery above came from the start
 *   control-late-start  the daemon started once more: the control's message arrives too
 *
 * Environment: VTA_A_DID, VTC_DID, STACK_STATE, ANDROID_AVD, ANDROID_APK, UDID_A, OWNER_PIN, PLUGIN_CONTAINER (the
 * container's name), PLUG (the host folder mounted at /plug in it: turns.jsonl, the daemon's logs, the homes),
 * CONTROL_WAIT_S, D63, D63_MEDIATOR (the host `--pair-mediator` names, default mediator.ci.keyring.test), E2E_RUN_DIR.
 */
import "../lib/cli-guard.js";
import { execFile, execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { byTestId, createSession, ensureAppium, existsTestId, scrollToTestId, sleep, stopAppium, tapTestId, waitForTestId } from "../lib/driver.js";
import { completeOnboarding, handleBiometricConfirmIfPresent, CONFIRM_APPEARS_WITHIN_MS, openDeveloperScreen, openMyVta, returnToContacts } from "../lib/flows.js";
import { APP_ID } from "../lib/config.js";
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
const VTA_DID = need("VTA_A_DID");
const VTC_DID = need("VTC_DID");
const STACK_STATE = need("STACK_STATE");
const UDID = need("UDID_A");
const BOX = need("PLUGIN_CONTAINER");
const PLUG = need("PLUG");
const PIN = process.env.OWNER_PIN || "1111";
const CONTROL_WAIT_MS = Number(process.env.CONTROL_WAIT_S || 120) * 1000;
const D63 = process.env.D63 !== "0";
const D63_MEDIATOR = process.env.D63_MEDIATOR || "mediator.ci.keyring.test";
const INTEG_BIN = process.env.PLUGIN_INTEG_BIN || "";
/** The D63 rows past the claim: a wrong number and an expired code (D63_EXTRAS=0 leaves them out). */
const D63_EXTRAS = process.env.D63_EXTRAS !== "0";
/** The second pairing with the integration plugin (D63_INTEG=0 leaves it out). */
const D63_INTEG = process.env.D63_INTEG !== "0";
const INTEG_LABEL = process.env.PLUGIN_INTEG_LABEL || "not built";
const LOGCAT = process.env.LOGCAT_A || "";

/**
 * The service addresses the stack mediator's DID document gives (its did.jsonl's last entry, read through the proxy
 * as the phone reads it): the D63 rules want https and wss, with no port or user, on the named host or under it.
 */
function mailboxAddresses() {
  const log = execFileSync("curl", ["-sf", "--max-time", "15", "--cacert", join(STACK_STATE, "certs", "ca.crt"), "--resolve", `${D63_MEDIATOR}:8443:127.0.0.1`, `https://${D63_MEDIATOR}:8443/.well-known/did.jsonl`], { encoding: "utf8" });
  const doc = JSON.parse(log.trim().split("\n").pop()).state ?? {};
  const uris = [];
  const walk = (v) => {
    if (typeof v === "string") uris.push(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") (v.uri !== undefined ? walk(v.uri) : Object.values(v).forEach(walk));
  };
  for (const svc of doc.service ?? []) walk(svc.serviceEndpoint);
  const urls = uris.filter((u) => /^[a-z]+:\/\//.test(u));
  const fits = (u) => {
    try {
      const x = new URL(u);
      return ["https:", "wss:"].includes(x.protocol) && !x.port && !x.username && (x.hostname === D63_MEDIATOR || x.hostname.endsWith(`.${D63_MEDIATOR}`));
    } catch {
      return false;
    }
  };
  const both = urls.some((u) => u.startsWith("https://")) && urls.some((u) => u.startsWith("wss://"));
  return { ok: urls.length > 0 && both && urls.every(fits), detail: `DID ${doc.id}; services ${JSON.stringify((doc.service ?? []).map((x) => ({ id: x.id, type: x.type })))}; addresses ${JSON.stringify(urls)}` };
}

/** The job's instrument's lines: what fetch's response.url (and redirected, status) held for each mailbox read. */
function mailboxReadUrls() {
  const lines = LOGCAT && existsSync(LOGCAT) ? readFileSync(LOGCAT, "utf8").split("\n").filter((l) => l.includes("[e2e] mailbox read")) : [];
  const seen = [...new Set(lines.map((l) => l.replace(/^.*\[e2e\] mailbox read /, "").trim()))];
  return { ok: seen.length > 0, detail: seen.length ? `${lines.length} read(s): ${seen.join(" | ").slice(0, 700)}` : "no instrument line in the phone's log" };
}
const RUN = process.env.E2E_RUN_DIR || join(here, "..", ".agent-chat");
mkdirSync(RUN, { recursive: true });
const TURNS = join(PLUG, "turns.jsonl");
const rows = createRows({ label: "agent-chat" });
const t0 = Date.now();
const log = (m) => console.log(`[agent-chat] +${Math.round((Date.now() - t0) / 1000)}s ${m}`);

const stack = (...args) => execFileSync("node", [STACK, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], timeout: 600_000 });
const adb = (...args) => execFileSync("adb", ["-s", UDID, ...args], { encoding: "utf8", timeout: 60_000 });
/** A command in the plugin's container, its output. */
const inBox = (...args) => execFileSync("docker", ["exec", BOX, ...args], { encoding: "utf8", timeout: 120_000 });

let d;
const shot = async (label) => {
  const base = join(RUN, `A-${String(Math.round((Date.now() - t0) / 1000)).padStart(5, "0")}-${label}`);
  try {
    writeFileSync(`${base}.png`, Buffer.from(await d.takeScreenshot(), "base64"));
    writeFileSync(`${base}.xml`, await d.getPageSource());
  } catch (e) {
    log(`no screenshot for ${label}: ${e.message}`);
  }
};
const owner = (tag) => answerOwnerCheck(d, tag, { pin: PIN, adb });

async function texts() {
  const src = await d.getPageSource();
  const out = [];
  for (const m of src.matchAll(/ (?:text|content-desc)="([^"]+)"/g)) out.push(m[1].replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#10;/g, " "));
  return out;
}

// ---- the daemon ----

/** The turns the stub has run: each one's input line, parsed. */
const turns = () => (existsSync(TURNS) ? readFileSync(TURNS, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return { raw: l }; } }) : []);
const turnsWith = (text) => turns().filter((t) => JSON.stringify(t).includes(text));
/** A turn that carried `text`, in words: which turn, its kind and sender, and the words. */
const turnSays = (text) => {
  const all = turns();
  const i = all.findIndex((t) => JSON.stringify(t).includes(text));
  return i < 0 ? "no turn" : `turn ${i + 1} of ${all.length} (${all[i].kind}, ${all[i].senderRole}) carried "${text}"`;
};
let daemonRuns = 0;

/** `daemon -- /plug/agent/turn.sh` in the container, in the background, its pid kept; its log in /plug/daemon-N.log. */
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
/** SIGTERM, as a service manager stops it; then wait until the process is gone. */
async function stopDaemon() {
  const pid = daemonPid();
  if (!pid) return "no pid";
  inBox("sh", "-c", `kill -TERM ${pid} 2>/dev/null; true`);
  for (const until = Date.now() + 60_000; Date.now() < until; await sleep(1000)) if (!daemonAlive()) return `pid ${pid} gone`;
  inBox("sh", "-c", `kill -KILL ${pid} 2>/dev/null; true`);
  return `pid ${pid} did not stop on SIGTERM within 60 s; killed`;
}
const daemonLog = (n) => (existsSync(join(PLUG, `daemon-${n}.log`)) ? readFileSync(join(PLUG, `daemon-${n}.log`), "utf8") : "");

/** Wait until a turn has `text`, for up to `ms`; the turns that have it. */
async function untilTurn(text, ms) {
  for (const until = Date.now() + ms; Date.now() < until; await sleep(3000)) {
    const got = turnsWith(text);
    if (got.length) return got;
  }
  return [];
}

// ---- the phone ----

async function toMyVta() {
  await returnToContacts(d).catch(() => undefined);
  await tapTestId(d, "Settings", 30000);
  await scrollToTestId(d, "MyVtaRow", 8, { direction: "up" }).catch(() => undefined);
  await openMyVta(d, 30000);
}

/**
 * AI agents → the agent's row → its details → Message: the agent's chat. The row is the one whose label starts with
 * `name` (with the D63 phase on, the list holds more than one agent, in no fixed order).
 */
async function openAgentChat(name = "CI agent") {
  await returnToContacts(d).catch(() => undefined);
  await tapTestId(d, "MyAgent", 30000);
  await waitForTestId(d, "AgentList", 60000);
  let opened = false;
  for (const until = Date.now() + 30_000; Date.now() < until && !opened; await sleep(2000)) {
    for (const r of await d.$$('android=new UiSelector().resourceId("com.ariesbifold:id/AgentRowOpen")')) {
      const label = String((await r.getAttribute("content-desc").catch(() => "")) || "");
      if (!opened && label.startsWith(`${name},`)) {
        await r.click();
        opened = true;
      }
    }
  }
  if (!opened) throw new Error(`no AgentRowOpen labelled "${name}, …" in the AI agents list`);
  await waitForTestId(d, "AgentDetails", 30000);
  await scrollToTestId(d, "AgentDetailsMessage", 6).catch(() => undefined);
  await tapTestId(d, "AgentDetailsMessage", 30000);
  await waitForTestId(d, "AgentChat", 30000);
}

/** Type and send in the agent's chat; resolves once the message shows in the chat. */
async function sendChat(text) {
  if (!(await existsTestId(d, "AgentChat", 2000))) await openAgentChat();
  await typeExact(await byTestId(d, "AgentChatInput"), text, { platform: "android" });
  const send = await d.$("~send");
  if (await send.isExisting()) await send.click();
  else await d.$('//*[@content-desc="send" or @resource-id="send"]').click();
  for (const until = Date.now() + 30_000; Date.now() < until; await sleep(1000)) {
    if ((await texts()).some((t) => t.includes(text))) return "shows in the chat";
  }
  throw new Error("the message did not show in the chat");
}

/** Whether `words` shows in the agent's chat within `ms` (the chat re-opened now and then). */
async function chatShows(words, ms) {
  for (const until = Date.now() + ms; Date.now() < until; await sleep(5000)) {
    if ((await texts()).some((t) => t.includes(words))) return true;
    if (!(await existsTestId(d, "AgentChat", 1000))) await openAgentChat().catch(() => undefined);
  }
  return false;
}

/**
 * The app's JS from Metro (as vta-names.mjs): a debug build asks 10.0.2.2:8081 first, and a cold emulator's first ask can
 * time out there; then the dev host is pointed at localhost:8081 (adb reverse) and the app started again.
 */
async function jsLoaded() {
  for (let attempt = 0; attempt <= 3; attempt++) {
    for (const until = Date.now() + 60_000; Date.now() < until; await sleep(2000)) {
      const page = await d.getPageSource().catch(() => "");
      if (/Unable to load script/.test(page)) break;
      if (/resource-id="com\.ariesbifold:id\//.test(page)) return attempt ? `loaded after ${attempt} restart(s) on localhost:8081` : "loaded";
    }
    if (attempt === 3) break;
    adb("reverse", "tcp:8081", "tcp:8081");
    const prefs = `<?xml version='1.0' encoding='utf-8' standalone='yes' ?>\n<map>\n    <string name="debug_http_host">localhost:8081</string>\n</map>\n`;
    await d.terminateApp(APP_ID).catch(() => undefined);
    const local = join(RUN, "prefs-A.xml");
    writeFileSync(local, prefs);
    adb("push", local, "/data/local/tmp/e2e-dev-host-prefs.xml");
    adb("shell", "run-as", APP_ID, "mkdir", "-p", "shared_prefs");
    adb("shell", "run-as", APP_ID, "cp", "/data/local/tmp/e2e-dev-host-prefs.xml", `shared_prefs/${APP_ID}_preferences.xml`);
    await d.activateApp(APP_ID);
  }
  await shot("js-not-loaded");
  throw new Error("the app's JS did not load from Metro");
}

/**
 * The number typed where the phone asks for it. D63's six-digit step draws cells over a 1 x 1, transparent field that
 * has the focus and the keyboard, which UiAutomator does not list; there the digits go in as the keyboard would type
 * them (`adb shell input text`), and the step's own Continue sends them.
 */
async function typeNumber(digits) {
  if (await existsTestId(d, "ConnectNumberField", 2000)) await typeExact(await byTestId(d, "ConnectNumberField"), digits, { platform: "android" });
  else adb("shell", "input", "text", digits);
  await sleep(1000);
}

// ---- pairing ----

let terminal = "";
let pairProc;

/** The plugin's `pair`, as typed in a terminal in its container; it asks for the VTA's DID again and gets it. */
function startPair(granterDid) {
  const args = ["exec", "-i", "-w", "/plug/home", BOX, "vta-agent-memory", "pair", "--vta-did", VTA_DID, "--granter-did", granterDid];
  const p = spawn("docker", args, { stdio: ["pipe", "pipe", "pipe"] });
  let answered = false;
  const take = (chunk) => {
    terminal += chunk.toString();
    if (!answered && /Type your VTA's DID again to confirm/.test(terminal)) {
      answered = true;
      p.stdin.write(`${VTA_DID}\n`);
    }
  };
  p.stdout.on("data", take);
  p.stderr.on("data", take);
  p.exited = new Promise((r) => p.on("close", (code) => r(code)));
  return p;
}

async function untilTerminal(want, ms, what) {
  for (const until = Date.now() + ms; Date.now() < until; await sleep(500)) {
    const out = readPairOutput(terminal);
    if (out.refusal) throw new Error(`the plugin refused: ${out.refusal.why} (${out.refusal.line})`);
    if (want(out)) return out;
    if (pairProc.exitCode !== null) throw new Error(`the plugin exited ${pairProc.exitCode} before ${what}`);
  }
  throw new Error(`the terminal showed no ${what} in ${Math.round(ms / 1000)} s`);
}

/**
 * What the phone shows after the link: the number, Approve, an end, or nothing yet. The AI agents tab's scanner comes
 * first and asks the agent's name after the code (the form, `ConnectAgentName`), so a form on the way is filled in with
 * `name` and continued, once.
 */
async function afterLinkScreen(name) {
  let named = false;
  for (const until = Date.now() + 120000; Date.now() < until; await sleep(1000)) {
    if (!named && (await existsTestId(d, "ConnectAgentName", 500))) {
      await typeExact(await byTestId(d, "ConnectAgentName"), name, { platform: "android" });
      await tapTestId(d, "ConnectAgentContinue", 30000);
      named = true;
      continue;
    }
    if (await existsTestId(d, "ConnectNumber", 500)) return "number";
    if (await existsTestId(d, "ConnectApprove", 500)) return "approve";
    if (await existsTestId(d, "ConnectFailure", 500)) return "failure";
  }
  return "other";
}

/**
 * AI agents → "Connect an agent", to the scanner. Which comes first depends on the way in (the scanner first on the HCP
 * lane, else the name form), so whichever shows is taken; the value says which: "scanner first" or "name form first".
 */
async function toScanner(name) {
  await returnToContacts(d).catch(() => undefined);
  await tapTestId(d, "MyAgent", 30000);
  await waitForTestId(d, "AgentList", 60000);
  await tapTestId(d, "AgentListConnect", 30000);
  for (const until = Date.now() + 120000; Date.now() < until; await sleep(1000)) {
    if (await existsTestId(d, "ConnectScan", 500)) return "scanner first";
    if (await existsTestId(d, "ConnectAgentName", 500)) {
      await typeExact(await byTestId(d, "ConnectAgentName"), name, { platform: "android" });
      await tapTestId(d, "ConnectAgentContinue", 30000);
      await waitForTestId(d, "ConnectScan", 60000);
      return "name form first";
    }
    if (await existsTestId(d, "ConnectFailure", 500)) throw new Error(`"Connect an agent" ended at once: ${(await texts()).slice(0, 6).join(" | ")}`);
  }
  throw new Error('"Connect an agent" showed neither the scanner nor the name form');
}

/** "Connect an agent" through Approve, with the plugin's `pair` in its container. Value: what happened, in words. */
async function pair() {
  const admin = await readPhoneAdmin({ repo, baseUrl: "http://127.0.0.1:8101", vtaDid: VTA_DID, adminSeedFile: join(STACK_STATE, "admin.seed") });
  if (!admin.did) throw new Error(`no granter: ${admin.error}`);
  log(`granter (the phone's administrator key at its VTA): ${admin.did}`);
  const lane = await toScanner("CI agent");
  pairProc = startPair(admin.did);
  const printed = await untilTerminal((o) => o.link, 90000, "link");
  log(`the terminal's link: ${printed.flow}`);
  await tapTestId(d, "ConnectScanPaste", 30000);
  await typeExact(await byTestId(d, "ConnectScanLink"), printed.link, { platform: "android" });
  await tapTestId(d, "ConnectScanLinkContinue", 30000);
  const after = await afterLinkScreen("CI agent");
  await shot(`pair-after-link-${after}`);
  const next = nextAfterLink(after, readPairOutput(terminal));
  if (next.action === "stop") throw new Error(next.why);
  let how = next.action === "typeNumber" ? "a number typed from the terminal" : next.note;
  if (next.action === "typeNumber") {
    await typeNumber(next.number);
    await tapTestId(d, "ConnectNumberContinue", 30000);
    await waitForTestId(d, "ConnectApprove", 90000);
  }
  await shot("pair-approve");
  await tapTestId(d, "ConnectApproveButton", 30000);
  await handleBiometricConfirmIfPresent(d, { appearWithin: CONFIRM_APPEARS_WITHIN_MS }).catch(() => undefined);
  await owner("approve the agent");
  for (const until = Date.now() + 240000; Date.now() < until; await sleep(1000)) {
    if (await existsTestId(d, "ConnectConnected", 500)) break;
    if (await existsTestId(d, "ConnectFailure", 500)) throw new Error("the phone ended the pairing after Approve");
  }
  await shot("pair-connected");
  if (!(await existsTestId(d, "ConnectConnected", 2000))) throw new Error("the phone did not reach Connected in 4 minutes");
  const done = await untilTerminal((o) => o.approved, 300000, '"Approved"');
  const exit = await pairProc.exited;
  if (exit !== 0) throw new Error(`the plugin exited ${exit} after Approved`);
  return `${lane}; ${how}; agent ${done.agentDid}`;
}

// ---- D63 ----

/** Developer options' D63 switch, from the page source: "true", "false", or "" when no Switch follows its row. */
async function d63Switch() {
  const src = await d.getPageSource();
  const at = src.indexOf("ToggleEnableD63Pairing");
  if (at < 0) return "";
  return (src.slice(at).match(/class="android\.widget\.Switch"[^>]*?checked="(true|false)"/) || [])[1] ?? "";
}

/** The switch set to `on`, read back from the switch itself; its state before and after, in words. */
async function setD63(on) {
  // The Settings tab keeps what was last open in it (seen: the join's "You're a member" screen), where Developer
  // options' row is not: that screen is closed, and the tab tapped again to come back to its first screen.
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
  await shot(`d63-switch-${on ? "on" : "off"}`);
  await returnToContacts(d).catch(() => undefined);
  return { ok: after === String(on), detail: `switch ${before || "unread"} -> ${after || "unread"}` };
}

/** The six number cells from the page source: each one's bounds, and whether all are whole and on the screen. */
function numberCells(src) {
  const width = Number((src.match(/<hierarchy[^>]*\swidth="(\d+)"/) || [])[1] ?? 0);
  const cells = [...src.matchAll(/resource-id="com\.ariesbifold:id\/ConnectNumberCell"[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/g)].map((m) => m.slice(1).map(Number));
  const widths = cells.map(([l, , r]) => r - l);
  const ok = cells.length === 6 && width > 0 && cells.every(([l, , r]) => l >= 0 && r <= width) && Math.max(...widths) - Math.min(...widths) <= 3;
  const box = (src.match(/resource-id="com\.ariesbifold:id\/ConnectNumberCells"[^>]*?bounds="(\[[^"]+)"/) || [])[1] ?? "not listed";
  return { ok, detail: `screen width ${width}; ConnectNumberCells ${box}; ${cells.length} cell(s): ${cells.map(([l, t, r, b]) => `[${l},${t}][${r},${b}]`).join(" ")}; widths ${widths.join("/")}` };
}

/** Stop a pair still running in the container for this home (a closed `docker exec` does not stop it). */
const stopPairIn = (home) => {
  try {
    inBox("sh", "-c", `for p in /proc/[0-9]*; do n=\${p#/proc/}; [ "$n" = "$$" ] && continue; tr '\\0' ' ' < $p/cmdline 2>/dev/null | grep -q -- ' pair .*${home}/notice.txt' && kill $n 2>/dev/null; done; true`);
  } catch (e) {
    log(`stopping the pair in ${home}: ${String(e.message).split("\n")[0]}`);
  }
};

/**
 * One D63 attempt: `pair --d63` in a home of its own, its link pasted into "Connect an agent". Ends with the phone's
 * screen and the terminal's lines; the plugin is stopped and the phone sent back either way. Options: `bin` (the
 * plugin binary in the container), `wrongNumber` (type a number that is not the terminal's), `lifetime` and
 * `pasteAfterMs` (a short-lived code pasted after it ran out).
 */
let d63Runs = 0;
async function d63Attempt(granterDid, { bin = "vta-agent-memory", wrongNumber = false, lifetime, pasteAfterMs = 0 } = {}) {
  d63Runs++;
  const home = `/plug/home-d63-${d63Runs}`;
  const notice = `${home}/notice.txt`;
  inBox("mkdir", "-p", home);
  let text = "";
  const args = ["pair", "--d63", "--pair-mediator", D63_MEDIATOR, "--vta-did", VTA_DID, "--granter-did", granterDid, "--name", `ci-d63-${d63Runs}`, "--notice-file", notice];
  if (lifetime) args.push("--lifetime", String(lifetime));
  const p = spawn("docker", ["exec", "-i", "-w", home, "-e", `HOME=${home}`, "-e", `XDG_CONFIG_HOME=${home}/.config`, "-e", `VTA_AGENT_MEMORY_CONFIG=${home}/config.json`, BOX, bin, ...args], { stdio: ["pipe", "pipe", "pipe"] });
  p.stdout.on("data", (c) => (text += c.toString()));
  p.stderr.on("data", (c) => (text += c.toString()));
  const out = { bin, lane: "", link: null, screen: "", asked: false, cells: null, typed: "", words: [], terminal: "", notice: "" };
  try {
    out.lane = await toScanner(`D63 agent ${d63Runs}`);
    for (const until = Date.now() + 120_000; Date.now() < until && !out.link && p.exitCode === null; await sleep(500)) {
      out.link = (text.match(/https:\/\/[^\s]+\/t#[^\s]*_type=[^\s]*\/vti\/flow\/agent-connect\/0\.2[^\s]*/) || [])[0] ?? null;
    }
    if (out.link) {
      if (pasteAfterMs) {
        log(`D63 attempt ${d63Runs}: waiting ${pasteAfterMs / 1000} s before pasting (the code's lifetime is ${lifetime} s)`);
        await sleep(pasteAfterMs);
      }
      await tapTestId(d, "ConnectScanPaste", 30000);
      await typeExact(await byTestId(d, "ConnectScanLink"), out.link, { platform: "android" });
      await tapTestId(d, "ConnectScanLinkContinue", 30000);
      out.screen = await afterLinkScreen(`D63 agent ${d63Runs}`);
      if (out.screen === "number") {
        out.asked = true;
        out.cells = numberCells(await d.getPageSource());
        await shot(`d63-${d63Runs}-number-step`);
        // The number, from the notice file the plugin writes it to (never stdout), typed as a person would.
        let number = "";
        for (const until = Date.now() + 60_000; Date.now() < until && !number; await sleep(1000)) {
          number = (inBox("sh", "-c", `cat ${notice} 2>/dev/null || true`).match(/\b(\d{3})[ -]?(\d{3})\b/) || []).slice(1).join("");
        }
        if (number) {
          out.typed = wrongNumber ? [...number].map((c) => String((Number(c) + 1) % 10)).join("") : number;
          await typeNumber(out.typed);
          await shot(`d63-${d63Runs}-number-typed`);
          await tapTestId(d, "ConnectNumberContinue", 30000);
          for (const until = Date.now() + 90_000; Date.now() < until && out.screen === "number"; await sleep(1000)) {
            if (await existsTestId(d, "ConnectApprove", 500)) out.screen = "approve";
            else if (await existsTestId(d, "ConnectFailure", 500)) out.screen = "failure";
            else if (wrongNumber && !(await existsTestId(d, "ConnectNumberContinue", 500))) out.screen = "other";
          }
          if (wrongNumber && out.screen === "number") out.screen = "number-again";
          if (out.screen === "approve") {
            await tapTestId(d, "ConnectApproveButton", 30000);
            await handleBiometricConfirmIfPresent(d, { appearWithin: CONFIRM_APPEARS_WITHIN_MS }).catch(() => undefined);
            await owner("approve the D63 agent");
            for (const until = Date.now() + 180_000; Date.now() < until; await sleep(1000)) {
              if (await existsTestId(d, "ConnectConnected", 500)) {
                out.screen = "connected";
                break;
              }
              if (await existsTestId(d, "ConnectFailure", 500)) {
                out.screen = "failure";
                break;
              }
            }
          }
        }
      }
      // Give the terminal its last lines: "Approved", or what it says of a wrong number or an expired code.
      for (const until = Date.now() + 30_000; Date.now() < until && !/^Approved\.|wasn't the number|expired/m.test(text); await sleep(1000));
    }
    out.words = (await texts()).filter((t) => t.length > 3).slice(0, 14);
    await shot(`d63-${d63Runs}-${out.screen || "no-link"}`);
  } finally {
    if (p.exitCode === null) p.kill("SIGTERM");
    stopPairIn(home);
    await sleep(1000);
    out.terminal = text;
    out.notice = inBox("sh", "-c", `cat ${notice} 2>/dev/null | sed -E 's/[0-9]{3}[ -]?[0-9]{3}/<number>/g' || true`).trim();
    writeFileSync(join(RUN, `d63-${d63Runs}-terminal.txt`), text);
    if (await existsTestId(d, "ConnectFailureClose", 1000)) await tapTestId(d, "ConnectFailureClose", 5000).catch(() => undefined);
    if (await existsTestId(d, "ConnectNumberCancel", 1000)) await tapTestId(d, "ConnectNumberCancel", 5000).catch(() => undefined);
    await returnToContacts(d).catch(() => undefined);
  }
  return out;
}
/** The plugin's "A message was dropped (…)" lines in an attempt's terminal, and whether the phone showed its offline banner. */
const d63Signals = (o) => {
  const dropped = (o.terminal.match(/^A message was dropped \(.*$/gm) || []).map((l) => l.replace(/^A message was dropped \((.*)\); nothing was spent\.$/, "$1"));
  const banner = o.words.some((t) => t.includes("No internet connection"));
  return { dropped, banner, words: `dropped ${dropped.length} (${[...new Set(dropped)].join(", ").slice(0, 160)}); "No internet connection" banner: ${banner ? "shown" : "not shown"}` };
};
const d63Words = (o) => `Connect: ${o.lane || "not reached"}; signals: ${d63Signals(o).words}; phone: ${o.screen || "(no link to paste)"} ${JSON.stringify(o.words).slice(0, 200)}; terminal: ${o.terminal.trim().split("\n").slice(-3).join(" | ").slice(0, 300)}`;

try {
  await ensureAppium();
  d = await createSession("android");
  log(`phone ${UDID}; plugin container ${BOX}; turns in ${TURNS}`);
  log(`JS: ${await jsLoaded()}`);

  await completeOnboarding(d, { firstName: "Alice", lastName: "Anderson" });
  await shot("onboarded");
  await rows.row("setup-onboarded", () => ({ ok: true, detail: "onboarded" }));
  adb("shell", "locksettings", "set-pin", PIN);
  adb("shell", "svc", "power", "stayon", "true");
  await sleep(8000);

  await toMyVta();
  let door;
  for (const key of ADD_DOORS) if (!door && (await existsTestId(d, key, 1500))) door = key;
  if (!door) await agents.add(d, { owner });
  const linked = await agents.linkTo(d, {
    did: VTA_DID,
    slug: "vta-a",
    grant: async (temp) => {
      log(`granting the temporary key ${temp}`);
      stack("grant", "a", temp);
    },
    owner,
  });
  await shot("linked");
  await rows.row("setup-linked", () => ({ ok: true, detail: linked?.path ?? "linked" }));

  let approved = "";
  const approver = new Promise((r) => {
    execFile("node", [STACK, "approve", "1", "600"], { encoding: "utf8", timeout: 700_000 }, (err, out, errOut) => {
      approved = `${out}${err ? `\nexit ${err.code}: ${String(errOut).trim().split("\n").slice(-3).join(" | ")}` : ""}`;
      r();
    });
  });
  await returnToContacts(d).catch(() => undefined);
  await joinPage.openCommunity(d, { did: VTC_DID, name: "CI community", via: "paste" });
  await joinPage.ask(d, { owner, tag: "join" });
  let member = false;
  for (const until = Date.now() + 600_000; Date.now() < until && !member; await sleep(5000)) {
    if (await existsTestId(d, "JoinMemberCheck", 2000)) member = true;
    else if (await existsTestId(d, "JoinCheckAgain", 1000)) await tapTestId(d, "JoinCheckAgain", 5000).catch(() => undefined);
  }
  await approver;
  await shot("joined");
  await rows.row("setup-joined", () => ({ ok: member, detail: `${member ? "member" : "not a member in 10 min"}; ${approved.trim().replace(/\n/g, " | ").slice(0, 300)}` }));
  if (!member) throw new Error("joining failed");

  // D63: the control (switch off) first, then the claim (switch on). The switch stays on for today's pairing below.
  if (D63) {
    const admin = await readPhoneAdmin({ repo, baseUrl: "http://127.0.0.1:8101", vtaDid: VTA_DID, adminSeedFile: join(STACK_STATE, "admin.seed") });
    if (!admin.did) throw new Error(`no granter: ${admin.error}`);
    const off = await setD63(false);
    log(`D63 control: ${off.detail}`);
    const ctl = await d63Attempt(admin.did);
    // The control counts only when it ran as designed: the switch read off, a 0.2 link pasted, and the phone's refusal
    // (Connect's end screen). Anything else is a broken control, reported as a PASS row so the verdict fails.
    const refused = off.ok && Boolean(ctl.link) && ctl.screen === "failure";
    const paired = ["number", "approve", "connected"].includes(ctl.screen);
    await rows.row("d63-switch-off", () => ({
      ok: !refused,
      detail: refused
        ? `refused: ${off.detail}; ${d63Words(ctl)}`
        : `BROKEN CONTROL (${paired ? "the phone went on to pair" : !off.ok ? "the switch was not read off" : !ctl.link ? "no 0.2 link to paste" : `the phone showed ${ctl.screen || "nothing"}, not its refusal`}): ${off.detail}; ${d63Words(ctl)}`,
    }));
    const on = await setD63(true);
    await rows.row("d63-switch-on", () => on);
    await rows.row("d63-mailbox-addresses", () => mailboxAddresses());

    // The claim, with fork.19 (the plugin this app pins).
    const real = await d63Attempt(admin.did);
    for (const [k, o] of [["off", ctl], ["on", real]]) log(`D63 signals, switch ${k}: ${d63Signals(o).words}`);
    await rows.row("d63-link", () => ({ ok: Boolean(real.link), detail: real.link ? `a 0.2 link (${real.link.length} characters)` : `no 0.2 link within 120 s; ${d63Words(real)}` }));
    await rows.row("d63-number-asked", () => ({ ok: real.asked, detail: d63Words(real) }));
    await rows.row("d63-cells-fit", () => (real.cells ? real.cells : { ok: false, detail: "no number step to read" }));
    await rows.row("d63-paired", () => ({ ok: real.screen === "connected" && /^Approved\./m.test(real.terminal), detail: `${d63Words(real)}; notice file: ${real.notice.slice(0, 200)}` }));

    if (D63_EXTRAS) {
    // A wrong number: nothing may connect, on the phone or at the terminal.
    const wrong = await d63Attempt(admin.did, { wrongNumber: true });
    await rows.row("d63-wrong-number", () => ({
      ok: wrong.asked && wrong.screen !== "connected" && /wasn't the number\. Nothing was connected/.test(wrong.terminal) && !/^Approved\./m.test(wrong.terminal),
      detail: `typed ${wrong.typed ? "a number that is not the terminal's" : "nothing"}; ${d63Words(wrong)}`,
    }));

    // An expired code: a 30 s code pasted after 45 s: nothing may connect.
    const expired = await d63Attempt(admin.did, { lifetime: 30, pasteAfterMs: 45_000 });
    await rows.row("d63-expired", () => ({
      ok: Boolean(expired.link) && !expired.asked && expired.screen !== "connected" && !/^Approved\./m.test(expired.terminal),
      detail: `${expired.link ? "a 30 s code, pasted after 45 s" : "no code"}; ${d63Words(expired)}`,
    }));
    }

    // The claim again, with the plugin built from integration (PLUGIN_INTEG_BIN, when the job built one).
    if (!D63_INTEG) log("D63: the integration plugin's pairing is left out (D63_INTEG=0)");
    else if (INTEG_BIN) {
      const integ = await d63Attempt(admin.did, { bin: INTEG_BIN });
      await rows.row("d63-paired-integ", () => ({ ok: integ.screen === "connected" && /^Approved\./m.test(integ.terminal), detail: `${INTEG_LABEL}; ${d63Words(integ)}; notice file: ${integ.notice.slice(0, 200)}` }));
    } else {
      await rows.row("d63-paired-integ", () => ({ ok: false, detail: `no integration build: ${INTEG_LABEL}` }));
    }

    // What response.url held for the phone's mailbox reads, from the job's one-line instrument (logcat).
    await rows.row("d63-mailbox-read-url", () => mailboxReadUrls());
  }

  // Pairing.
  let paired = "";
  try {
    paired = await pair();
  } catch (e) {
    paired = `FAILED: ${e.message}`;
    await shot("pair-end");
  } finally {
    if (pairProc && pairProc.exitCode === null) pairProc.kill("SIGTERM");
    writeFileSync(join(RUN, "pair-terminal.txt"), terminal);
  }
  await rows.row("paired", () => ({ ok: !paired.startsWith("FAILED"), detail: paired }));
  if (paired.startsWith("FAILED")) throw new Error("pairing failed");

  // The daemon, with the stub as its turn.
  const first = startDaemon();
  await sleep(15000);
  const introduced = existsSync(join(PLUG, "home", "connect-introduction.json")) || existsSync(join(PLUG, "home", ".config", "vta-agent-memory", "connect-introduction.json"));
  await rows.row("daemon-started", () => ({ ok: daemonAlive(), detail: `run ${first}, pid ${daemonPid()}; the phone's introduction kept: ${introduced ? "yes" : "not yet"}; its log so far: ${daemonLog(first).trim().split("\n").slice(-3).join(" | ").slice(0, 300)}` }));

  const stamp = Date.now().toString(36);
  const M = { live: `ci live ${stamp}`, stopped: `ci while stopped ${stamp}`, control: `ci control ${stamp}` };

  await openAgentChat();
  await shot("chat-open");
  await sendChat(M.live);
  const live = await untilTurn(M.live, 180_000);
  await rows.row("chat-live", () => ({ ok: live.length > 0, detail: live.length ? turnSays(M.live) : "no turn had it within 180 s" }));
  const liveReply = await chatShows(`Stub turn ${turns().length}`, 90_000);
  await shot("chat-live-reply");
  await rows.row("chat-live-reply", () => ({ ok: liveReply, detail: liveReply ? "the stub's answer shows in the chat" : "no stub answer in the chat within 90 s" }));

  // Stopped, a message sent, held, then started.
  const stopped = await stopDaemon();
  await rows.row("daemon-stopped", () => ({ ok: !daemonAlive(), detail: stopped }));
  await sendChat(M.stopped).then((s) => rows.row("sent-while-stopped", () => ({ ok: true, detail: s }))).catch((e) => rows.row("sent-while-stopped", () => ({ ok: false, detail: e.message })));
  await shot("sent-while-stopped");
  await sleep(60_000);
  await rows.row("held-while-stopped", () => ({ ok: turnsWith(M.stopped).length === 0 && !daemonAlive(), detail: `${turnsWith(M.stopped).length} turn(s) with it after 60 s stopped` }));
  const second = startDaemon();
  const onStart = await untilTurn(M.stopped, 180_000);
  await rows.row("delivered-on-start", () => ({ ok: onStart.length > 0, detail: onStart.length ? `after the start (daemon run ${second}): ${turnSays(M.stopped)}` : `no turn had it within 180 s of the start; the daemon's log: ${daemonLog(second).trim().split("\n").slice(-4).join(" | ").slice(0, 400)}` }));
  await sleep(20_000);
  await rows.row("delivered-once", () => ({ ok: turnsWith(M.stopped).length === 1, detail: `${turnsWith(M.stopped).length} turn(s) with it` }));
  await chatShows(`Stub turn ${turns().length}`, 60_000);
  await shot("delivered-on-start");

  // The control: stopped, a message sent, and the daemon left stopped.
  const stoppedAgain = await stopDaemon();
  log(`stopped again: ${stoppedAgain}`);
  await sendChat(M.control).catch((e) => log(`control send: ${e.message}`));
  await sleep(CONTROL_WAIT_MS);
  await rows.row("control-not-started", () => ({ ok: turnsWith(M.control).length > 0, detail: `${turnsWith(M.control).length} turn(s) with it after ${CONTROL_WAIT_MS / 1000} s with the daemon stopped (daemon ${daemonAlive() ? "up" : "down"})` }));
  const third = startDaemon();
  const late = await untilTurn(M.control, 180_000);
  await rows.row("control-late-start", () => ({ ok: late.length > 0, detail: late.length ? `once started (daemon run ${third}): ${turnSays(M.control)}` : "no turn had it within 180 s of the start" }));
  await shot("end");
  for (const n of [1, 2, 3]) {
    const flush = daemonLog(n).split("\n").filter((l) => /flushing stale queued/i.test(l)).length;
    log(`daemon run ${n}: ${daemonLog(n).split("\n").length} log line(s), ${flush} "flushing stale queued" line(s)`);
  }
} catch (e) {
  rows.fatal(e);
} finally {
  rows.summary();
  process.exitCode = rows.exitCode();
  await stopDaemon().catch(() => undefined);
  if (d) await d.deleteSession().catch(() => undefined);
  stopAppium();
}
