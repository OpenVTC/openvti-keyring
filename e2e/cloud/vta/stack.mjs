#!/usr/bin/env node
/**
 * The cloud VTA stack's administrator (compose.yml; e2e/cloud/vta-android.sh runs it). Every call goes to a service's
 * own loopback port (plain http on 127.0.0.1), signed as the stack's one administrator, whose seed this script makes
 * at `seed` and keeps in STACK_STATE. THROWAWAY: nothing here outlives the job.
 *
 *   node stack.mjs seed                 a fresh administrator seed; prints its did:key (ADMIN_DID for compose)
 *   node stack.mjs up                   after `docker compose up` of the proxy, mediator and VTAs (the job does that):
 *                                       the DID host (its owners: the three VTAs), registered at each VTA; the
 *                                       `keyring` persona context on the phones' VTAs; a test persona minted on the
 *                                       DID host and resolved through the proxy; the community's `vtc` context, the
 *                                       VTC's hand-off grant and the VTC itself; its rooms grant; the step-up approver.
 *                                       Writes stack.env (every DID) in STACK_STATE
 *   node stack.mjs grant <a|b> <did>    an unrestricted admin entry for a phone's temporary key at its VTA (the link)
 *   node stack.mjs approve <n> <secs>   approve join requests at the VTC until n members besides the admin, or time
 *                                       runs out; prints each applicant (a phone's persona) as `MEMBER <did>`
 *   node stack.mjs room <label> <names|nonames> <did>[+curate]...
 *                                       an open community room, its profile's recordMembers ["kind","memberProfile"]
 *                                       (names) or none (nonames), and each DID added as a member (read and write,
 *                                       and curate where it is written <did>+curate); prints `ROOM <id>`
 *   node stack.mjs record-members <roomId>
 *                                       what the room's profile lists, read back through the community's VTA
 *   node stack.mjs hcp-manage <a|b>     the phone linked to that VTA (its one unrestricted administrator besides the
 *                                       stack's, from acl/list 0.4) becomes the VTA's [hcp] Management Client, and the
 *                                       VTA restarts (it must have started with HCP_ON_A=1's [hcp] section); prints
 *                                       `MANAGEMENT_CLIENT <did>`
 *
 * Environment: STACK_STATE (a directory), COMPOSE_PROJECT_NAME, and compose's own variables (compose.yml), which the
 * job exports. Uses ref-25's client (tsp-reference/ref-25-agent-pairing, its packages installed) and the lab's room
 * helpers (e2e/lab-agent-connect/lib/hcpRoom.mjs).
 */
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { handoffEntry, manageScript, pickPhoneAdmin, setupDidFromKey, vtaDidFromLog } from "../../lab-agent-connect/lib/hcp.mjs";
import { adminEntry } from "../../lab-agent-connect/lib/grant.mjs";
import {
  approveResponsePayload,
  attestPayload,
  membersAddPayload,
  messagingNotRunningYet,
  parseApproverInvite,
  roomIdOfCreated,
  stepUpRequestOf,
  vtcRoomsEntry,
} from "../../lab-agent-connect/lib/hcpRoom.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const r25 = resolve(here, "..", "..", "..", "tsp-reference", "ref-25-agent-pairing");
const r25mod = (f) => import(pathToFileURL(join(r25, f)).href);
const { identityFromSeed } = await r25mod("identity.mjs");
const { signIn, call, readAnswer, task } = await r25mod("vta.mjs");
const { signTask } = await r25mod("mediator.mjs");
const { hostClient } = await r25mod("p1-exit/run.mjs");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const say = (m) => console.error(`[stack] ${m}`);
const die = (m) => {
  console.error(`[stack] ${m}`);
  process.exit(1);
};
const state = process.env.STACK_STATE || die("STACK_STATE is not set");
mkdirSync(state, { recursive: true, mode: 0o700 });
const file = (n) => join(state, n);
const PORTS = { vta: 8100, a: 8101, b: 8102, dids: 8534, vtc: 8272 };
const HOST = (n) => `${n}.ci.keyring.test`;
const loop = (port) => `http://127.0.0.1:${port}`;

function dc(args, { quiet = true, extra = {} } = {}) {
  const r = spawnSync("docker", ["compose", "-f", join(here, "compose.yml"), ...args], {
    env: { ...process.env, ...extra },
    encoding: "utf8",
    stdio: quiet ? "pipe" : ["ignore", "inherit", "inherit"],
    timeout: 900_000,
  });
  return { status: r.status ?? 1, out: (r.stdout ?? "") + (r.stderr ?? "") };
}

async function waitFor(what, ms, probe) {
  const end = Date.now() + ms;
  for (;;) {
    try {
      if (await probe()) return;
    } catch {
      // not yet
    }
    if (Date.now() > end) die(`timed out after ${ms / 1000} s: ${what}`);
    await sleep(2000);
  }
}
const ok200 = async (url) => (await fetch(url, { signal: AbortSignal.timeout(10_000) })).ok;
/** A VTA's DID from its own log: at /.well-known/did.jsonl, or at /vta-a/did.jsonl for VTA a's pathful DID (VTA_A_DID_URL). */
const didAt = async (port) => {
  const root = await fetch(`${loop(port)}/.well-known/did.jsonl`);
  if (root.ok) return vtaDidFromLog(await root.text());
  return vtaDidFromLog(await (await fetch(`${loop(port)}/vta-a/did.jsonl`)).text());
};
const admin = () => identityFromSeed(Uint8Array.from(Buffer.from(readFileSync(file("admin.seed"), "utf8").trim(), "hex")));
const session = async (port) => signIn({ baseUrl: loop(port), vtaDid: await didAt(port), identity: admin() });
const refused = (what, a) => die(`${what} refused: ${a.status} ${a.code ?? ""} ${a.message ?? ""} ${JSON.stringify(a.payload ?? {}).slice(0, 300)}`);
const already = (a) => a.status === 409 || /already/i.test(a.message ?? "");
const readEnv = () =>
  Object.fromEntries(
    (existsSync(file("stack.env")) ? readFileSync(file("stack.env"), "utf8") : "")
      .split("\n")
      .filter((l) => l.includes("="))
      .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
  );
const writeEnv = (add) => {
  const env = { ...readEnv(), ...add };
  writeFileSync(file("stack.env"), Object.entries(env).map(([k, v]) => `${k}=${v}`).join("\n") + "\n");
  return env;
};

function seed() {
  writeFileSync(file("admin.seed"), randomBytes(32).toString("hex"), { mode: 0o600 });
  console.log(admin().did);
}

/** The approver the VTC's entrypoint invited (enrol-approver), redeemed once with a fresh did:key. */
async function approver(vtc, vtcDid) {
  if (existsSync(file("approver.seed")))
    return identityFromSeed(Uint8Array.from(Buffer.from(readFileSync(file("approver.seed"), "utf8").trim(), "hex")));
  const text = dc(["exec", "-T", "vtc", "cat", "/var/lib/vtc/approver-invite.txt"]).out;
  const invite = parseApproverInvite(text);
  writeFileSync(file("approver.seed"), randomBytes(32).toString("hex"), { mode: 0o600 });
  const who = identityFromSeed(Uint8Array.from(Buffer.from(readFileSync(file("approver.seed"), "utf8").trim(), "hex")));
  const start = await call(vtc, "auth/step-up/approver/redeem/start/0.1", { token: invite.token, claimCode: invite.claimCode });
  if (!start.ok) refused("approver redeem/start", start);
  const statement = signTask(who, task("auth/step-up/approver/attest/0.1"), vtcDid, attestPayload({ purpose: "enrol", challenge: start.payload.challenge, boundTo: start.payload.enrollmentId, subject: admin().did, audience: vtcDid }));
  const finish = await call(vtc, "auth/step-up/approver/redeem/finish/0.1", { enrollmentId: start.payload.enrollmentId, approverDid: who.did, label: "ci approver", statement });
  if (!finish.ok) refused("approver redeem/finish", finish);
  say(`VTC: step-up approver ${who.did} enrolled`);
  return who;
}

/** The VTC client (signed documents at its loopback REST), and a call that answers a step-up and retries a not-ready. */
async function vtcClient() {
  const env = readEnv();
  const vtcDid = env.VTC_DID || die("stack.env has no VTC_DID: stack.mjs up first");
  const base = `${loop(PORTS.vtc)}/v1`;
  const vtc = { baseUrl: base, vtaDid: vtcDid, identity: admin() };
  const host = hostClient({ hostUrl: base, hostDid: vtcDid }, { call, readAnswer, task });
  const who = await approver(vtc, vtcDid);
  const once = async (what, path, payload) => {
    let a = await call(vtc, path, payload);
    const request = stepUpRequestOf(a);
    if (request) {
      const statement = signTask(who, task("auth/step-up/approver/attest/0.1"), vtcDid, attestPayload({ purpose: "stepUp", challenge: request.challenge, boundTo: request.boundTo, subject: admin().did, audience: vtcDid }));
      const answer = signTask(admin(), task("auth/step-up/approve-response/0.7"), vtcDid, approveResponsePayload(request, statement), { proofPurpose: "assertionMethod" });
      const r = await host.relay(answer);
      if (!r.ok) refused(`the step-up answer for ${what}`, r);
      a = await call(vtc, path, payload);
      say(`${what}: step-up answered`);
    }
    return a;
  };
  const stepped = async (what, path, payload) => {
    const until = Date.now() + 180_000;
    for (let n = 1; ; n++) {
      const a = await once(what, path, payload);
      if (a.ok) return a.payload;
      if (!messagingNotRunningYet(a) || Date.now() > until) refused(what, a);
      say(`${what}: the VTC's messaging is not running yet (try ${n}); again in 10 s`);
      await sleep(10_000);
    }
  };
  return { vtc, vtcDid, stepped, call: (path, payload) => call(vtc, path, payload) };
}

async function up() {
  const env = readEnv();
  const vtaDids = { vta: await didAt(PORTS.vta), a: await didAt(PORTS.a), b: await didAt(PORTS.b) };
  // VTA a's DID may be made on the DID host instead (VTA_A_DID_URL, compose.yml): did:webvh:…:dids.ci.keyring.test:vta-a.
  const at = (k, d) => d.endsWith(`:${HOST(k === "vta" ? "vta" : `vta-${k}`)}`) || (k === "a" && d.endsWith(`:${HOST("dids")}:vta-a`));
  for (const [k, d] of Object.entries(vtaDids)) if (!at(k, d)) die(`VTA ${k}'s DID ${d} is not at its name`);
  writeEnv({ VTA_DID: vtaDids.vta, VTA_A_DID: vtaDids.a, VTA_B_DID: vtaDids.b, MEDIATOR_DID: process.env.MEDIATOR_DID });
  say(`VTAs: ${Object.values(vtaDids).join(" ")}`);

  // The DID host, its owners the three VTAs.
  say("DID host up");
  const d = dc(["up", "-d", "--wait", "--wait-timeout", "180", "dids"], { extra: { OWNER_DIDS: Object.values(vtaDids).join(" ") } });
  if (d.status !== 0) die(`the DID host did not come up: ${d.out.slice(-1500)}\n${dc(["logs", "--no-color", "--tail", "60", "dids"]).out}`);
  // The DID host serves by the request's host name, so its log is read at its name, through the proxy, from inside.
  const didsLog = () => dc(["exec", "-T", "dids", "curl", "-sf", `https://${HOST("dids")}/.well-known/did.jsonl`]);
  await waitFor("the DID host's own DID, through the proxy", 120_000, async () => didsLog().status === 0);
  const didsDid = vtaDidFromLog(didsLog().out);
  writeEnv({ DIDS_DID: didsDid });
  say(`DID host: ${didsDid}`);

  for (const [k, port] of [["vta", PORTS.vta], ["a", PORTS.a], ["b", PORTS.b]]) {
    const s = await session(port);
    const r = await call(s, "vta/webvh/servers/register/1.0", { id: "dids", did: didsDid, label: "the stack's DID host" });
    if (!r.ok && !already(r)) refused(`webvh/servers/register at VTA ${k}`, r);
    if (k !== "vta") {
      const c = await call(s, "vta/contexts/create/1.0", { id: "keyring", name: "Keyring personas" });
      if (!c.ok && !already(c)) refused(`contexts/create keyring at VTA ${k}`, c);
    }
    say(`VTA ${k}: the DID host registered${k !== "vta" ? ", context keyring" : ""}`);
  }

  // A test persona, minted on the DID host by VTA a and resolved through the proxy as a phone would.
  const sa = await session(PORTS.a);
  const minted = await call(sa, "vta/webvh/dids/create/1.2", { contextId: "keyring", serverId: "dids", label: `ci-probe-${Date.now().toString(36)}`, addMediatorService: true, addTspService: false, setPrimary: false });
  if (!minted.ok) refused("webvh/dids/create on the DID host", minted);
  const probeDid = minted.payload?.did ?? minted.payload?.result?.did;
  say(`test persona: ${probeDid}`);
  writeEnv({ PROBE_PERSONA_DID: probeDid });

  // The VTC: its context and hand-off grant at the community's VTA, then the container.
  const sv = await session(PORTS.vta);
  const c = await call(sv, "vta/contexts/create/1.0", { id: "vtc", name: "VTC" });
  if (!c.ok && !already(c)) refused("contexts/create vtc", c);
  if (dc(["up", "-d", "vtc"]).status !== 0) die("the VTC did not start");
  let setupDid = "";
  await waitFor("the VTC's setup did:key", 180_000, async () => {
    setupDid = setupDidFromKey(dc(["exec", "-T", "vtc", "cat", "/var/lib/vtc/setup-key.json"]).out);
    return !!setupDid;
  });
  const g = await call(sv, "acl/grant/0.3", { entry: handoffEntry(setupDid, "vtc", new Date()), reason: "ci: VTC setup hand-off" });
  if (!g.ok) refused("acl/grant (the VTC's hand-off)", g);
  await waitFor("the VTC's setup and health", 300_000, async () => (await ok200(`${loop(PORTS.vtc)}/health`)) && ok200(`${loop(PORTS.vtc)}/.well-known/did.jsonl`));
  const vtcDid = vtaDidFromLog(await (await fetch(`${loop(PORTS.vtc)}/.well-known/did.jsonl`)).text());
  if (!vtcDid.endsWith(`:${HOST("vtc")}`)) die(`the VTC's DID ${vtcDid} is not at its name`);
  const rg = await call(sv, "acl/grant/0.3", { entry: vtcRoomsEntry(vtcDid, "vtc"), reason: "ci: the VTC opens community rooms" });
  if (!rg.ok && !already(rg)) refused("acl/grant (the VTC's rooms entry)", rg);
  writeEnv({ VTC_DID: vtcDid, VTC_URL: `https://${HOST("vtc")}` });
  say(`VTC: ${vtcDid}`);
  await vtcClient();
  process.stdout.write(readFileSync(file("stack.env"), "utf8"));
}

async function grant(which, did) {
  if (!["a", "b"].includes(which) || !/^did:[a-z0-9]+:\S+$/.test(did ?? "")) die("usage: grant <a|b> <did>");
  const s = await session(PORTS[which]);
  const a = await call(s, "acl/grant/0.3", { entry: { ...adminEntry(did), label: `phone ${which.toUpperCase()}` }, reason: "ci: link the phone" });
  if (!a.ok) refused(`acl/grant at VTA ${which}`, a);
  say(`VTA ${which}: granted admin to ${did}`);
}

const DONE = new Set(["approved", "rejected", "withdrawn", "admitted", "declined", "expired"]);

async function approve(want, secs) {
  const { stepped, call: vcall } = await vtcClient();
  const approved = new Set();
  const end = Date.now() + Number(secs) * 1000;
  while (approved.size < Number(want) && Date.now() < end) {
    const listed = await vcall("vtc/join-requests/list/0.2", {});
    if (!listed.ok) refused("join-requests/list/0.2", listed);
    for (const item of listed.payload.items ?? []) {
      if (approved.has(item.applicantDid)) continue;
      if (item.status === "approved" || item.decision?.code === "approved") {
        approved.add(item.applicantDid);
        console.log(`MEMBER ${item.applicantDid} (approved already: ${item.status})`);
        continue;
      }
      if (DONE.has(item.status)) continue;
      await stepped(`join-requests/decide ${item.id}`, "vtc/join-requests/decide/0.1", { id: item.id, decision: "approved", reason: "ci: approved by the job" });
      approved.add(item.applicantDid);
      console.log(`MEMBER ${item.applicantDid} (was ${item.status})`);
    }
    if (approved.size < Number(want)) await sleep(5000);
  }
  if (approved.size < Number(want)) die(`only ${approved.size} of ${want} join requests approved in ${secs} s`);
}

async function room(label, mode, dids) {
  if (!label || !["names", "nonames"].includes(mode) || !dids.length) die("usage: room <label> <names|nonames> <did>[+curate]...");
  const { stepped } = await vtcClient();
  const payload = { label, visibility: "open", reason: "ci room", ...(mode === "names" ? { recordMembers: ["kind", "memberProfile"] } : {}) };
  const created = await stepped("community/create", "vtc/rooms/community/create/0.6", payload);
  const roomId = roomIdOfCreated(created);
  say(`room ${roomId} (${mode}; profile ${JSON.stringify(created.roomProfile ?? created.profile ?? null)})`);
  // A DID written `<did>+curate` is added with `curate` beside read and write (members/add 0.2's MemberAction): the
  // room's curators may add their agent where the community has not said whether agents are allowed.
  for (const arg of dids) {
    const [did, extra] = arg.split("+");
    const payload = membersAddPayload(roomId, did, new Date());
    if (extra === "curate") payload.actions = [...payload.actions, "curate"];
    else if (extra) die(`unknown member suffix +${extra} (only +curate)`);
    await stepped(`members/add ${did}${extra ? ` (${payload.actions.join(",")})` : ""}`, "vtc/rooms/community/members/add/0.2", payload);
  }
  console.log(`ROOM ${roomId}`);
}

/**
 * What the room's profile lists, as each VTA reads it (rooms/keys/profile/read/0.1 at the community's VTA and the
 * phones' two), and the VTC's DID document's keys, for when a reader rejects the profile.
 */
async function recordMembers(roomId) {
  const env = readEnv();
  for (const [k, port] of [["vta", PORTS.vta], ["a", PORTS.a], ["b", PORTS.b]]) {
    const r = await call(await session(port), "rooms/keys/profile/read/0.1", { roomId, host: env.VTC_DID });
    console.log(`PROFILE at VTA ${k}: ${r.ok ? JSON.stringify(r.payload).slice(0, 500) : `refused ${r.status} ${r.code} ${r.message}`}`);
  }
  const log = (await (await fetch(`${loop(PORTS.vtc)}/.well-known/did.jsonl`)).text()).trim().split("\n");
  const doc = JSON.parse(log[log.length - 1]).state ?? {};
  const ids = (xs) => (xs ?? []).map((x) => (typeof x === "string" ? x : x.id)).map((x) => x.replace(/^.*#/, "#"));
  console.log(`VTC DID log: ${log.length} entr${log.length === 1 ? "y" : "ies"}; verificationMethod ${JSON.stringify(ids(doc.verificationMethod))}; assertionMethod ${JSON.stringify(ids(doc.assertionMethod))}; authentication ${JSON.stringify(ids(doc.authentication))}`);
  const d = await call(await session(PORTS.vta), "vta/webvh/dids/get/1.0", { did: env.VTC_DID, includeLog: true });
  console.log(`the community VTA's record of the VTC DID: ${d.ok ? JSON.stringify(d.payload).slice(0, 700) : `refused ${d.status} ${d.code} ${d.message}`}`);
}

/** A service's container of this compose project, by plain docker (no compose file, so none of its variables needed). */
function containerOf(service) {
  const project = process.env.COMPOSE_PROJECT_NAME || "civta";
  const r = spawnSync("docker", ["ps", "-q", "--filter", `label=com.docker.compose.project=${project}`, "--filter", `label=com.docker.compose.service=${service}`], { encoding: "utf8" });
  const id = (r.stdout ?? "").trim().split("\n")[0];
  return id || die(`no running container for ${service}`);
}

/**
 * The phone becomes the VTA's HCP Management Client, as the lab's `hcp/stack.mjs manage phone` does: the one
 * unrestricted administrator besides the stack's (the phone linked with a temporary key and swapped that entry to its
 * own DID), written into the [hcp] section, then the VTA restarted and waited for.
 */
async function hcpManage(which) {
  if (!["a", "b"].includes(which)) die("usage: hcp-manage <a|b>");
  const s = await session(PORTS[which]);
  const entries = [];
  let cursor;
  for (let page = 0; page < 20; page++) {
    const a = await call(s, "acl/list/0.4", cursor ? { cursor } : {});
    if (!a.ok) refused(`acl/list/0.4 at VTA ${which}`, a);
    entries.push(...(a.payload.entries ?? []));
    cursor = a.payload.nextCursor;
    if (!cursor) break;
  }
  const picked = pickPhoneAdmin(entries, admin().did);
  if (picked.error) die(picked.error);
  const id = containerOf(`vta-${which}`);
  const r = spawnSync("docker", ["exec", id, "sh", "-c", manageScript(picked.did)], { encoding: "utf8" });
  if (r.status !== 0) die(`could not set management_client at VTA ${which}: ${(r.stderr || r.stdout || "").trim()}`);
  say(`VTA ${which}: ${(r.stdout ?? "").trim()}; restarting it`);
  if (spawnSync("docker", ["restart", id], { encoding: "utf8" }).status !== 0) die(`docker restart of VTA ${which} failed`);
  await waitFor(`VTA ${which} after its restart`, 180_000, async () => (await ok200(`${loop(PORTS[which])}/health`)) && ok200(`${loop(PORTS[which])}/.well-known/did.jsonl`));
  console.log(`MANAGEMENT_CLIENT ${picked.did}`);
}

const [sub, ...args] = process.argv.slice(2);
switch (sub) {
  case "seed":
    seed();
    break;
  case "up":
    await up();
    break;
  case "grant":
    await grant(args[0], args[1]);
    break;
  case "approve":
    await approve(args[0], args[1]);
    break;
  case "room":
    await room(args[0], args[1], args.slice(2));
    break;
  case "record-members":
    await recordMembers(args[0]);
    break;
  case "hcp-manage":
    await hcpManage(args[0]);
    break;
  default:
    die("usage: stack.mjs seed | up | grant <a|b> <did> | approve <n> <secs> | room <label> <names|nonames> <did>[+curate]... | record-members <roomId> | hcp-manage <a|b>");
}
process.exit(0);
