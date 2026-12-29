/**
 * The names room's expected failures (e2e/cloud/vta-names.mjs; README, "What it shows at these pins"). At VTA 0.100.0
 * and VTC 0.47.0 a community room's profile carries one proof, by the VTC's Ed25519 key, while the VTC's did:webvh
 * also publishes an ML-DSA-44 assertion key. So every VTA refuses the profile (`reason: "signature"`), the app finds no
 * recordMembers, and members show as "Member …". Four rows of the names room are expected to fail for exactly that.
 *
 * A row passes as XFAIL only when it failed for that reason, read from what the run saw. It fails when it failed for
 * any other reason, and when it passed: then upstream has changed, and the xfail is to be removed (NAMES_XFAIL=0 runs
 * the rows strictly, as they will be once it is). Pure: no driver.
 */
export const XFAIL_WHY = "known upstream: room profile has one proof; the VTC publishes an ML-DSA-44 key";

/** Whether the job runs the names rows as expected failures: on unless NAMES_XFAIL is "0". */
export const xfailOn = (env = process.env) => env.NAMES_XFAIL !== "0";

/**
 * A row's result under the xfail: `raw` is what the row saw ({ ok, detail }), `known` whether it failed for the known
 * reason. With `on` false, `raw` as it is.
 */
export function judge(raw, known, on = true) {
  if (!on) return raw;
  if (raw.ok) return { ok: false, detail: `upstream fixed? remove the xfail (it passed): ${raw.detail}` };
  if (known) return { ok: true, detail: `XFAIL (${XFAIL_WHY}): ${raw.detail}` };
  return { ok: false, detail: `not the known failure: ${raw.detail}` };
}

/** Both phones' VTAs refused the room's profile as signed by the VTC: `"status":"absent"`, `"reason":"signature"`. */
export function profileRefused(phonesRead) {
  return (
    phonesRead.length === 2 &&
    phonesRead.every((l) => /"reason":"signature"/.test(l) && /"status":"absent"/.test(l) && /"rejected":\[\{"author":"did:webvh:[^"]+:vtc\./.test(l))
  );
}

/** Neither phone was offered the name editor (the values `nameOffered` gave, both false). */
export const noEditor = (offered) => offered.ok && offered.values.length === 2 && offered.values.every((v) => v === false);

/** Both phones saw the other's post, labelled "Member …" and with no room name. */
export function memberLabels(atA, atB) {
  return [atA, atB].every((at) => at?.theirPost && (at.labels ?? []).some((t) => t.startsWith("Member …")) && !(at.labels ?? []).some((t) => t.includes("(their name here)")));
}
