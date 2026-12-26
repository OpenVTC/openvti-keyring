import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { activeAppName, testIdFromLabel } from "./brandLabel.js";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

test("a label becomes the testID the app gives it", () => {
  assert.equal(testIdFromLabel("Learn more about the OpenVTI Keyring project"), "LearnMoreAboutTheOpenVTIKeyringProject");
  assert.equal(testIdFromLabel("Learn more about the Example Wallet project"), "LearnMoreAboutTheExampleWalletProject");
  assert.equal(testIdFromLabel(""), "");
});

test("the app's own rule is the one copied here", () => {
  const src = readFileSync(path.join(repo, "packages/core/src/utils/testable.ts"), "utf8");
  for (const part of [".split(' ')", "word.charAt(0).toUpperCase() + word.slice(1)", ".join(' ')", ".replace(/\\s/g, '')"])
    assert.ok(src.includes(part), `testable.ts no longer has ${part}: bring testIdFromLabel in step`);
});

test("the name comes from the pack brands/active.json names", () => {
  const root = mkdtempSync(path.join(tmpdir(), "brand-label-"));
  try {
    mkdirSync(path.join(root, "brands", "example"), { recursive: true });
    writeFileSync(path.join(root, "brands", "active.json"), JSON.stringify({ brand: "example" }));
    writeFileSync(path.join(root, "brands", "example", "brand.json"), JSON.stringify({ identity: { appName: "Example Wallet" } }));
    assert.equal(activeAppName(root), "Example Wallet");
    writeFileSync(path.join(root, "brands", "example", "brand.json"), JSON.stringify({ identity: {} }));
    assert.throws(() => activeAppName(root), /no identity\.appName/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("in this repository it is the active pack's name", () => {
  const { brand } = JSON.parse(readFileSync(path.join(repo, "brands/active.json"), "utf8"));
  const want = JSON.parse(readFileSync(path.join(repo, "brands", brand, "brand.json"), "utf8")).identity.appName;
  assert.equal(activeAppName(), want);
});
