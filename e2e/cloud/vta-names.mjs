#!/usr/bin/env node
/**
 * Two phones in one community room, each reading the other's name (e2e/cloud/vta-android.sh runs it, on the stack
 * e2e/cloud/vta/ brings up). Phone A (ANDROID_AVD) and phone B (ANDROID_AVD2) each:
 *   onboard ("Alice Anderson", "Bob Baker"), turn on Developer options' "Let me give myself a name in rooms",
 *   link its own VTA by address (VTA_A_DID, VTA_B_DID; the stack's admin grants the phone's temporary key),
 *   and ask to join the community (VTC_DID) by the review way; the stack's admin approves both requests.
 * Then, for each room in ROOMS (a comma list of `names` and `nonames`, in order), the admin makes an open room whose
 * profile lists recordMembers ["kind","memberProfile"] (names) or none (nonames), with both phones' personas as
 * members, and each phone: accepts the room's offer, gives itself a room name if the room offers one ("Alice R.",
 * "Bob R."), posts one message, and reads how the other's post is labelled.
 *
 * Rows (lib/rows.js; exit 3 when a row failed, 1 when the run broke outside its rows):
 *   setup-onboarded, setup-linked, setup-joined          both phones
 *   <room>-offer-accepted                                both phones in the room
 *   <room>-profile-read                                  both phones' VTAs read the room's profile, and it lists
 *                                                        recordMembers kind and memberProfile (what the app needs)
 *   <room>-name-offered                                  the name editor offered (RoomNameAdd) on both
 *   <room>-name-written                                  both sent their name (names rooms only)
 *   <room>-posted                                        both posts sent
 *   <room>-names-shown                                   A shows "Bob R. (their name here)" on B's post, and B shows
 *                                                        "Alice R. (their name here)" on A's: each the other's own
 *                                                        name for itself in this room
 * The names room's profile-read, name-offered, name-written and names-shown rows are expected to fail at the pinned
 * VTA and VTC (vta/xfail.mjs, README "What it shows at these pins"): each passes as "XFAIL (…)" only when it failed for
 * that reason, and fails otherwise, a pass included. NAMES_XFAIL=0 runs them strictly.
 * In a `nonames` room (the control), `nonames-name-offered` and `nonames-names-shown` must FAIL, and the labels in
 * the detail say what the posts show instead ("Member …" and the DID's last characters).
 *
 * Environment: VTA_A_DID, VTA_B_DID, VTC_DID, STACK_STATE (stack.mjs's), ANDROID_AVD, ANDROID_AVD2, ANDROID_APK,
 * UDID_A, UDID_B (their adb serials), OWNER_PIN (both emulators' screen-lock PIN), ROOMS (default "names,nonames"),
 * E2E_RUN_DIR (screenshots and page sources).
 */
import "../lib/cli-guard.js";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { createSession, ensureAppium, existsTestId, byTestId, scrollToTestId, sleep, stopAppium, tapTestId, waitForTestId } from "../lib/driver.js";
import { completeOnboarding, handleBiometricConfirmIfPresent, CONFIRM_APPEARS_WITHIN_MS, openDeveloperScreen, openMyVta, restartApp, returnToContacts } from "../lib/flows.js";
import { androidCaps, ANDROID_AVD, ANDROID_AVD2, APP_ID } from "../lib/config.js";
import { ADD_DOORS, agents, answerOwnerCheck } from "../lib/pages/agents.js";
import { join as joinPage } from "../lib/pages/join.js";
import { typeExact } from "../lib/typeExact.js";
import { createRows } from "../lib/rows.js";
import { judge, memberLabels, noEditor, profileRefused, xfailOn } from "./vta/xfail.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const STACK = join(here, "vta", "stack.mjs");
const need = (k) => process.env[k] || (() => { throw new Error(`${k} is not set`); })();
const VTA = { A: need("VTA_A_DID"), B: need("VTA_B_DID") };
const VTC_DID = need("VTC_DID");
const UDID = { A: need("UDID_A"), B: need("UDID_B") };
const PIN = process.env.OWNER_PIN || "1111";
const ROOMS = (process.env.ROOMS || "names,nonames").split(",").filter(Boolean);
const RUN = process.env.E2E_RUN_DIR || join(here, "..", ".vta-names");
mkdirSync(RUN, { recursive: true });
const PEOPLE = { A: { first: "Alice", last: "Anderson", room: "Alice R." }, B: { first: "Bob", last: "Baker", room: "Bob R." } };
const rows = createRows({ label: "vta-names" });
// The names room's four expected failures (vta/xfail.mjs): on unless NAMES_XFAIL=0.
const XFAIL = xfailOn();
const t0 = Date.now();
const log = (m) => console.log(`[vta-names] +${Math.round((Date.now() - t0) / 1000)}s ${m}`);

/** stack.mjs, synchronously; its stdout. */
const stack = (...args) => execFileSync("node", [STACK, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], timeout: 600_000 });
const adb = (who, ...args) => execFileSync("adb", ["-s", UDID[who], ...args], { encoding: "utf8", timeout: 60_000 });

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
const D = {};
const shot = {};
const owner = (who) => (tag) => answerOwnerCheck(D[who], tag, { pin: PIN, adb: (...a) => adb(who, ...a) });

/**
 * Your agent's home, then its Rooms card, then the rooms list (RoomsHome). The card is disabled while the rooms are
 * still being read, and a tap on it then opens nothing (seen once: RoomsHome never came): so up to three tries, each
 * from Your agent again.
 */
async function openRooms(who) {
  const d = D[who];
  for (let tries = 1; ; tries++) {
    await toMyVta(who);
    const card = await scrollToTestId(d, "RoomsCard", 8, { from: 0.7 }).catch(() => undefined);
    if (!card) throw new Error("no Rooms card on Your agent");
    await tapTestId(d, "RoomsCard", 15000);
    if (await existsTestId(d, "RoomsHome", 30000)) return;
    await shot[who](`no-rooms-home-${tries}`);
    if (tries >= 3) throw new Error("the Rooms card did not open the rooms list (RoomsHome) in three tries");
    log(`${who}: the Rooms card did not open the rooms list; again (${tries}/3)`);
    await sleep(5000);
  }
}

/** Into the room from the rooms list, by its handle. */
async function openRoom(who, roomId) {
  const d = D[who];
  await openRooms(who);
  const row = `RoomRow_${roomHandle(roomId)}`;
  const el = await scrollToTestId(d, row, 6, { from: 0.6 }).catch(() => undefined);
  if (!el) throw new Error(`no ${row} in the rooms list`);
  await el.click();
  await waitForTestId(d, "RoomScreen", 30000);
}

/** The offer for `roomId` in the rooms list (asked for every 20 s while the list shows), accepted. Ends in the room. */
async function acceptOffer(who, roomId, label) {
  const d = D[who];
  // A new offer's notice can open its Room offer screen by itself (over whatever the phone showed): take it there
  // when it names this room.
  const already = (await existsTestId(d, "RoomOfferAccept", 2000)) && (await d.getPageSource().catch(() => "")).includes(label);
  if (already) log(`${who}: the offer for "${label}" is on screen already (its notice opened it)`);
  else {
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
  }
  await waitForTestId(d, "RoomOfferAccept", 60000);
  await shot[who](`offer-${roomHandle(roomId)}`);
  // A new offer's notice can open a second Room offer screen over the first (seen: "Tab Message Stack › Room offer"),
  // so a Join room that leaves the offer on screen is tapped again, up to three times.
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

/** The composer's "Writing as …" opens the identity sheet; its name section is the room-name editor, if offered. */
async function openNameSheet(who) {
  const d = D[who];
  for (const until = Date.now() + 90_000; Date.now() < until; await sleep(3000)) {
    if (await existsTestId(d, "RoomComposerPostingAsButton", 2000)) {
      await tapTestId(d, "RoomComposerPostingAsButton", 10000).catch(() => undefined);
      if (await existsTestId(d, "RoomIdentityClose", 5000)) return true;
    }
  }
  return false;
}

/** Whether the room offers this phone a name (RoomNameAdd in the sheet, within `ms`). Leaves the sheet open. */
async function nameOffered(who, ms = 60000) {
  const d = D[who];
  if (!(await openNameSheet(who))) throw new Error("the composer's Writing as … did not open the identity sheet");
  // The sheet asks the agent what the room's profile lists before it offers the name: give it time.
  for (const until = Date.now() + ms; Date.now() < until; await sleep(3000)) {
    if (await scrollToTestId(d, "RoomNameAdd", 2, { from: 0.6 }).catch(() => undefined)) return true;
    if (await existsTestId(d, "RoomNameRename", 500)) return true;
  }
  return false;
}

async function writeName(who) {
  const d = D[who];
  const name = PEOPLE[who].room;
  await tapTestId(d, "RoomNameAdd", 15000);
  await typeExact(await byTestId(d, "RoomNameInput"), name, { platform: "android" });
  await tapTestId(d, "RoomNameContinue", 15000);
  await waitForTestId(d, "RoomNameSend", 15000);
  await shot[who]("name-confirm");
  await tapTestId(d, "RoomNameSend", 15000);
  await handleBiometricConfirmIfPresent(d, { appearWithin: CONFIRM_APPEARS_WITHIN_MS }).catch(() => undefined);
  await owner(who)("room name");
  for (const until = Date.now() + 90_000; Date.now() < until; await sleep(2000)) {
    if (await existsTestId(d, "RoomNameFailed", 500)) throw new Error(`the name was not sent (RoomNameFailed)`);
    const cur = (await existsTestId(d, "RoomNameCurrent", 500)) ? await byTestId(d, "RoomNameCurrent").getText().catch(() => "") : "";
    if (cur.includes(name)) return `"${cur}"`;
  }
  await shot[who]("name-not-confirmed");
  throw new Error(`no RoomNameCurrent naming "${name}" within 90 s`);
}

async function closeSheet(who) {
  if (await existsTestId(D[who], "RoomIdentityClose", 2000)) await tapTestId(D[who], "RoomIdentityClose", 10000).catch(() => undefined);
  await sleep(1000);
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

/**
 * How this phone labels the other's post: re-open the room every 25 s until a post by the other shows, then the
 * label texts beside it. Value: { labels, theirPost }.
 */
async function readOtherLabel(who, roomId, theirText) {
  const d = D[who];
  let labels = [];
  for (const until = Date.now() + 240_000; Date.now() < until; ) {
    const all = await texts(d);
    if (all.some((t) => t.includes(theirText))) {
      labels = all.filter((t) => /\(their name here\)|Member …|\(member\)|\(named by you\)/.test(t) || /^(Alice|Bob)\b/.test(t));
      await shot[who](`labels-${roomHandle(roomId)}`);
      return { labels, theirPost: true };
    }
    await sleep(25000);
    await d.back().catch(() => undefined);
    await openRoom(who, roomId).catch((e) => log(`${who}: reopen: ${e.message}`));
  }
  await shot[who](`no-other-post-${roomHandle(roomId)}`);
  return { labels: (await texts(d)).filter((t) => /their name here|Member …/.test(t)), theirPost: false };
}


/** The room-names switch's state from the page source: "true", "false", or "" when no Switch follows its row. */
async function namesSwitch(d) {
  const src = await d.getPageSource();
  const at = src.indexOf("ToggleEnableRoomNameWriting");
  if (at < 0) return "";
  return (src.slice(at).match(/class="android\.widget\.Switch"[^>]*?checked="(true|false)"/) || [])[1] ?? "";
}

/**
 * Developer options' "Let me give myself a name in rooms" on, read back from the switch itself, then the app
 * restarted (the switch is read at start). A fresh install has it off, so a row whose switch cannot be read is
 * tapped once and read again.
 */
async function roomNamesOn(who) {
  const d = D[who];
  await openDeveloperScreen(d);
  const row = await scrollToTestId(d, "ToggleEnableRoomNameWriting", 10);
  const before = await namesSwitch(d);
  if (before !== "true") {
    await row.click();
    await sleep(1500);
  }
  const after = await namesSwitch(d);
  await shot[who]("room-names-switch");
  await sleep(1000);
  await returnToContacts(d);
  await restartApp(d);
  if (after !== "true" && !(before === "" && after === "")) throw new Error(`the room-names switch reads "${after}" after a tap (was "${before}")`);
  return `room names switch ${before || "unread"} -> ${after || "unread (tapped once)"}`;
}

/** Your agent's home through Settings' My VTA row, which a visit to Developer options can leave scrolled out of view. */
async function toMyVta(who) {
  const d = D[who];
  await returnToContacts(d).catch(() => undefined);
  await tapTestId(d, "Settings", 30000);
  await scrollToTestId(d, "MyVtaRow", 8, { direction: "up" }).catch(() => undefined);
  await openMyVta(d, 30000);
}

/**
 * The app's JS from Metro: a debug build asks 10.0.2.2:8081 (the emulator's alias for the host) first, and one phone's
 * first ask can time out there ("Unable to load script", seen on a cold emulator). Then the dev host is pointed at
 * localhost:8081 (the adb reverse the session set up) and the app started again, up to three times.
 */
async function jsLoaded(who) {
  const d = D[who];
  for (let attempt = 0; attempt <= 3; attempt++) {
    for (const until = Date.now() + 60_000; Date.now() < until; await sleep(2000)) {
      const page = await d.getPageSource().catch(() => "");
      if (/Unable to load script/.test(page)) break;
      if (/com\.ariesbifold:id\/(GetStarted|EnterPIN|Contacts|Preface|Onboarding)/.test(page) || /resource-id="com\.ariesbifold:id\//.test(page)) return attempt ? `loaded after ${attempt} restart(s) on localhost:8081` : "loaded";
    }
    if (attempt === 3) break;
    log(`${who}: the JS bundle did not load; pointing the dev host at localhost:8081 and restarting (${attempt + 1}/3)`);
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

let personas = [];
try {
  await ensureAppium();
  D.A = await createSession("android");
  // Its own UiAutomator2 port: both on the default 8200 share one host forward, and A's commands then reach B's server.
  D.B = await createSession("android", { ...androidCaps(ANDROID_AVD2), "appium:systemPort": 8201 });
  rows.setDriver(D.B);
  shot.A = shotOf(D.A, "A");
  shot.B = shotOf(D.B, "B");
  log(`A on ${ANDROID_AVD} (${UDID.A}), B on ${ANDROID_AVD2} (${UDID.B}); rooms ${ROOMS.join(", ")}`);

  const loaded = await both(jsLoaded);
  if (!loaded.ok) log(`JS: ${loaded.fails.join("; ")}`);
  else log(`JS: A ${loaded.values[0]}, B ${loaded.values[1]}`);
  const onboarded = await both(async (who) => {
    await completeOnboarding(D[who], { firstName: PEOPLE[who].first, lastName: PEOPLE[who].last });
    await shot[who]("onboarded");
    return roomNamesOn(who);
  });
  await rows.row("setup-onboarded", () => ({ ok: onboarded.ok, detail: onboarded.ok ? `both onboarded; A ${onboarded.values[0]}, B ${onboarded.values[1]}` : onboarded.fails.join("; ") }));
  if (!onboarded.ok) throw new Error("onboarding failed");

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

  // Both ask; the admin approves both (in the background, while the phones wait on their standing).
  let approved = "";
  const approver = new Promise((resolve) => {
    import("node:child_process").then(({ execFile }) =>
      execFile("node", [STACK, "approve", "2", "600"], { encoding: "utf8", timeout: 700_000 }, (err, out, errOut) => {
        approved = `${out}${err ? `\nexit ${err.code}: ${String(errOut).trim().split("\n").slice(-3).join(" | ")}` : ""}`;
        resolve();
      }),
    );
  });
  const joined = await both(async (who) => {
    const d = D[who];
    await returnToContacts(d).catch(() => undefined);
    await joinPage.openCommunity(d, { did: VTC_DID, name: "CI community", via: "paste" });
    await shot[who]("join-open");
    await joinPage.ask(d, { owner: owner(who), tag: `join ${who}` });
    await shot[who]("join-asked");
    // Member once the admin approves: Check again until the member check shows.
    for (const until = Date.now() + 600_000; Date.now() < until; await sleep(10000)) {
      if (await existsTestId(d, "JoinMemberCheck", 2000)) return "member";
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
  for (const who of ["A", "B"]) await shot[who]("joined");

  for (const mode of ROOMS) {
    const label = `${mode === "names" ? "Names" : "No names"} ${new Date().toISOString().slice(11, 16)}`;
    const out = stack("room", label, mode, ...personas);
    const roomId = (out.match(/^ROOM (\S+)/m) || [])[1];
    if (!roomId) throw new Error(`stack.mjs room gave no room: ${out.slice(0, 300)}`);
    log(`${mode}: room ${roomId} ("${label}")`);
    const accepted = await both((who) => acceptOffer(who, roomId, label));
    await rows.row(`${mode}-offer-accepted`, () => ({ ok: accepted.ok, detail: accepted.ok ? "both in the room" : accepted.fails.join("; ") }));
    if (!accepted.ok) continue;
    // What each VTA reads of the room's profile (the app reads it through its own VTA, rooms/keys/profile/read), once
    // both phones hold the room's credentials (a VTA answers notAMember before).
    const profile = stack("record-members", roomId).trim();
    for (const line of profile.split("\n")) log(`${mode}: ${line.slice(0, 600)}`);
    const phonesRead = profile.split("\n").filter((l) => /^PROFILE at VTA (a|b):/.test(l));
    // The names room's rows are judged by vta/xfail.mjs: a known failure (the profile refused for its signature) is an
    // XFAIL, any other failure or a pass is a FAIL. The control's rows are as they are.
    const xf = XFAIL && mode === "names";
    const refusedForSignature = profileRefused(phonesRead);
    await rows.row(`${mode}-profile-read`, () =>
      judge(
        {
          ok: phonesRead.length === 2 && phonesRead.every((l) => /"recordMembers":\[[^\]]*"kind"[^\]]*\]/.test(l) && l.includes('"memberProfile"')),
          detail: `the phones' VTAs read the room's profile: ${phonesRead.map((l) => l.slice(0, 260)).join(" | ")}`,
        },
        refusedForSignature,
        xf,
      ),
    );


    const offered = await both((who) => nameOffered(who, mode === "names" ? 90000 : 45000));
    await rows.row(`${mode}-name-offered`, () =>
      judge(
        {
          ok: offered.ok && offered.values.every(Boolean),
          detail: offered.ok ? `the room-name editor (RoomNameAdd): A ${offered.values[0] ? "offered" : "not offered"}, B ${offered.values[1] ? "offered" : "not offered"}; ${profile.slice(0, 200)}` : offered.fails.join("; "),
        },
        refusedForSignature && noEditor(offered),
        xf,
      ),
    );
    if (mode === "names") {
      const written = await both(async (who) => (offered.values[who === "A" ? 0 : 1] ? writeName(who) : Promise.reject(new Error("no name editor"))));
      await rows.row(`${mode}-name-written`, () =>
        judge(
          { ok: written.ok, detail: written.ok ? `A ${written.values[0]}, B ${written.values[1]}` : written.fails.join("; ") },
          refusedForSignature && noEditor(offered) && !written.ok && written.fails.length === 2 && written.fails.every((f) => /no name editor$/.test(f)),
          xf,
        ),
      );
    }
    for (const who of ["A", "B"]) await closeSheet(who);

    const words = { A: `Hello from A in ${mode} ${Date.now().toString(36)}`, B: `Hello from B in ${mode} ${Date.now().toString(36)}` };
    const posted = await both((who) => post(who, words[who]));
    await rows.row(`${mode}-posted`, () => ({ ok: posted.ok, detail: posted.ok ? "both posts sent" : posted.fails.join("; ") }));

    const read = await both((who) => readOtherLabel(who, roomId, words[who === "A" ? "B" : "A"]));
    const [atA, atB] = read.values;
    await rows.row(`${mode}-names-shown`, () => {
      if (!read.ok) return { ok: false, detail: read.fails.join("; ") };
      const aSees = (atA?.labels ?? []).some((t) => t.includes(`${PEOPLE.B.room} (their name here)`));
      const bSees = (atB?.labels ?? []).some((t) => t.includes(`${PEOPLE.A.room} (their name here)`));
      return judge(
        {
          ok: aSees && bSees,
          detail: `A labels B's post ${JSON.stringify(atA?.labels ?? [])} (B's post ${atA?.theirPost ? "seen" : "not seen"}); B labels A's post ${JSON.stringify(atB?.labels ?? [])} (A's post ${atB?.theirPost ? "seen" : "not seen"})`,
        },
        refusedForSignature && memberLabels(atA, atB),
        xf,
      );
    });
  }
} catch (e) {
  rows.fatal(e);
} finally {
  rows.summary();
  process.exitCode = rows.exitCode();
  for (const d of [D.A, D.B].filter(Boolean)) await d.deleteSession().catch(() => undefined);
  stopAppium();
}
