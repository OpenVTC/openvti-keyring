#!/usr/bin/env node
/**
 * Three phone checks on one emulator, each with a control (e2e/cloud/hcp-android.sh runs it, on the stack e2e/cloud/vta/
 * brings up with an [hcp] section on phone A's VTA). The phone onboards, sets a screen-lock PIN, links its VTA, joins
 * the community (an agent pairing needs the persona that gives) and becomes its VTA's HCP Management Client. The plugin
 * (PLUGIN_NEW; PLUGIN_OLD for one control) runs in a container on the stack's network, as a terminal or a site's server
 * would run it.
 *
 * The system's owner prompt is a secure window: screencap and UiAutomator2 show nothing of it. Each prompt is read off
 * the emulator's own screenshot (`adb emu screenrecord screenshot`) with tesseract (TOOLS_IMAGE), beside a
 * `uiautomator dump` of the screen; both are kept under run/prompts/<name>/.
 *
 * Parts (PARTS, a comma list; default all three):
 *   prompts  pair an agent (the plugin's `pair`), then read the prompt's title on Approve, on "How long?" › 1 day
 *            (Extend) and on "Until you revoke it" (Keep). The Extend and Keep prompts are cancelled: only their titles
 *            are under test. Rows prompt-approve, prompt-extend, prompt-keep; prompt-hcp-approve is read in `reask`.
 *            Controls: prompt-extend-old-title (the Extend prompt read for Approve's words, which it showed before)
 *            and prompt-none (a screen with no prompt read for Extend's title) must FAIL.
 *   reask    a site connects by one scan (`hcp connect --await-vta --label … --identity-store`), the person approves,
 *            then the site asks again naming the VTA (`hcp connect --vta-did … --identity-store`, the same folder), and
 *            the phone opens that request from Requests. Rows reask-first-connect, reask-same-key (the CLI connected
 *            as the same key both times), reask-named (Requests and the approve screen show the site's name, not
 *            "Someone asks…" or "Unnamed reader"). The second ask is declined. Control: the same with PLUGIN_OLD
 *            (old-reask-*), from before the plugin kept the one-scan key for the VTA: old-reask-same-key and
 *            old-reask-named must FAIL, the latter on "Unnamed reader".
 *   expiry   a site asks by naming the VTA; the phone takes its link, a name and the number, and the site goes away.
 *            Approve; the prompt stays up until the request has run out (5 min from the ask, and 45 s more), then the
 *            check fails: the PIN is accepted, but the app is paused (SIGSTOP) for 8 s first, so it reads its
 *            owner-confirm key after the key's 5-second window and the keystore refuses it, as the lab saw on cold boots.
 *            Rows expiry-check-failed (the keystore's refusal in the app's log after the PIN) and expiry-one-error
 *            (exactly one error on screen, the expired code). Control: the approve screens reverted to before their
 *            one-check fix in the JS (`git apply -R` of FIX_COMMIT's own diff under packages/core/src, tests left out;
 *            Metro serves it, the app restarts): old-expiry-check-failed PASS, old-expiry-one-error must FAIL with
 *            "2 errors".
 *
 * Environment: VTA_A_DID, VTC_DID, MEDIATOR_DID, UDID_A, OWNER_PIN, PLUGIN_NEW, PLUGIN_OLD, TOOLS_IMAGE, CA_BUNDLE,
 * STACK_NET, LOGCAT_FILE, PARTS, E2E_RUN_DIR, and the harness's (ANDROID_APK, ANDROID_AVD, APPIUM_PORT).
 */
import "../lib/cli-guard.js";
import { execFileSync, spawn } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, openSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { byTestId, createSession, ensureAppium, existsTestId, scrollToTestId, sleep, stopAppium, tapTestId, waitForTestId } from "../lib/driver.js";
import { completeOnboarding, handleBiometricConfirmIfPresent, CONFIRM_APPEARS_WITHIN_MS, openMyVta, restartApp, returnToContacts, unlockIfLocked } from "../lib/flows.js";
import { APP_ID } from "../lib/config.js";
import { ADD_DOORS, agents, answerOwnerCheck } from "../lib/pages/agents.js";
import { join as joinPage } from "../lib/pages/join.js";
import { typeExact } from "../lib/typeExact.js";
import { createRows } from "../lib/rows.js";
import { authWindowIn } from "../lab-agent-connect/lib/fingerprint.mjs";
import { plain, readHcpEvents, readHcpStderr } from "../lab-agent-connect/lib/hcpCli.mjs";
import { nextAfterLink, readPairOutput } from "../lab-agent-connect/lib/pairOutput.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(here, "..", "..");
const STACK = join(here, "vta", "stack.mjs");
const need = (k) => process.env[k] || (() => { throw new Error(`${k} is not set`); })();
const VTA_A = need("VTA_A_DID");
const VTC_DID = need("VTC_DID");
const MEDIATOR_DID = need("MEDIATOR_DID");
const UDID = need("UDID_A");
const PIN = process.env.OWNER_PIN || "1111";
const PLUGIN_NEW = need("PLUGIN_NEW");
const PLUGIN_OLD = need("PLUGIN_OLD");
const TOOLS = need("TOOLS_IMAGE");
const BUNDLE = need("CA_BUNDLE");
const NET = need("STACK_NET");
const LOGCAT = process.env.LOGCAT_FILE || "";
const PARTS = new Set((process.env.PARTS || "prompts,reask,expiry").split(",").map((s) => s.trim()).filter(Boolean));
/** The approve screens' one-check fix (#52's merge): its own diff under packages/core/src is what the control reverts. */
const FIX_COMMIT = process.env.FIX_COMMIT || "39b4600104b8e61a6a947f9f8b7b4235aa2e52d4";
const RUN = process.env.E2E_RUN_DIR || join(here, "..", ".hcp-proofs");
mkdirSync(RUN, { recursive: true });
const AGENT = "Lab agent";
const SITE = "Reading site";
const OLD_SITE = "Old plugin site";
const NAMES = ["mediator", "vta", "vta-a", "vta-b", "vtc", "dids"].map((n) => `${n}.ci.keyring.test`);
const PROXY_IP = "192.88.99.10";
const HCP_CONFIG = "/home/agent/.config/vta-agent-memory/config.json";

const rows = createRows({ label: "hcp-proofs" });
const t0 = Date.now();
const log = (m) => console.log(`[hcp-proofs] +${Math.round((Date.now() - t0) / 1000)}s ${m}`);
const stack = (...args) => execFileSync("node", [STACK, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], timeout: 600_000 });
const adb = (...args) => execFileSync("adb", ["-s", UDID, ...args], { encoding: "utf8", timeout: 60_000 });
let d;

async function shot(label) {
  const base = join(RUN, `${String(Math.round((Date.now() - t0) / 1000)).padStart(5, "0")}-${label}`);
  try {
    writeFileSync(`${base}.png`, Buffer.from(await d.takeScreenshot(), "base64"));
    writeFileSync(`${base}.xml`, await d.getPageSource());
    return `${base}.png`;
  } catch (e) {
    log(`no screenshot for ${label}: ${e.message}`);
    return null;
  }
}

const decode = (s) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#10;/g, " ");
/** Every text on the page (Android's `text` and `content-desc`), decoded. */
async function texts() {
  const src = await d.getPageSource().catch(() => "");
  return [...src.matchAll(/ (?:text|content-desc)="([^"]+)"/g)].map((m) => decode(m[1]));
}

async function firstOf(keys, ms) {
  for (const until = Date.now() + ms; Date.now() < until; await sleep(500)) for (const k of keys) if (await existsTestId(d, k, 300)) return k;
  return null;
}

async function typeInto(key, text) {
  await waitForTestId(d, key, 30000);
  return typeExact(byTestId(d, key), text, { platform: "android" });
}

// ------------------------------------------------------------------------------------------------ the plugin's CLI

let seq = 0;
/**
 * The plugin in a container on the stack's network, as a terminal would run it: the stack's names to its proxy, the
 * job's CA trusted, its home (and an identity store, when given) a folder of the run. `config` is the plugin's config
 * path inside (VTA_AGENT_MEMORY_CONFIG).
 */
function plugin(bin, args, { home, ids, config = HCP_CONFIG, label }) {
  const name = `civta-plugin-${++seq}`;
  mkdirSync(home, { recursive: true });
  if (ids) mkdirSync(ids, { recursive: true });
  const argv = ["run", "--rm", "-i", "--name", name, "--network", NET, ...NAMES.flatMap((n) => ["--add-host", `${n}:${PROXY_IP}`]),
    "-v", `${bin}:/usr/local/bin/vta-agent-memory:ro`, "-v", `${home}:/home/agent`, ...(ids ? ["-v", `${ids}:/ids`] : []),
    "-v", `${BUNDLE}:/etc/ssl/certs/ca-certificates.crt:ro`,
    "-e", "HOME=/home/agent", "-e", "XDG_CONFIG_HOME=/home/agent/.config", "-e", "VTI_SECURE_STORE=file", "-e", `VTA_AGENT_MEMORY_CONFIG=${config}`,
    "-e", "SSL_CERT_FILE=/etc/ssl/certs/ca-certificates.crt", "-e", "RUST_LOG=info", "-e", "NO_COLOR=1",
    "-w", "/home/agent", TOOLS, "vta-agent-memory", ...args];
  log(`${label}: $ vta-agent-memory ${args.join(" ")}  (${bin.split("/").slice(-2, -1)[0]}, container ${name})`);
  const p = spawn("docker", argv, { stdio: ["pipe", "pipe", "pipe"] });
  const outFile = join(RUN, `plugin-${label}.stdout`);
  const errFile = join(RUN, `plugin-${label}.stderr`);
  writeFileSync(outFile, "");
  writeFileSync(errFile, "");
  const h = { name, label, out: "", err: "", exit: null };
  p.stdout.on("data", (c) => ((h.out += c), appendFileSync(outFile, c)));
  p.stderr.on("data", (c) => ((h.err += c), appendFileSync(errFile, c)));
  p.stdin.on("error", () => undefined);
  p.on("close", (code) => {
    h.exit = code ?? 1;
    log(`${label}: the plugin exited ${h.exit}`);
  });
  const eventsFile = join(home, ".config", "vta-agent-memory", "hcp-events.jsonl");
  h.events = () => (existsSync(eventsFile) ? readHcpEvents(readFileSync(eventsFile, "utf8")) : []);
  h.view = () => ({ stderr: readHcpStderr(h.err), events: h.events(), pair: readPairOutput(plain(h.out + h.err)), text: plain(h.out + h.err), exit: h.exit });
  h.write = (s) => p.stdin.write(s);
  h.until = async (test, ms, what) => {
    for (const until = Date.now() + ms; ; await sleep(500)) {
      const v = h.view();
      if (test(v)) return v;
      if (h.exit !== null) throw new Error(`${label}: the plugin exited ${h.exit} before ${what}: ${v.text.trim().split("\n").slice(-3).join(" | ").slice(0, 400)}`);
      if (Date.now() >= until) throw new Error(`${label}: no ${what} in ${Math.round(ms / 1000)} s`);
    }
  };
  h.stop = async () => {
    try {
      p.stdin.end();
    } catch {
      /* closed */
    }
    for (let i = 0; i < 20 && h.exit === null; i++) await sleep(250);
    if (h.exit === null) execFileSync("docker", ["rm", "-f", name], { stdio: "ignore" });
    for (let i = 0; i < 20 && h.exit === null; i++) await sleep(250);
    if (existsSync(eventsFile)) writeFileSync(join(RUN, `plugin-${label}.events.jsonl`), readFileSync(eventsFile, "utf8"));
  };
  return h;
}

/** The number to type: the CLI's stderr, else its latest `link-shown` event. */
const numberOf = (v) => v.stderr.matchNumber ?? [...v.events].reverse().find((e) => e.kind === "link-shown" && e.detail?.matchNumber)?.detail.matchNumber ?? null;
/** The key the CLI connected as (its `connected` event's `vid`). */
const vidOf = (v) => v.events.find((e) => e.kind === "connected")?.detail?.vid ?? null;

// ------------------------------------------------------------------------------------------------ the system prompt

const promptWin = () => authWindowIn(adb("shell", "dumpsys", "window", "windows"));
async function waitPrompt(ms) {
  for (const until = Date.now() + ms; Date.now() < until; await sleep(500)) if (promptWin()) return true;
  return false;
}

/**
 * The screen as the emulator itself draws it (the secure prompt included), its text read by tesseract, and a
 * uiautomator dump of the same moment. `{ dir, png, ocr, dump }`.
 */
async function capture(name) {
  const dir = join(RUN, "prompts", name);
  mkdirSync(dir, { recursive: true });
  await sleep(1500); // the prompt animates in
  try {
    execFileSync("adb", ["-s", UDID, "emu", "screenrecord", "screenshot", dir], { encoding: "utf8", timeout: 30_000 });
  } catch (e) {
    log(`${name}: the emulator's screenshot: ${e.message.split("\n")[0]}`);
  }
  await sleep(500);
  const png = readdirSync(dir).find((f) => f.endsWith(".png")) ?? null;
  let dump = "";
  try {
    adb("shell", "uiautomator", "dump", "/sdcard/prompt-dump.xml");
    adb("pull", "/sdcard/prompt-dump.xml", join(dir, "uiautomator.xml"));
    const xml = readFileSync(join(dir, "uiautomator.xml"), "utf8");
    dump = [...xml.matchAll(/ (?:text|content-desc)="([^"]+)"/g)].map((m) => decode(m[1])).join("\n");
  } catch (e) {
    log(`${name}: uiautomator dump: ${e.message.split("\n")[0]}`);
  }
  let ocr = "";
  if (png)
    try {
      ocr = execFileSync("docker", ["run", "--rm", "-v", `${dir}:/x`, TOOLS, "tesseract", `/x/${png}`, "stdout"], { encoding: "utf8", timeout: 180_000, stdio: ["ignore", "pipe", "ignore"] });
    } catch (e) {
      log(`${name}: tesseract: ${e.message.split("\n")[0]}`);
    }
  writeFileSync(join(dir, "ocr.txt"), ocr);
  writeFileSync(join(dir, "dump.txt"), dump);
  log(`${name}: prompt ${png ? `captured (${png})` : "NOT captured"}; read: ${JSON.stringify(ocr.replace(/\s+/g, " ").trim().slice(0, 200))}`);
  return { dir, png, ocr, dump };
}

const norm = (s) => String(s ?? "").replace(/[“”„«»″]/g, '"').replace(/[‘’`]/g, "'").replace(/\s+/g, " ").toLowerCase();
/** The words of a title, in order and close together (OCR keeps the words; quotes and line breaks may vary). */
function hasTitle(text, words) {
  const t = norm(text);
  for (let from = t.indexOf(words[0].toLowerCase()); from >= 0; from = t.indexOf(words[0].toLowerCase(), from + 1)) {
    let at = from + words[0].length;
    let ok = true;
    for (const w of words.slice(1)) {
      const i = t.indexOf(w.toLowerCase(), at);
      if (i < 0 || i - at > 12) {
        ok = false;
        break;
      }
      at = i + w.length;
    }
    if (ok) return true;
  }
  return false;
}
const TITLE = {
  approve: (name) => ["connect", name, "?"],
  extend: (name) => ["extend", name, "?"],
  keep: (name) => ["keep", name, "connected until you revoke it"],
};
const titleRow = (c, words, what) => {
  const seen = c ? hasTitle(`${c.ocr}\n${c.dump}`, words) : false;
  return {
    ok: seen,
    detail: `${what}: ${seen ? "shows" : "does NOT show"} ${JSON.stringify(words.join(" "))}; read ${JSON.stringify(norm(c?.ocr ?? "").trim().slice(0, 240))} (${c?.dir ?? "no capture"})`,
  };
};

/** Cancel the prompt: Back, which first closes the PIN keyboard, so up to three, until the prompt has gone. */
async function cancelPrompt() {
  for (let i = 0; i < 3 && promptWin(); i++) {
    adb("shell", "input", "keyevent", "4");
    await sleep(2000);
  }
  return !promptWin();
}

/** The device PIN into the prompt, as a person types it. */
async function answerPin() {
  adb("shell", "input", "text", PIN);
  adb("shell", "input", "keyevent", "66");
  await sleep(2500);
}

// ------------------------------------------------------------------------------------------------ the phone

/** The app's JS from Metro (as vta-names.mjs): a first ask on a cold emulator can time out on 10.0.2.2:8081. */
async function jsLoaded() {
  for (let attempt = 0; attempt <= 3; attempt++) {
    for (const until = Date.now() + 60_000; Date.now() < until; await sleep(2000)) {
      const page = await d.getPageSource().catch(() => "");
      if (/Unable to load script/.test(page)) break;
      if (/resource-id="com\.ariesbifold:id\//.test(page)) return attempt ? `loaded after ${attempt} restart(s) on localhost:8081` : "loaded";
    }
    if (attempt === 3) break;
    log(`the JS bundle did not load; pointing the dev host at localhost:8081 and restarting (${attempt + 1}/3)`);
    adb("reverse", "tcp:8081", "tcp:8081");
    const prefs = `<?xml version='1.0' encoding='utf-8' standalone='yes' ?>\n<map>\n    <string name="debug_http_host">localhost:8081</string>\n</map>\n`;
    await d.terminateApp(APP_ID).catch(() => undefined);
    const local = join(RUN, "prefs.xml");
    writeFileSync(local, prefs);
    adb("push", local, "/data/local/tmp/e2e-dev-host-prefs.xml");
    adb("shell", "run-as", APP_ID, "mkdir", "-p", "shared_prefs");
    adb("shell", "run-as", APP_ID, "cp", "/data/local/tmp/e2e-dev-host-prefs.xml", `shared_prefs/${APP_ID}_preferences.xml`);
    await d.activateApp(APP_ID);
  }
  throw new Error("the app's JS did not load from Metro");
}

const owner = (tag) => answerOwnerCheck(d, tag, { pin: PIN, adb });

async function toMyVta() {
  await returnToContacts(d).catch(() => undefined);
  await tapTestId(d, "Settings", 30000);
  await scrollToTestId(d, "MyVtaRow", 8, { direction: "up" }).catch(() => undefined);
  await openMyVta(d, 30000);
}

/**
 * Back to a known screen after a part that stopped part-way, so the next part starts clean: any prompt or system dialog
 * gone, then the app started again and unlocked. Says what it found.
 */
async function recover(why) {
  log(`recover (${why}): ${(await texts()).slice(0, 8).join(" | ").slice(0, 300)}`);
  await shot("recover");
  await cancelPrompt();
  const wait = await d.$$('//*[@resource-id="android:id/aerr_wait"]').catch(() => []);
  if (wait.length) await wait[0].click().catch(() => undefined);
  const ok = await d.$$('//*[@resource-id="android:id/button1"]').catch(() => []);
  if (ok.length) await ok[0].click().catch(() => undefined);
  await restartApp(d).catch(() => undefined);
  await waitForTestId(d, "EnterPIN", 60000).catch(() => undefined);
  await unlockIfLocked(d).catch(() => undefined);
  await waitForTestId(d, "Contacts", 120000).catch(() => undefined);
}

/** The approve screen's Approve, scrolled to when the screen is taller than the window. */
async function tapApprove() {
  // The number step's keyboard can stay up over Approve: Back closes only the keyboard while it shows.
  if (await d.isKeyboardShown().catch(() => false)) {
    adb("shell", "input", "keyevent", "4");
    await sleep(1500);
  }
  if (!(await existsTestId(d, "HcpApproveButton", 5000))) await scrollToTestId(d, "HcpApproveButton", 6, { from: 0.7 }).catch(() => undefined);
  await tapTestId(d, "HcpApproveButton", 30000);
}

/** The AI agents tab's Connect; resolves to the first screen it shows. */
async function toConnect() {
  if (promptWin() && !(await cancelPrompt())) log("an owner prompt left up would not go");
  await returnToContacts(d).catch(() => undefined);
  if (!(await existsTestId(d, "MyAgent", 5000))) await recover("no tab bar before Connect");
  await tapTestId(d, "MyAgent", 30000);
  await tapTestId(d, "AgentListConnect", 60000);
  return firstOf(["ConnectScan", "ConnectAgentName", "AgentNoPersona", "AgentNoVta", "AgentPersonasUnread"], 120000);
}

async function pasteLink(link) {
  await tapTestId(d, "ConnectScanPaste", 30000);
  await typeInto("ConnectScanLink", link);
  await tapTestId(d, "ConnectScanLinkContinue", 30000);
}

/** The number step: its first cell focuses the hidden field, and the digits go in as key events (hcpAndroid.mjs). */
async function typeNumber(number) {
  if (!/^\d{4,8}$/.test(String(number))) throw new Error(`not a number to type: ${number}`);
  if (await existsTestId(d, "ConnectNumberCell", 3000)) {
    await tapTestId(d, "ConnectNumberCell", 10000);
    await sleep(500);
    adb("shell", "input", "text", String(number));
  } else await typeInto("ConnectNumberField", String(number));
  await sleep(800);
  await tapTestId(d, "ConnectNumberContinue", 30000);
}

/** Any further owner prompts (a first store of the confirm key can raise one before the read), answered with the PIN. */
async function answerMorePrompts(ms = 6000) {
  let n = 0;
  while (n < 3 && (await waitPrompt(ms))) {
    await sleep(1000);
    await answerPin();
    n++;
  }
  return n;
}

// ------------------------------------------------------------------------------------------------ setup

async function setup() {
  await ensureAppium();
  d = await createSession("android");
  rows.setDriver(d);
  log(`JS: ${await jsLoaded()}`);
  await completeOnboarding(d, { firstName: "Alice", lastName: "Anderson" });
  await shot("onboarded");
  await rows.row("setup-onboarded", () => ({ ok: true, detail: "onboarded" }));
  // The owner check needs a screen lock: a PIN, after onboarding (the app's own PIN is separate).
  adb("shell", "locksettings", "set-pin", PIN);
  adb("shell", "svc", "power", "stayon", "true");
  await sleep(8000);

  await toMyVta();
  let door;
  for (const key of ADD_DOORS) if (!door && (await existsTestId(d, key, 1500))) door = key;
  if (!door) await agents.add(d, { owner });
  const got = await agents.linkTo(d, { did: VTA_A, slug: "vta-a", grant: async (temp) => (log(`granting the temporary key ${temp}`), stack("grant", "a", temp)), owner });
  await shot("linked");
  await rows.row("setup-linked", () => ({ ok: true, detail: got?.path ?? "linked" }));

  let approved = "";
  const approver = new Promise((done) =>
    import("node:child_process").then(({ execFile }) =>
      execFile("node", [STACK, "approve", "1", "600"], { encoding: "utf8", timeout: 700_000 }, (err, out, errOut) => {
        approved = `${out}${err ? `\nexit ${err.code}: ${String(errOut).trim().split("\n").slice(-3).join(" | ")}` : ""}`;
        done();
      }),
    ),
  );
  await returnToContacts(d).catch(() => undefined);
  await joinPage.openCommunity(d, { did: VTC_DID, name: "CI community", via: "paste" });
  await joinPage.ask(d, { owner, tag: "join" });
  let member = false;
  for (const until = Date.now() + 600_000; Date.now() < until && !member; await sleep(10000)) {
    if (await existsTestId(d, "JoinMemberCheck", 2000)) member = true;
    else if (await existsTestId(d, "JoinCheckAgain", 1000)) await tapTestId(d, "JoinCheckAgain", 5000).catch(() => undefined);
  }
  await approver;
  await shot("joined");
  await rows.row("setup-joined", () => ({ ok: member, detail: `${member ? "member" : "not a member in 10 min"}; ${approved.trim().replace(/\n/g, " | ").slice(0, 300)}` }));
  if (!member) throw new Error("joining failed");

  const managed = stack("hcp-manage", "a");
  const mc = (managed.match(/^MANAGEMENT_CLIENT (\S+)/m) || [])[1];
  // The VTA restarted: the app reconnects to it; give it a moment, then start the app again so it does at once.
  await sleep(10000);
  await restartApp(d);
  await waitForTestId(d, "EnterPIN", 60000).catch(() => undefined);
  await unlockIfLocked(d);
  await waitForTestId(d, "Contacts", 120000).catch(() => undefined);
  await rows.row("setup-managed", () => ({ ok: !!mc, detail: `VTA a's [hcp] management_client is the phone: ${mc ?? managed.slice(0, 200)}` }));
  if (!mc) throw new Error("the phone is not its VTA's Management Client");
}

// ------------------------------------------------------------------------------------------------ prompts

async function prompts() {
  const home = join(RUN, "home-pair");
  const at = await toConnect();
  if (at === "ConnectAgentName") {
    await typeInto("ConnectAgentName", AGENT);
    await tapTestId(d, "ConnectAgentContinue", 30000);
  } else if (at !== "ConnectScan") throw new Error(`Connect shows ${at ?? "nothing known"}, not the scanner`);
  await waitForTestId(d, "ConnectScan", 60000);

  const p = plugin(PLUGIN_NEW, ["pair", "--vta-did", VTA_A], { home, config: "/home/agent/config.json", label: "pair" });
  let answered = false;
  const printed = await p.until((v) => {
    if (!answered && /Type your VTA's DID again to confirm/.test(v.text)) {
      answered = true;
      p.write(`${VTA_A}\n`);
    }
    return v.pair.link && v.pair.vtaDid;
  }, 120000, "the pairing link");
  log(`pair: ${printed.pair.flow} link for ${printed.pair.vtaDid}`);
  await pasteLink(printed.pair.link);
  // The name (when the base connect asks it after the link), the number when asked, then Approve.
  let approveAt = null;
  for (const until = Date.now() + 180000; Date.now() < until && !approveAt; await sleep(1000)) {
    if (await existsTestId(d, "ConnectApprove", 500)) approveAt = "approve";
    else if (await existsTestId(d, "ConnectAgentName", 300)) {
      await typeInto("ConnectAgentName", AGENT);
      await tapTestId(d, "ConnectAgentContinue", 30000);
    } else if (await existsTestId(d, "ConnectNumber", 300)) {
      const next = nextAfterLink("number", p.view().pair);
      if (next.action !== "typeNumber") throw new Error(`the phone asks for a number: ${next.why ?? next.action}`);
      await typeNumber(next.number);
    } else if (await existsTestId(d, "ConnectFailure", 300)) throw new Error(`the pairing failed: ${(await texts()).join(" | ").slice(0, 300)}`);
  }
  await shot("pair-approve");
  if (!approveAt) throw new Error("the pairing's Approve did not show");
  await tapTestId(d, "ConnectApproveButton", 30000);
  await handleBiometricConfirmIfPresent(d, { appearWithin: CONFIRM_APPEARS_WITHIN_MS }).catch(() => undefined);
  const up = await waitPrompt(30000);
  const cApprove = up ? await capture("approve") : null;
  if (up) await answerPin();
  await answerMorePrompts();
  await rows.row("prompt-approve", () => titleRow(cApprove, TITLE.approve(AGENT), "the pairing's Approve prompt"));

  let connected = false;
  for (const until = Date.now() + 240000; Date.now() < until && !connected; await sleep(1000)) {
    if (await existsTestId(d, "ConnectConnected", 500)) connected = true;
    else if (await existsTestId(d, "ConnectFailure", 300)) break;
  }
  await shot("pair-connected");
  if (!connected) throw new Error("the phone did not reach Connected");
  await p.until((v) => v.pair.approved, 300000, '"Approved"').catch((e) => log(`pair: ${e.message}`));
  await p.stop();

  // How long? › 1 day: Extend's prompt, cancelled. Then "Until you revoke it": Keep's prompt, cancelled.
  const keepBtn = await scrollToTestId(d, "ConnectKeepConnected", 6, { from: 0.7 }).catch(() => undefined);
  if (!keepBtn) throw new Error("no How long? (ConnectKeepConnected) on Connected");
  await keepBtn.click();
  await waitForTestId(d, "HowLongSheet", 30000);
  await shot("how-long");
  await tapTestId(d, "HowLongOptionOneDay", 15000);
  await tapTestId(d, "HowLongSheetConfirm", 15000);
  const cExtend = (await waitPrompt(30000)) ? await capture("extend") : null;
  if (!(await cancelPrompt())) log("the Extend prompt did not go on Back");
  await sleep(1500);
  await rows.row("prompt-extend", () => titleRow(cExtend, TITLE.extend(AGENT), "How long? › 1 day (Extend)"));
  await rows.row("prompt-extend-old-title", () => titleRow(cExtend, TITLE.approve(AGENT), "the Extend prompt, read for Approve's title (its words before the fix)"));

  let cKeep = null;
  await shot("how-long-again");
  const untilRevoked = (await existsTestId(d, "HowLongOptionUntilRevoked", 10000)) || !!(await scrollToTestId(d, "HowLongOptionUntilRevoked", 3, { from: 0.7 }).catch(() => undefined));
  if (untilRevoked) {
    await tapTestId(d, "HowLongOptionUntilRevoked", 15000);
    await tapTestId(d, "HowLongSheetConfirm", 15000);
    cKeep = (await waitPrompt(30000)) ? await capture("keep") : null;
    if (!(await cancelPrompt())) log("the Keep prompt did not go on Back");
    await sleep(1500);
  } else log("How long? offers no Until you revoke it");
  await rows.row("prompt-keep", () => titleRow(cKeep, TITLE.keep(AGENT), 'How long? › "Until you revoke it" (Keep)'));
  await shot("how-long-after");
  if (await existsTestId(d, "HowLongSheetNotNow", 3000)) await tapTestId(d, "HowLongSheetNotNow", 10000);
  await sleep(1500);
  const cNone = promptWin() ? null : await capture("none");
  await rows.row("prompt-none", () => titleRow(cNone, TITLE.extend(AGENT), "the Connected screen with no prompt up, read for Extend's title"));
  await d.back().catch(() => undefined);
}

// ------------------------------------------------------------------------------------------------ reask

/** A site's one-scan connect, approved on the phone. `capturePrompt`: read the HCP approve prompt's title too. */
async function oneScan(tag, bin, label, ids, capturePrompt) {
  const cli = plugin(bin, ["hcp", "connect", "--await-vta", "--label", label, "--mediator-did", MEDIATOR_DID, "--identity-store", "/ids", "--no-qr"], { home: join(RUN, `home-${tag}-1`), ids, label: `${tag}-1` });
  const v = await cli.until((o) => o.stderr.link, 120000, "the one-scan link");
  const at = await toConnect();
  if (at !== "ConnectScan") throw new Error(`Connect shows ${at}, not the scanner`);
  await pasteLink(v.stderr.link);
  let screen = await firstOf(["VtaAskYes", "ConnectNumber", "HcpConnectNameField", "HcpConnectEnd", "ConnectFailure"], 90000);
  await shot(`${tag}-after-link`);
  if (screen === "VtaAskYes") {
    await tapTestId(d, "VtaAskYes", 15000);
    if (await waitPrompt(5000)) await answerPin();
  }
  const n = numberOf(await cli.until((o) => numberOf(o), 180000, "the number after the phone named its VTA"));
  screen = await firstOf(["ConnectNumber", "HcpApprove", "HcpConnectEnd", "ConnectFailure"], 120000);
  if (screen !== "ConnectNumber") throw new Error(`the phone shows ${screen}, not the number step`);
  await typeNumber(n);
  if ((await firstOf(["HcpApprove", "HcpConnectEnd", "ConnectFailure"], 90000)) !== "HcpApprove") throw new Error("no Approve after the number");
  const approveTexts = await texts();
  await shot(`${tag}-approve`);
  await tapApprove();
  const up = await waitPrompt(30000);
  const c = up && capturePrompt ? await capture("hcp-approve") : null;
  if (up) await answerPin();
  await answerMorePrompts();
  if (capturePrompt) await rows.row("prompt-hcp-approve", () => titleRow(c, TITLE.approve(label), "the reader's Approve prompt"));
  const end = await firstOf(["ConnectConnected", "HcpConnectEnd", "ConnectFailure"], 240000);
  await shot(`${tag}-connected`);
  const granted = await cli.until((o) => o.stderr.approved || o.events.some((e) => e.kind === "granted"), 120000, "the grant").catch((e) => (log(e.message), null));
  const vid = vidOf(cli.view());
  await cli.stop();
  if (end === "ConnectConnected") await d.back().catch(() => undefined);
  return { ok: end === "ConnectConnected" && !!granted, end, vid, approveTexts };
}

/** The same site asks again, naming the VTA, with the same identity store; the phone opens it from Requests. */
async function askAgain(tag, bin, ids) {
  const cli = plugin(bin, ["hcp", "connect", "--vta-did", VTA_A, "--identity-store", "/ids", "--no-qr"], { home: join(RUN, `home-${tag}-2`), ids, label: `${tag}-2` });
  const v = await cli.until((o) => numberOf(o), 180000, "the second ask's number");
  const n = numberOf(v);
  let card = null;
  for (const until = Date.now() + 240000; Date.now() < until && !card; ) {
    await returnToContacts(d).catch(() => undefined);
    await tapTestId(d, "MyAgent", 30000);
    if (await existsTestId(d, "AiAgentsRequestsRow", 5000)) {
      await tapTestId(d, "AiAgentsRequestsRow", 10000);
      for (const end = Date.now() + 30000; Date.now() < end && !card; await sleep(2000)) {
        const els = await d.$$(`android=new UiSelector().resourceId("com.ariesbifold:id/MemoryAccessRequest")`);
        if (els.length) card = { el: els[0], label: decode((await els[0].getAttribute("content-desc").catch(() => "")) ?? "") };
      }
    }
    if (!card) {
      await d.back().catch(() => undefined);
      await sleep(10000);
    }
  }
  await shot(`${tag}-requests`);
  if (!card) {
    await cli.stop();
    return { vid: vidOf(cli.view()), card: null, approveTexts: [] };
  }
  log(`${tag}: the Requests card reads ${JSON.stringify(card.label)}`);
  await card.el.click();
  const screen = await firstOf(["ConnectNumber", "HcpApprove", "HcpConnectEnd", "ConnectFailure"], 90000);
  if (screen === "ConnectNumber") await typeNumber(n);
  await firstOf(["HcpApprove", "HcpConnectEnd", "ConnectFailure"], 90000);
  const approveTexts = await texts();
  await shot(`${tag}-approve-again`);
  if (await existsTestId(d, "HcpApproveDecline", 3000)) await tapTestId(d, "HcpApproveDecline", 10000);
  await sleep(3000);
  const vid = vidOf(cli.view());
  await cli.stop();
  return { vid, card: card.label, approveTexts };
}

async function reask(tag, bin, label) {
  const p = tag === "old" ? "old-" : "";
  const ids = join(RUN, `ids-${tag}`);
  let first;
  try {
    first = await oneScan(tag, bin, label, ids, tag === "new");
  } catch (e) {
    first = { ok: false, why: e.message };
    await shot(`${tag}-first-failed`);
  }
  await rows.row(`${p}reask-first-connect`, () => ({ ok: first.ok, detail: first.ok ? `connected by one scan as ${label} (${first.vid})` : `${first.why ?? first.end}` }));
  if (!first.ok) return;
  const again = await askAgain(tag, bin, ids);
  await rows.row(`${p}reask-same-key`, () => ({ ok: !!again.vid && again.vid === first.vid, detail: `first ask ${first.vid}, second ask ${again.vid}` }));
  await rows.row(`${p}reask-named`, () => {
    const onApprove = again.approveTexts.filter((t) => t.includes(label) || /Unnamed reader|Someone asks/.test(t));
    const unnamed = again.approveTexts.some((t) => /Unnamed reader/.test(t));
    const cardNamed = !!again.card && again.card.startsWith(label);
    const approveNamed = again.approveTexts.some((t) => t.includes(label)) && !unnamed;
    return {
      ok: cardNamed && approveNamed,
      detail: `Requests card ${JSON.stringify(again.card)}; approve screen ${unnamed ? '"Unnamed reader"' : approveNamed ? `names "${label}"` : "names nothing known"} (${JSON.stringify(onApprove).slice(0, 200)})`,
    };
  });
}

// ------------------------------------------------------------------------------------------------ expiry

const logcatLines = () => (LOGCAT && existsSync(LOGCAT) ? readFileSync(LOGCAT, "utf8").split("\n") : []);

async function expiry(tag) {
  const p = tag === "old" ? "old-" : "";
  const cli = plugin(PLUGIN_NEW, ["hcp", "connect", "--vta-did", VTA_A, "--no-qr"], { home: join(RUN, `home-expiry-${tag}`), label: `expiry-${tag}` });
  const v = await cli.until((o) => o.stderr.link && numberOf(o), 180000, "the link and number");
  const asked = Date.now();
  const at = await toConnect();
  if (at !== "ConnectScan") throw new Error(`Connect shows ${at}, not the scanner`);
  await pasteLink(v.stderr.link);
  let screen = await firstOf(["HcpConnectNameField", "ConnectNumber", "HcpApprove", "HcpConnectEnd", "ConnectFailure"], 90000);
  if (screen === "HcpConnectNameField") {
    await typeInto("HcpConnectNameField", tag === "old" ? "Expiry site old" : "Expiry site");
    await tapTestId(d, "HcpConnectNameContinue", 30000);
    screen = await firstOf(["ConnectNumber", "HcpApprove", "HcpConnectEnd", "ConnectFailure"], 120000);
  }
  if (screen === "ConnectNumber") await typeNumber(numberOf(v));
  if ((await firstOf(["HcpApprove", "HcpConnectEnd", "ConnectFailure"], 90000)) !== "HcpApprove") throw new Error("no Approve after the number");
  await shot(`expiry-${tag}-approve`);
  // The site goes away: nothing asks the VTA again, so the request runs out where it is.
  await cli.stop();
  await tapApprove();
  if (!(await waitPrompt(30000))) throw new Error("Approve raised no owner prompt");
  await capture(`expiry-${tag}-prompt`);
  const runsOut = asked + 300_000 + 45_000;
  log(`expiry-${tag}: the prompt is up; waiting ${Math.round((runsOut - Date.now()) / 1000)} s for the request to run out`);
  let stayed = true;
  while (Date.now() < runsOut) {
    await sleep(Math.min(30000, Math.max(0, runsOut - Date.now())));
    if (!promptWin()) stayed = false;
    // A command every 30 s keeps the Appium session (its newCommandTimeout is 300 s); what is behind the prompt is logged.
    const behind = (await firstOf(["HcpApprove", "HcpConnectEnd"], 1000)) ?? "neither";
    log(`expiry-${tag}: ${Math.round((Date.now() - asked) / 1000)} s after the ask; prompt ${promptWin() ? "up" : "gone"}; behind it: ${behind}`);
  }
  if (!promptWin()) throw new Error("the prompt went away before the request ran out");
  await capture(`expiry-${tag}-prompt-late`);
  // The check fails: the PIN goes in, the app is paused 8 s first, so its key is read after its 5-second window.
  const pid = adb("shell", "pidof", APP_ID).trim().split(/\s+/)[0];
  const mark = logcatLines().length;
  adb("shell", "input", "text", PIN);
  const paused = adb("shell", `kill -STOP ${pid} && input keyevent 66 && sleep 8 && kill -CONT ${pid} && echo paused-and-resumed`).trim();
  log(`expiry-${tag}: app pid ${pid}: ${paused}`);
  await sleep(12000);
  let again = null;
  if (promptWin()) {
    again = await capture(`expiry-${tag}-prompt-again`);
    await cancelPrompt();
  }
  // The pause makes the system call the app not responding (its window took the focus back while it was stopped). That
  // dialog covers the app's screen, and any alert on it, and comes back 5 s after each Wait (hiding the system's error
  // dialogs instead makes it close the app). So the screen is read in the gap: Wait, then at once a screenshot and the
  // page source. UiAutomator2 reads the top window only, and an alert is a window of its own over the app's screen: when
  // an alert is up its words are kept, its OK is pressed, and the screen under it is read at once (nothing else is done
  // in between, so it is the screen the alert was over; the alert's screenshot shows both). Said in the rows.
  const anrLines = logcatLines().slice(mark).filter((l) => /E ActivityManager: ANR in/.test(l));
  let anr = "";
  let src = "";
  let after = null;
  let alertWords = [];
  const wordsOf = (xml) => [...xml.matchAll(/ (?:text|content-desc)="([^"]+)"/g)].map((m) => decode(m[1]));
  const save = (png, xml, label) => {
    const base = join(RUN, `${String(Math.round((Date.now() - t0) / 1000)).padStart(5, "0")}-expiry-${tag}-${label}`);
    if (png) writeFileSync(`${base}.png`, Buffer.from(png, "base64"));
    writeFileSync(`${base}.xml`, xml);
    return `${base}.png`;
  };
  for (let i = 1; i <= 6; i++) {
    const wait = await d.$$('//*[@resource-id="android:id/aerr_wait"]').catch(() => []);
    if (wait.length) {
      if (i === 1) await shot(`expiry-${tag}-anr`);
      await wait[0].click().catch(() => undefined);
      await sleep(600);
      anr = `the system logged ${anrLines.length} ANR for the app after the pause; its dialog was answered with Wait and the screen read in the 5 s before it came back`;
    }
    const png = await d.takeScreenshot().catch(() => null);
    src = await d.getPageSource().catch(() => "");
    if (/resource-id="android:id\/aerr_wait"/.test(src)) {
      log(`expiry-${tag}: read ${i} met the dialog again`);
      continue;
    }
    if (/resource-id="android:id\/(alertTitle|message)"/.test(src) && !alertWords.length) {
      alertWords = wordsOf(src);
      after = save(png, src, "alert");
      log(`expiry-${tag}: an alert is up (${JSON.stringify(alertWords).slice(0, 200)}); its OK, then the screen under it`);
      const ok = await d.$$('//*[@resource-id="android:id/button1"]').catch(() => []);
      if (ok.length) await ok[0].click().catch(() => undefined);
      await sleep(500);
      continue;
    }
    if (/resource-id="com\.ariesbifold:id\//.test(src)) {
      const under = save(png, src, "after");
      after = after ? `${after} and ${under}` : under;
      break;
    }
    log(`expiry-${tag}: read ${i} found none of the app's screen; again`);
    await sleep(6000);
  }
  const all = [...alertWords, ...wordsOf(src)];
  const alert = alertWords.length > 0 || /resource-id="android:id\/(alertTitle|message)"/.test(src);
  const expired = all.some((t) => /This code has expired/i.test(t));
  const notConfirmed = all.some((t) => /couldn.t confirm it.s you/i.test(t));
  const errors = [expired && "the code has expired", notConfirmed && `couldn't confirm it's you${alert ? " (in an alert)" : ""}`].filter(Boolean);
  // Not an approve error: a banner these screens show in this job before any pause too.
  const banner = all.some((t) => /No internet connection/i.test(t)) ? "; the No internet connection banner also shows" : "";
  if (!after) after = await shot(`expiry-${tag}-after`);
  const keystore = logcatLines()
    .slice(mark)
    .filter((l) => /not authenticated|auth token|UserNotAuthenticated|KeyPermanentlyInvalidated|Key user not authenticated/i.test(l))
    .map((l) => l.replace(/\s+/g, " ").slice(0, 220));
  writeFileSync(join(RUN, `expiry-${tag}-keystore.txt`), `${keystore.join("\n")}\n`);
  await rows.row(`${p}expiry-check-failed`, () => ({
    ok: keystore.length > 0 && !again,
    detail: `${keystore.length} keystore line(s) after the PIN${keystore.length ? `: ${keystore[0]}` : ""}${again ? "; a second prompt came up and was cancelled" : ""}; prompt up the whole wait: ${stayed}`,
  }));
  await rows.row(`${p}expiry-one-error`, () => ({
    ok: errors.length === 1 && expired,
    detail: `${errors.length} error${errors.length === 1 ? "" : "s"}: ${errors.join(" + ") || "none"}; on screen ${JSON.stringify(all.filter((t) => /expired|confirm|Approve/i.test(t))).slice(0, 300)}${banner}${anr ? `; after the pause: ${anr}` : ""}${tag === "old" && controlBundle ? `; ${controlBundle}` : ""} (${after})`,
  }));
  // Clear the screen for what comes next.
  if (alert) await d.$('//*[@resource-id="android:id/button1"]').then((b) => b.click()).catch(() => undefined);
  if (await existsTestId(d, "HcpConnectEndClose", 3000)) await tapTestId(d, "HcpConnectEndClose", 10000).catch(() => undefined);
  await d.back().catch(() => undefined);
}

let controlBundle = "";
/** How many times the bundle Metro serves holds the fix's own testID (`HcpApproveCheckLine`); -1 when it cannot be read. */
async function fixInBundle() {
  try {
    const r = await fetch("http://127.0.0.1:8081/index.bundle?platform=android&dev=true&minify=false", { signal: AbortSignal.timeout(900_000) });
    return ((await r.text()).match(/HcpApproveCheckLine/g) ?? []).length;
  } catch {
    return -1;
  }
}

/** The approve screens as they were before their one-check fix, in the JS only; Metro serves it, the app restarts. */
async function revertFix() {
  const diff = execFileSync("git", ["-C", REPO, "diff", `${FIX_COMMIT}^1`, FIX_COMMIT, "--", "packages/core/src", ":!**/__tests__/**"], { encoding: "utf8" });
  const file = join(RUN, "control-reverted.diff");
  writeFileSync(file, diff);
  const before = await fixInBundle();
  execFileSync("git", ["-C", REPO, "apply", "-R", file]);
  log(`control: reverted ${FIX_COMMIT.slice(0, 9)}'s screens (${diff.split("\n").filter((l) => /^diff --git/.test(l)).length} files); the bundle held the fix's marker ${before}x before`);
  // The bundle Metro serves must have taken the revert: the fix's own testID (HcpApproveCheckLine, drawn only by the
  // fixed HcpApproveView) is gone from it. If Metro's watcher missed the change, Metro is started again.
  let after = before;
  for (const until = Date.now() + 180_000; after > 0 && Date.now() < until; await sleep(10_000)) after = await fixInBundle();
  if (after > 0) {
    log(`control: the bundle still holds the fix's marker ${after}x; starting Metro again`);
    try {
      execFileSync("pkill", ["-f", "start --reset-cache --host 127.0.0.1"]);
    } catch {
      /* none running */
    }
    const out = openSync(join(RUN, "metro-control.txt"), "a");
    spawn("yarn", ["start", "--host", "127.0.0.1"], { cwd: join(REPO, "app"), detached: true, stdio: ["ignore", out, out] }).unref();
    for (const until = Date.now() + 180_000; Date.now() < until; await sleep(3000))
      if (await fetch("http://127.0.0.1:8081/status", { signal: AbortSignal.timeout(5000) }).then((r) => r.ok).catch(() => false)) break;
    after = await fixInBundle();
  }
  controlBundle = `the served bundle held the fix's own testID ${before}x before the revert and ${after}x after`;
  log(`control: ${controlBundle}`);
  if (after !== 0) throw new Error(`the control's bundle still holds the fix (${controlBundle})`);
  await restartApp(d);
  await jsLoaded();
  await waitForTestId(d, "EnterPIN", 120000).catch(() => undefined);
  await unlockIfLocked(d);
  await waitForTestId(d, "Contacts", 120000);
}

// ------------------------------------------------------------------------------------------------ the run

try {
  await setup();
  if (PARTS.has("prompts"))
    await prompts().catch(async (e) => {
      log(`prompts: ${e.message}`);
      await shot("prompts-failed");
      await recover("prompts");
      for (const r of ["prompt-approve", "prompt-extend", "prompt-extend-old-title", "prompt-keep", "prompt-none"])
        if (!rows.outcome?.(r)) await rows.row(r, () => ({ ok: false, detail: `not reached: ${e.message}` }));
    });
  if (PARTS.has("reask")) {
    for (const [tag, bin, label] of [["new", PLUGIN_NEW, SITE], ["old", PLUGIN_OLD, OLD_SITE]])
      await reask(tag, bin, label).catch(async (e) => {
        log(`reask ${tag}: ${e.message}`);
        await shot(`reask-${tag}-failed`);
        await recover(`reask ${tag}`);
      });
  }
  if (PARTS.has("expiry")) {
    for (const tag of ["new", "old"]) {
      try {
        if (tag === "old") await revertFix();
        await expiry(tag);
      } catch (e) {
        log(`expiry ${tag}: ${e.message}`);
        await shot(`expiry-${tag}-failed`);
        await recover(`expiry ${tag}`);
      }
    }
  }
} catch (e) {
  rows.fatal(e);
} finally {
  rows.summary();
  process.exitCode = rows.exitCode();
  await d?.deleteSession().catch(() => undefined);
  stopAppium();
}
