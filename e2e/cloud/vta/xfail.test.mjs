import { test } from "node:test";
import assert from "node:assert/strict";

import { judge, memberLabels, noEditor, profileRefused, xfailOn, XFAIL_WHY } from "./xfail.mjs";

const refused = 'PROFILE at VTA a: {"rejected":[{"author":"did:webvh:QmX:vtc.ci.keyring.test","reason":"signature","version":1}],"roomId":"did:webvh:QmR:vtc.ci.keyring.test:room-dids:1","status":"absent"}';
const found = 'PROFILE at VTA b: {"profile":{"recordMembers":["kind","memberProfile"]},"status":"found"}';
const notMember = "PROFILE at VTA b: refused 422 rooms/keys/profile/read:notAMember this VTA holds no AuthorityCredential";

test("a known failure passes as XFAIL, naming why", () => {
  const r = judge({ ok: false, detail: "d" }, true);
  assert.equal(r.ok, true);
  assert.equal(r.detail, `XFAIL (${XFAIL_WHY}): d`);
});

test("any other failure stays a failure", () => {
  const r = judge({ ok: false, detail: "d" }, false);
  assert.equal(r.ok, false);
  assert.match(r.detail, /^not the known failure: d/);
});

test("an unexpected pass fails and says to remove the xfail", () => {
  const r = judge({ ok: true, detail: "d" }, false);
  assert.equal(r.ok, false);
  assert.match(r.detail, /^upstream fixed\? remove the xfail/);
});

test("with the xfail off, the row is as it was", () => {
  assert.deepEqual(judge({ ok: false, detail: "d" }, true, false), { ok: false, detail: "d" });
  assert.equal(xfailOn({ NAMES_XFAIL: "0" }), false);
  assert.equal(xfailOn({}), true);
});

test("the profile counts as refused only when both phones' VTAs say signature, absent, by the VTC", () => {
  assert.equal(profileRefused([refused, refused.replace("VTA a", "VTA b")]), true);
  assert.equal(profileRefused([refused, found]), false);
  assert.equal(profileRefused([refused, notMember]), false);
  assert.equal(profileRefused([refused]), false);
  assert.equal(profileRefused([refused.replace("signature", "timing"), refused]), false);
});

test("no editor means both phones answered, both not offered", () => {
  assert.equal(noEditor({ ok: true, values: [false, false] }), true);
  assert.equal(noEditor({ ok: true, values: [false, true] }), false);
  assert.equal(noEditor({ ok: false, values: [undefined, false] }), false);
});

test("Member labels need the other's post seen on both phones, and no room name", () => {
  const a = { theirPost: true, labels: ["Member …battle"] };
  const b = { theirPost: true, labels: ["Member …strong"] };
  assert.equal(memberLabels(a, b), true);
  assert.equal(memberLabels(a, { theirPost: false, labels: ["Member …strong"] }), false);
  assert.equal(memberLabels(a, { theirPost: true, labels: ["Bob R. (their name here)"] }), false);
  assert.equal(memberLabels(a, { theirPost: true, labels: [] }), false);
});
