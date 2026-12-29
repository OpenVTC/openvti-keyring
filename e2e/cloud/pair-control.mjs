#!/usr/bin/env node
/**
 * The control for e2e/cloud/pair-android.sh: run-vrc-exchange.js's steps on two Android emulators, with one change.
 * Wallet A's invitation is rewritten so the mediator address in it is one nothing listens on (CONTROL_FROM, default
 * 10.0.2.2:3010, becomes CONTROL_TO, default 10.0.2.2:3999), and wallet B pastes that. B then has no way to reach A,
 * so no relationship may form:
 *   pair-onboarded   both wallets onboarded (the control's failure must come after this, at connect)
 *   pair-rewritten   the invitation named CONTROL_FROM and now names CONTROL_TO instead
 *   pair-connect     a relationship formed: FAIL is the control's expected result
 * Rows through lib/rows.js: exit 3 when a row failed, 0 when all passed (the wallets connected anyway: the control
 * did not hold), 1 when the run broke. ANDROID_AVD and ANDROID_AVD2 name the two running emulators, as for
 * run-vrc-exchange.js.
 */
import "../lib/cli-guard.js";
import { createSession, ensureAppium, stopAppium } from "../lib/driver.js";
import {
  acceptInvitationViaPaste,
  acceptRelationshipProposalOnEitherSide,
  completeOnboarding,
  showRelationshipInvitation,
} from "../lib/flows.js";
import { androidCaps, ANDROID_AVD2 } from "../lib/config.js";
import { createRows } from "../lib/rows.js";

const FROM = process.env.CONTROL_FROM || "10.0.2.2:3010";
const TO = process.env.CONTROL_TO || "10.0.2.2:3999";
const WAIT_MS = Number(process.env.CONTROL_WAIT_MS || 120000);
const rows = createRows({ label: "pair-control" });

const b64d = (s) => Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
const b64e = (s, url) => {
  const out = Buffer.from(s, "utf8").toString("base64");
  return url ? out.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") : out;
};

// The invitation's oob= value is base64 JSON. The mediator address is in a service's serviceEndpoint, or inside a
// did:peer:2 service segment (".S" + base64url JSON). Both are rewritten; the count says how many places named FROM.
function rewrite(url) {
  const u = new URL(url);
  const raw = u.searchParams.get("oob");
  if (!raw) throw new Error("the invitation has no oob= parameter");
  const urlSafe = /[-_]/.test(raw) || !/[+/]/.test(raw);
  let json = b64d(raw);
  let count = json.split(FROM).length - 1;
  json = json.split(FROM).join(TO);
  json = json.replace(/did:peer:2[^"]*/g, (did) =>
    did
      .split(".")
      .map((seg) => {
        if (!seg.startsWith("S")) return seg;
        const svc = b64d(seg.slice(1));
        if (!svc.includes(FROM)) return seg;
        count += svc.split(FROM).length - 1;
        return `S${b64e(svc.split(FROM).join(TO), true)}`;
      })
      .join(".")
  );
  u.searchParams.set("oob", b64e(json, urlSafe));
  return { url: u.toString(), count, services: JSON.stringify(JSON.parse(json).services ?? null).slice(0, 400) };
}

let a, b;
try {
  await ensureAppium();
  a = await createSession("android");
  b = await createSession("android", androidCaps(ANDROID_AVD2));
  rows.setDriver(b);

  await rows.row("pair-onboarded", async () => {
    await Promise.all([
      completeOnboarding(a, { firstName: "Alice", lastName: "Anderson" }),
      completeOnboarding(b, { firstName: "Bob", lastName: "Baker" }),
    ]);
    return { ok: true, detail: "both wallets reached Contacts" };
  });

  const invitation = await showRelationshipInvitation(a);
  const changed = rewrite(invitation);
  await rows.row("pair-rewritten", () => ({
    ok: changed.count > 0,
    detail: changed.count
      ? `${changed.count} place(s) in A's invitation named ${FROM}, now ${TO}; services ${changed.services}`
      : `A's invitation does not name ${FROM}: nothing to rewrite; services ${changed.services}`,
  }), { needs: ["pair-onboarded"] });

  await rows.row("pair-connect", async () => {
    await acceptInvitationViaPaste(b, changed.url).catch((e) => console.log(`[control] B's paste: ${e.message}`));
    try {
      await acceptRelationshipProposalOnEitherSide(a, b, WAIT_MS);
      return { ok: true, detail: `a relationship proposal appeared, though B was given ${TO} for A` };
    } catch (e) {
      return { ok: false, detail: `no relationship proposal on either wallet within ${WAIT_MS / 1000} s with A's mediator given as ${TO}: ${e.message.slice(0, 160)}` };
    }
  }, { needs: ["pair-rewritten"] });
} catch (e) {
  rows.fatal(e);
} finally {
  rows.summary();
  process.exitCode = rows.exitCode();
  for (const d of [a, b].filter(Boolean)) await d.deleteSession().catch(() => undefined);
  stopAppium();
}
