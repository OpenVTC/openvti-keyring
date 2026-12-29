// The port knobs that let several checkouts run e2e on one machine. Each default
// must stay what it was before the knob existed, so a single checkout is unchanged.
import { test } from "node:test";
import assert from "node:assert/strict";
import { androidCaps, androidDeviceCaps, iosDeviceCaps } from "./config.js";

const KNOBS = ["ANDROID_SYSTEM_PORT", "ANDROID_AVD", "ANDROID_AVD2", "WDA_LOCAL_PORT", "IOS_TEAM_ID", "IOS_WDA_BUNDLE_ID"];

function withEnv(env, fn) {
  const saved = Object.fromEntries(KNOBS.map((k) => [k, process.env[k]]));
  for (const k of KNOBS) delete process.env[k];
  Object.assign(process.env, env);
  try {
    return fn();
  } finally {
    for (const k of KNOBS) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  }
}

test("Android systemPort defaults to 8200 for emulators and phones", () => {
  withEnv({}, () => {
    assert.equal(androidCaps()["appium:systemPort"], 8200);
    assert.equal(androidDeviceCaps("serial")["appium:systemPort"], 8200);
  });
});

test("ANDROID_SYSTEM_PORT moves the Android systemPort", () => {
  withEnv({ ANDROID_SYSTEM_PORT: "8210" }, () => {
    assert.equal(androidCaps()["appium:systemPort"], 8210);
    assert.equal(androidDeviceCaps("serial")["appium:systemPort"], 8210);
  });
});

test("the second emulator's session gets its own systemPort, the next one", () => {
  withEnv({ ANDROID_AVD: "Pixel_8_API_33", ANDROID_AVD2: "Pixel_8_API_33_b" }, () => {
    assert.equal(androidCaps()["appium:systemPort"], 8200);
    assert.equal(androidCaps("Pixel_8_API_33")["appium:systemPort"], 8200);
    assert.equal(androidCaps("Pixel_8_API_33_b")["appium:systemPort"], 8201);
  });
  withEnv({ ANDROID_SYSTEM_PORT: "8210", ANDROID_AVD2: "Pixel_8_API_33_b" }, () => {
    assert.equal(androidCaps()["appium:systemPort"], 8210);
    assert.equal(androidCaps("Pixel_8_API_33_b")["appium:systemPort"], 8211);
  });
  // One AVD named twice is one emulator: one session at a time, the base port.
  withEnv({ ANDROID_AVD: "Same_AVD", ANDROID_AVD2: "Same_AVD" }, () => {
    assert.equal(androidCaps("Same_AVD")["appium:systemPort"], 8200);
  });
});

test("real-device iOS wdaLocalPort defaults to 8123, follows WDA_LOCAL_PORT, and a caller's port wins", () => {
  withEnv({ IOS_TEAM_ID: "ABCDE12345" }, () => {
    assert.equal(iosDeviceCaps("udid")["appium:wdaLocalPort"], 8123);
  });
  withEnv({ IOS_TEAM_ID: "ABCDE12345", WDA_LOCAL_PORT: "8110" }, () => {
    assert.equal(iosDeviceCaps("udid")["appium:wdaLocalPort"], 8110);
    assert.equal(iosDeviceCaps("udid", { wdaLocalPort: 8130 })["appium:wdaLocalPort"], 8130);
  });
});

test("a real-device iOS run signs with the developer's own team: none is assumed", () => {
  withEnv({}, () => {
    assert.throws(() => iosDeviceCaps("udid"), /IOS_TEAM_ID is not set/);
  });
  withEnv({ IOS_TEAM_ID: "ABCDE12345" }, () => {
    const caps = iosDeviceCaps("udid");
    assert.equal(caps["appium:xcodeOrgId"], "ABCDE12345");
    assert.equal(caps["appium:updatedWDABundleId"], "org.openvti.keyring.WebDriverAgentRunner");
  });
  withEnv({ IOS_TEAM_ID: "ABCDE12345", IOS_WDA_BUNDLE_ID: "org.example.wda" }, () => {
    assert.equal(iosDeviceCaps("udid")["appium:updatedWDABundleId"], "org.example.wda");
  });
});
