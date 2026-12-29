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
 * CONTROL_WAIT_S, E2E_RUN_DIR.
 */
import "../lib/cli-guard.js";
import { execFile, execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { byTestId, createSession, ensureAppium, existsTestId, scrollToTestId, sleep, stopAppium, tapTestId, waitForTestId } from "../lib/driver.js";
import { completeOnboarding, handleBiometricConfirmIfPresent, CONFIRM_APPEARS_WITHIN_MS, openMyVta, returnToContacts } from "../lib/flows.js";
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

/** AI agents → the agent's row → its details → Message: the agent's chat. */
async function openAgentChat() {
  await returnToContacts(d).catch(() => undefined);
  await tapTestId(d, "MyAgent", 30000);
  await waitForTestId(d, "AgentList", 60000);
  await tapTestId(d, "AgentRowOpen", 30000);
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

/** AI agents → "Connect an agent", to the scanner; a name form first (an older order) is filled in with `name`. */
async function toScanner(name) {
  await returnToContacts(d).catch(() => undefined);
  await tapTestId(d, "MyAgent", 30000);
  await waitForTestId(d, "AgentList", 60000);
  await tapTestId(d, "AgentListConnect", 30000);
  for (const until = Date.now() + 120000; Date.now() < until; await sleep(1000)) {
    if (await existsTestId(d, "ConnectScan", 500)) return;
    if (await existsTestId(d, "ConnectAgentName", 500)) {
      await typeExact(await byTestId(d, "ConnectAgentName"), name, { platform: "android" });
      await tapTestId(d, "ConnectAgentContinue", 30000);
      await waitForTestId(d, "ConnectScan", 60000);
      return;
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
  await toScanner("CI agent");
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
    await typeExact(await byTestId(d, "ConnectNumberField"), next.number, { platform: "android" });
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
  return `${how}; agent ${done.agentDid}`;
}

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
