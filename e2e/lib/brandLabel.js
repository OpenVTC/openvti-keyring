// The app's name as the active brand pack gives it, and the testID the app derives from a label.
//
// A label that carries {{appName}} (the welcome slide's "Learn more about the {{appName}} project") gives a different
// testID in each brand, so a driver builds that id here instead of naming one brand's. The name is the one the bundle
// was built with: brands/active.json names the pack, and its brand.json carries identity.appName (app/metro/brandPack.js
// reads the same two files). testIdFromLabel is packages/core/src/utils/testable.ts's testIdForAccessabilityLabel.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

export const activeAppName = (root = REPO) => {
  const { brand } = JSON.parse(readFileSync(path.join(root, "brands", "active.json"), "utf8"));
  const name = JSON.parse(readFileSync(path.join(root, "brands", brand, "brand.json"), "utf8"))?.identity?.appName;
  if (typeof name !== "string" || !name) throw new Error(`brands/${brand}/brand.json has no identity.appName`);
  return name;
};

export const testIdFromLabel = (label) =>
  label
    ? label
        .split(" ")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ")
        .replace(/\s/g, "")
    : "";
