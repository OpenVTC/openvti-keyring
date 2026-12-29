#!/usr/bin/env node
/**
 * Polls after a join, and a room between two phones (e2e/cloud/polls-android.sh runs it, on the stack e2e/cloud/vta/
 * brings up). Phone A (ANDROID_AVD) runs the app as committed; phone B (ANDROID_AVD2) runs the same app with one module
 * swapped for its version before the fix under test: polls/pollsWaiting.ts as it was before "a community just joined
 * shows its polls without waiting for the hour" (the job serves B from a second Metro that resolves that one file to
 * the older copy, which says so once in the log when it loads).
 *
 * Both phones onboard, link their own VTA, and ask to join the community by the review way; the stack's admin approves.
 * The Waiting for you check (polls) logs one `[Polls] … for <community>` line each time it asks a community, listed or
 * not. The stack's VTC is built without voting, so its answer is a refusal (`unsupportedType`) and no poll card can
 * show: what is measured is when the phone asks, which is what the fix changed.
 *
 *   setup-onboarded, setup-linked, setup-joined   both phones
 *   before-fix-bundle      B's log has the older module's load line and A's has none
 *   polls-at-join-A        A asks the community it just joined: a [Polls] line for it after A asked to join, and no
 *                          later than JOIN_WINDOW_S after A showed the member check, with the app left in front
 *   polls-at-join-B        the same for B. THE CONTROL: before the fix nothing asks until the app comes back to the
 *                          foreground or the hour passes, so this row must FAIL
 *   polls-on-foreground-B  B sent to the home screen and brought back: its check then asks the community (so B's check
 *                          works and can reach it; it was only waiting)
 *   rooms-offer-accepted   one community room with both personas, its offer accepted on both phones
 *   rooms-posted           one post from each
 *   rooms-both-ways        A shows B's post and B shows A's
 *   solo-posted            a second room with one phone's persona alone; that phone accepts it and posts
 *   solo-seen-by-outsider  the other phone's rooms list shows that room (offer or row) within 120 s. A CONTROL: it is
 *                          not a member, so this row must FAIL, and only while the same scan finds that phone's row
 *                          for the room both share (its list was open); without that row it is a PASS row marked
 *                          BROKEN CONTROL
 *
 * Environment: VTA_A_DID, VTA_B_DID, VTC_DID, STACK_STATE (stack.mjs's), ANDROID_AVD, ANDROID_AVD2, ANDROID_APK,
 * UDID_A, UDID_B, OWNER_PIN, LOGCAT_A, LOGCAT_B (the job's logcat files for each phone), METRO_A, METRO_B (the ports
 * each phone's JavaScript comes from, default 8081 and 8082), JOIN_WINDOW_S (default 90), E2E_RUN_DIR.
 */
import "../lib/cli-guard.js";
import { execFile, execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { createSession, ensureAppium, existsTestId, byTestId, scrollToTestId, sleep, stopAppium, tapTestId, waitForTestId } from "../lib/driver.js";
import { completeOnboarding, handleBiometricConfirmIfPresent, CONFIRM_APPEARS_WITHIN_MS, openMyVta, returnToContacts, unlockIfLocked } from "../lib/flows.js";
import { androidCaps, ANDROID_AVD, ANDROID_AVD2, APP_ID } from "../lib/config.js";
import { ADD_DOORS, agents, answerOwnerCheck } from "../lib/pages/agents.js";
import { join as joinPage } from "../lib/pages/join.js";
import { typeExact } from "../lib/typeExact.js";
import { createRows } from "../lib/rows.js";

const here = dirname(fileURLToPath(import.meta.url));
const STACK = join(here, "vta", "stack.mjs");
const need = (k) => process.env[k] || (() => { throw new Error(`${k} is not set`); })();
const VTA = { A: need("VTA_A_DID"), B: need("VTA_B_DID") };
const VTC_DID = need("VTC_DID");
const UDID = { A: need("UDID_A"), B: need("UDID_B") };
const LOGCAT = { A: need("LOGCAT_A"), B: need("LOGCAT_B") };
const METRO = { A: process.env.METRO_A || "8081", B: process.env.METRO_B || "8082" };
const PIN = process.env.OWNER_PIN || "1111";
const WINDOW_MS = Number(process.env.JOIN_WINDOW_S || 90) * 1000;
const RUN = process.env.E2E_RUN_DIR || join(here, "..", ".polls-rooms");
mkdirSync(RUN, { recursive: true });
const PEOPLE = { A: { first: "Alice", last: "Anderson" }, B: { first: "Bob", last: "Baker" } };
/** The line the older pollsWaiting.ts says once when it loads (the job prepends it to that copy alone). */
const BEFORE_FIX_LINE = "[e2e] pollsWaiting: the version before the fix";
const rows = createRows({ label: "polls-rooms" });
const t0 = Date.now();
const log = (m) => console.log(`[polls-rooms] +${Math.round((Date.now() - t0) / 1000)}s ${m}`);

const stack = (...args) => execFileSync("node", [STACK, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], timeout: 600_000 });
const adb = (who, ...args) => execFileSync("adb", ["-s", UDID[who], ...args], { encoding: "utf8", timeout: 60_000 });
/** A line in the phone's own log, so what the driver did and what the app logged read on one clock. */
const mark = (who, what) => adb(who, "shell", "log", "-t", "E2E-MARK", `'${what}'`);

// ---- the phone's log ----

/** The community as the app's log names it (roomsLogWords' logRef). */
const logRef = (did) => (did.length <= 28 ? did : `${did.slice(0, 16)}…${did.slice(-8)}`);
const YEAR = new Date().getUTCFullYear();
/** `MM-DD HH:MM:SS.mmm` at the start of a threadtime line, as ms (the phone's clock; only differences are used). */
const timeOf = (line) => {
  const m = line.match(/^(\d\d)-(\d\d) (\d\d):(\d\d):(\d\d)\.(\d{3})/);
  return m ? Date.UTC(YEAR, +m[1] - 1, +m[2], +m[3], +m[4], +m[5], +m[6]) : NaN;
};
const logLines = (who) => readFileSync(LOGCAT[who], "utf8").split("\n");
const markAt = (lines, what) => lines.findIndex((l) => / E2E-MARK: /.test(l) && l.trimEnd().endsWith(what));
/** The phone's `[Polls]` lines for the community, after the line at index `from`: { at, ms, line }. */
const pollsAsks = (lines, from) =>
  lines
    .map((line, at) => ({ line, at }))
    .filter(({ line, at }) => at > from && line.includes("[Polls]") && line.includes(logRef(VTC_DID)))
    .map(({ line, at }) => ({ at, ms: timeOf(line), line: line.replace(/^.*?\[Polls\]/, "[Polls]").trim().slice(0, 200) }));

const shotOf = (d, who) => async (label) => {
  const base = join(RUN, `${who}-${String(Math.round((Date.now() - t0) / 1000)).padStart(5, "0")}-${label}`);
  try {
    writeFileSync(`${base}.png`, Buffer.from(await d.takeScreenshot(), "base64"));
    writeFileSync(`${base}.xml`, await d.getPageSource());
  } catch (e) {
    log(`${who}: no screenshot for ${label}: ${e.message}`);
  }
};

/** Every text on the page (Android's `text` and `content-desc`), decoded. */
async function texts(d) {
  const src = await d.getPageSource();
  const out = [];
  for (const m of src.matchAll(/ (?:text|content-desc)="([^"]+)"/g)) out.push(m[1].replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#10;/g, " "));
  return out;
}

async function both(fn) {
  const [a, b] = await Promise.allSettled([fn("A"), fn("B")]);
  const fails = [a, b].map((r, i) => (r.status === "rejected" ? `${i ? "B" : "A"}: ${r.reason?.message ?? r.reason}` : null)).filter(Boolean);
  return { ok: !fails.length, values: [a.value, b.value], fails };
}

const roomHandle = (id) => id.replace(/[^A-Za-z0-9]/g, "").slice(-10);
/** Each room's name as the stack made it, by its id: how an offer screen already open is told apart. */
const roomNames = {};
const D = {};
const shot = {};
const owner = (who) => (tag) => answerOwnerCheck(D[who], tag, { pin: PIN, adb: (...a) => adb(who, ...a) });

// ---- the app's JavaScript, from each phone's own Metro ----

/**
 * The app restarted with its JavaScript from localhost:<port> (an adb reverse to the job's Metro on that port), set in
 * the debug build's dev settings before the start. Ends once the app's first screen shows.
 */
async function jsFrom(who, port) {
  const d = D[who];
  adb(who, "reverse", `tcp:${port}`, `tcp:${port}`);
  const prefs = `<?xml version='1.0' encoding='utf-8' standalone='yes' ?>\n<map>\n    <string name="debug_http_host">localhost:${port}</string>\n</map>\n`;
  for (let attempt = 1; attempt <= 3; attempt++) {
    await d.terminateApp(APP_ID).catch(() => undefined);
    const local = join(RUN, `prefs-${who}.xml`);
    writeFileSync(local, prefs);
    adb(who, "push", local, "/data/local/tmp/e2e-dev-host-prefs.xml");
    adb(who, "shell", "run-as", APP_ID, "mkdir", "-p", "shared_prefs");
    adb(who, "shell", "run-as", APP_ID, "cp", "/data/local/tmp/e2e-dev-host-prefs.xml", `shared_prefs/${APP_ID}_preferences.xml`);
    await d.activateApp(APP_ID);
    for (const until = Date.now() + 120_000; Date.now() < until; await sleep(2000)) {
      const page = await d.getPageSource().catch(() => "");
      if (/Unable to load script/.test(page)) break;
      if (/resource-id="com\.ariesbifold:id\//.test(page)) return `from localhost:${port}${attempt > 1 ? ` (start ${attempt})` : ""}`;
    }
    log(`${who}: the JS from localhost:${port} did not load (${attempt}/3)`);
  }
  await shot[who]("js-not-loaded");
  throw new Error(`the app's JS did not load from localhost:${port}`);
}

// ---- rooms (as vta-names.mjs) ----

async function toMyVta(who) {
  const d = D[who];
  await returnToContacts(d).catch(() => undefined);
  await tapTestId(d, "Settings", 30000);
  await scrollToTestId(d, "MyVtaRow", 8, { direction: "up" }).catch(() => undefined);
  await openMyVta(d, 30000);
}

/** Your agent's Rooms card, then the rooms list (RoomsHome); tried three times, from Contacts each time. */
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

/** The room's offer accepted from the rooms list. Ends in the room. */
async function acceptOffer(who, roomId) {
  const d = D[who];
  // A new offer's notice can open its Room offer screen by itself (seen on B after the app came back to the
  // foreground): when one is open and names this room, it is the offer to accept.
  const label = (await existsTestId(d, "RoomOfferAccept", 3000)) ? (await texts(d)).join(" ") : "";
  const already = label && roomNames[roomId] && label.includes(roomNames[roomId]);
  if (!already) {
    await openRooms(who);
    const row = `RoomOfferRow_${roomHandle(roomId)}`;
    let el;
    for (const until = Date.now() + 240_000; Date.now() < until && !el; ) {
      el = await scrollToTestId(d, row, 2, { from: 0.6 }).catch(() => undefined);
      if (!el) await sleep(8000);
    }
    if (!el) {
      await shot[who](`no-offer-${roomHandle(roomId)}`);
      throw new Error(`no ${row} within 240 s`);
    }
    await el.click();
  } else log(`${who}: the offer for "${roomNames[roomId]}" is already open`);
  await waitForTestId(d, "RoomOfferAccept", 60000);
  await shot[who](`offer-${roomHandle(roomId)}`);
  // A new offer's notice can open a second Room offer screen over the first, so Join room is tapped up to three times.
  for (let tap = 1; tap <= 3; tap++) {
    await tapTestId(d, "RoomOfferAccept", 15000);
    await handleBiometricConfirmIfPresent(d, { appearWithin: CONFIRM_APPEARS_WITHIN_MS }).catch((e) => log(`${who}: confirm sheet: ${e.message}`));
    await owner(who)("accept room offer");
    if (await existsTestId(d, "RoomScreen", 45000)) return tap > 1 ? `in the room after ${tap} taps on Join room` : "in the room";
    if (!(await existsTestId(d, "RoomOfferAccept", 2000))) break;
    log(`${who}: still on the offer after Join room (${tap}/3)`);
  }
  if (await existsTestId(d, "RoomScreen", 45000)) return "in the room";
  await shot[who](`accept-stuck-${roomHandle(roomId)}`);
  throw new Error("the room did not open after Join room");
}

async function post(who, text) {
  const d = D[who];
  await waitForTestId(d, "RoomComposerInput", 30000);
  await typeExact(await byTestId(d, "RoomComposerInput"), text, { platform: "android" });
  await tapTestId(d, "RoomComposerSend", 15000);
  await handleBiometricConfirmIfPresent(d, { appearWithin: CONFIRM_APPEARS_WITHIN_MS }).catch(() => undefined);
  await owner(who)("post");
  for (const until = Date.now() + 120_000; Date.now() < until; await sleep(2000)) {
    const page = await d.getPageSource();
    if (/RoomPostNotSent|RoomPostsFailed/.test(page)) throw new Error("the post was not sent");
    if (page.includes(text) && !/RoomPostSending/.test(page)) return "sent";
  }
  throw new Error("the post did not show as sent within 120 s");
}

/** Whether the other's post shows in the room: the room re-opened every 25 s, for up to 240 s. */
async function seesPost(who, roomId, text) {
  const d = D[who];
  for (const until = Date.now() + 240_000; Date.now() < until; ) {
    if ((await texts(d)).some((t) => t.includes(text))) {
      await shot[who](`sees-${roomHandle(roomId)}`);
      return true;
    }
    await sleep(25000);
    await d.back().catch(() => undefined);
    await openRoom(who, roomId).catch((e) => log(`${who}: reopen: ${e.message}`));
  }
  await shot[who](`not-seen-${roomHandle(roomId)}`);
  return false;
}

let personas = [];
try {
  await ensureAppium();
  D.A = await createSession("android");
  // Its own UiAutomator2 port: both on the default 8200 share one host forward (as vta-names.mjs).
  D.B = await createSession("android", { ...androidCaps(ANDROID_AVD2), "appium:systemPort": 8201 });
  rows.setDriver(D.B);
  shot.A = shotOf(D.A, "A");
  shot.B = shotOf(D.B, "B");
  log(`A on ${ANDROID_AVD} (${UDID.A}, JS from ${METRO.A}), B on ${ANDROID_AVD2} (${UDID.B}, JS from ${METRO.B}); community ${logRef(VTC_DID)}`);

  const loaded = await both((who) => jsFrom(who, METRO[who]));
  log(`JS: ${loaded.ok ? `A ${loaded.values[0]}, B ${loaded.values[1]}` : loaded.fails.join("; ")}`);
  if (!loaded.ok) throw new Error("the app's JS did not load");

  const onboarded = await both(async (who) => {
    await completeOnboarding(D[who], { firstName: PEOPLE[who].first, lastName: PEOPLE[who].last });
    await shot[who]("onboarded");
    return "onboarded";
  });
  await rows.row("setup-onboarded", () => ({ ok: onboarded.ok, detail: onboarded.ok ? "both onboarded" : onboarded.fails.join("; ") }));
  if (!onboarded.ok) throw new Error("onboarding failed");

  // Which pollsWaiting each phone runs: the older copy's load line, in each phone's own log.
  await rows.row("before-fix-bundle", () => {
    const a = logLines("A").some((l) => l.includes(BEFORE_FIX_LINE));
    const b = logLines("B").some((l) => l.includes(BEFORE_FIX_LINE));
    return { ok: b && !a, detail: `"${BEFORE_FIX_LINE}" in A's log: ${a ? "yes" : "no"}; in B's log: ${b ? "yes" : "no"}` };
  });

  // The owner check needs a screen lock: a PIN, set after onboarding (the app's own PIN is separate).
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

  // Both ask to join; the admin approves both (in the background, while the phones wait on their standing). From the
  // member check on, the driver leaves both apps in front and touches nothing for the window.
  let approved = "";
  const approver = new Promise((resolve) => {
    execFile("node", [STACK, "approve", "2", "600"], { encoding: "utf8", timeout: 700_000 }, (err, out, errOut) => {
      approved = `${out}${err ? `\nexit ${err.code}: ${String(errOut).trim().split("\n").slice(-3).join(" | ")}` : ""}`;
      resolve();
    });
  });
  const memberAt = {};
  const joined = await both(async (who) => {
    const d = D[who];
    await returnToContacts(d).catch(() => undefined);
    await joinPage.openCommunity(d, { did: VTC_DID, name: "CI community", via: "paste" });
    await shot[who]("join-open");
    mark(who, "join-asked");
    await joinPage.ask(d, { owner: owner(who), tag: `join ${who}` });
    await shot[who]("join-asked");
    for (const until = Date.now() + 600_000; Date.now() < until; await sleep(5000)) {
      if (await existsTestId(d, "JoinMemberCheck", 2000)) {
        mark(who, "member-seen");
        memberAt[who] = Date.now();
        await shot[who]("member");
        // The window: nothing tapped, the app left in front.
        await sleep(WINDOW_MS);
        mark(who, "window-end");
        await shot[who]("window-end");
        return "member";
      }
      if (await existsTestId(d, "JoinCheckAgain", 1000)) await tapTestId(d, "JoinCheckAgain", 5000).catch(() => undefined);
      if (await existsTestId(d, "JoinError", 500)) log(`${who}: JoinError "${await byTestId(d, "JoinError").getText().catch(() => "")}"`);
    }
    await shot[who]("join-not-member");
    throw new Error("not a member within 10 min");
  });
  await approver;
  personas = [...approved.matchAll(/^MEMBER (\S+)/gm)].map((m) => m[1]);
  log(`approve: ${approved.trim().replace(/\n/g, " | ").slice(0, 600)}`);
  await rows.row("setup-joined", () => ({ ok: joined.ok && personas.length === 2, detail: `${joined.ok ? "both members" : joined.fails.join("; ")}; personas ${personas.join(" ")}` }));
  if (!(joined.ok && personas.length === 2)) throw new Error("joining failed");

  // When each phone first asked the community, against its own marks.
  const atJoin = {};
  for (const who of ["A", "B"]) {
    const lines = logLines(who);
    const asked = markAt(lines, "join-asked");
    const seen = markAt(lines, "member-seen");
    const end = markAt(lines, "window-end");
    const asks = asked < 0 ? [] : pollsAsks(lines, asked);
    const first = asks[0];
    const inWindow = first && end >= 0 && first.at < end;
    const rel = first && seen >= 0 ? `${((first.ms - timeOf(lines[seen])) / 1000).toFixed(1)} s from the member check` : "";
    atJoin[who] = { ok: Boolean(asked >= 0 && seen >= 0 && end >= 0 && inWindow), detail: asked < 0 || seen < 0 || end < 0 ? `marks missing (join-asked ${asked}, member-seen ${seen}, window-end ${end})` : inWindow ? `asked ${rel}: ${first.line}` : `no [Polls] line for ${logRef(VTC_DID)} between asking to join and ${WINDOW_MS / 1000} s after the member check${first ? ` (first after it: ${rel})` : ""}` };
  }
  await rows.row("polls-at-join-A", () => atJoin.A);
  await rows.row("polls-at-join-B", () => atJoin.B);

  // B to the home screen and back: the older module asks on coming to the foreground.
  mark("B", "to-background");
  adb("B", "shell", "input", "keyevent", "KEYCODE_HOME");
  await sleep(5000);
  await D.B.activateApp(APP_ID);
  mark("B", "foreground");
  await unlockIfLocked(D.B).catch(() => undefined);
  let onForeground;
  for (const until = Date.now() + 90_000; Date.now() < until && !onForeground; await sleep(3000)) {
    const lines = logLines("B");
    const from = markAt(lines, "to-background");
    if (from >= 0) onForeground = pollsAsks(lines, from)[0];
  }
  await shot.B("after-foreground");
  await rows.row("polls-on-foreground-B", () => ({ ok: Boolean(onForeground), detail: onForeground ? `asked after coming back: ${onForeground.line}` : "no [Polls] line for the community within 90 s of coming back" }));

  // A room for both: each posts, each reads the other's post.
  const stamp = new Date().toISOString().slice(11, 16);
  const roomOut = stack("room", `Rooms ${stamp}`, "nonames", ...personas);
  const roomId = (roomOut.match(/^ROOM (\S+)/m) || [])[1];
  if (!roomId) throw new Error(`stack.mjs room gave no room: ${roomOut.slice(0, 300)}`);
  roomNames[roomId] = `Rooms ${stamp}`;
  log(`room ${roomId}`);
  const accepted = await both((who) => acceptOffer(who, roomId));
  await rows.row("rooms-offer-accepted", () => ({ ok: accepted.ok, detail: accepted.ok ? `A ${accepted.values[0]}, B ${accepted.values[1]}` : accepted.fails.join("; ") }));
  const words = { A: `Hello from A ${Date.now().toString(36)}`, B: `Hello from B ${Date.now().toString(36)}` };
  if (accepted.ok) {
    const posted = await both((who) => post(who, words[who]));
    await rows.row("rooms-posted", () => ({ ok: posted.ok, detail: posted.ok ? "both posts sent" : posted.fails.join("; ") }));
    const seen = await both((who) => seesPost(who, roomId, words[who === "A" ? "B" : "A"]));
    await rows.row("rooms-both-ways", () => ({ ok: seen.ok && seen.values.every(Boolean), detail: seen.ok ? `A shows B's post: ${seen.values[0]}; B shows A's post: ${seen.values[1]}` : seen.fails.join("; ") }));
  }

  // A room for one of the two alone (the control): the stack makes it with the first persona the admin approved, and the
  // phone whose rooms list offers it is its member (which phone asked first is not fixed). The member accepts and posts;
  // the other phone is not a member, so nothing of the room may show there.
  const soloOut = stack("room", `Solo ${stamp}`, "nonames", personas[0]);
  const soloId = (soloOut.match(/^ROOM (\S+)/m) || [])[1];
  if (!soloId) throw new Error(`stack.mjs room gave no room: ${soloOut.slice(0, 300)}`);
  roomNames[soloId] = `Solo ${stamp}`;
  log(`solo room ${soloId} (members: ${personas[0]})`);
  const soloOffer = `RoomOfferRow_${roomHandle(soloId)}`;
  let member;
  for (const until = Date.now() + 240_000; Date.now() < until && !member; await sleep(8000)) {
    for (const who of ["A", "B"]) {
      if (member) break;
      await openRooms(who).catch((e) => log(`${who}: rooms: ${e.message}`));
      if (await scrollToTestId(D[who], soloOffer, 2, { from: 0.6 }).catch(() => undefined)) member = who;
    }
  }
  const outsider = member === "B" ? "A" : "B";
  const soloWords = `Only one member here ${Date.now().toString(36)}`;
  let soloPosted = "";
  try {
    if (!member) throw new Error("neither phone was offered the room within 240 s");
    await acceptOffer(member, soloId);
    soloPosted = await post(member, soloWords);
  } catch (e) {
    soloPosted = `FAILED: ${e.message}`;
  }
  await rows.row("solo-posted", () => ({ ok: soloPosted === "sent", detail: `${member ? `${member}, the room's one member` : "no member found"}: ${soloPosted}` }));
  // The same scan must also find the outsider's own row for the room both phones share: without it, nothing proves its
  // rooms list was open, and an empty scan would read as the control passing.
  let seen = "";
  let listOpen = false;
  const sharedRow = roomId ? `RoomRow_${roomHandle(roomId)}` : "";
  await openRooms(outsider).catch((e) => log(`${outsider}: rooms: ${e.message}`));
  for (const until = Date.now() + 120_000; Date.now() < until && !seen; await sleep(10000)) {
    if (sharedRow && !listOpen && (await scrollToTestId(D[outsider], sharedRow, 2, { from: 0.6 }).catch(() => undefined))) listOpen = true;
    for (const key of [soloOffer, `RoomRow_${roomHandle(soloId)}`]) {
      if (!seen && (await scrollToTestId(D[outsider], key, 2, { from: 0.6 }).catch(() => undefined))) seen = key;
    }
    if (!seen && (await texts(D[outsider])).some((t) => t.includes(soloWords) || t.includes(`Solo ${stamp}`))) seen = "its name or post";
    if (!seen) {
      await D[outsider].back().catch(() => undefined);
      await openRooms(outsider).catch(() => undefined);
    }
  }
  await shot[outsider]("solo-not-member");
  await rows.row("solo-seen-by-outsider", () => {
    if (seen) return { ok: true, detail: `${outsider} shows the room it is not in: ${seen}` };
    // A broken control is a PASS row, so the verdict fails.
    if (!listOpen) return { ok: true, detail: `BROKEN CONTROL: ${outsider}'s rooms list was never seen open (no ${sharedRow || "row for the shared room"} in 120 s)` };
    return { ok: false, detail: `${outsider}'s rooms list, open (it shows ${sharedRow}, the room both phones are in), shows nothing of the room it is not in, within 120 s` };
  });
} catch (e) {
  rows.fatal(e);
} finally {
  rows.summary();
  process.exitCode = rows.exitCode();
  for (const d of [D.A, D.B].filter(Boolean)) await d.deleteSession().catch(() => undefined);
  stopAppium();
}
