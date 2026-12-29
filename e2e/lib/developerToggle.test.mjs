// node --test e2e/lib/developerToggle.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { switchCheckedInSource, switchState, toggleAction } from "./developerToggle.js";

test("android: the Switch's checked attribute is the state", () => {
  assert.equal(switchState({ platform: "android", checked: "true" }), true);
  assert.equal(switchState({ platform: "android", checked: "false" }), false);
  assert.equal(switchState({ platform: "android", checked: null }), null);
  // the row's own value is not consulted on android
  assert.equal(switchState({ platform: "android", checked: undefined, value: "on" }), null);
});

test("ios: the row's accessibilityValue is the state", () => {
  assert.equal(switchState({ platform: "ios", value: "on" }), true);
  assert.equal(switchState({ platform: "ios", value: " Off " }), false);
  assert.equal(switchState({ platform: "ios", value: "1" }), true);
  assert.equal(switchState({ platform: "ios", value: "" }), null);
  assert.equal(switchState({ platform: "ios", value: undefined }), null);
});

test("a switch already where the run wants it is left alone", () => {
  assert.equal(toggleAction(true, true), "leave");
  assert.equal(toggleAction(false, false), "leave");
});

test("a switch that disagrees is tapped", () => {
  assert.equal(toggleAction(false, true), "tap");
  assert.equal(toggleAction(true, false), "tap");
});

test("CONTROL: an unreadable switch is never tapped blind", () => {
  assert.equal(toggleAction(null, true), "assume");
  assert.equal(toggleAction(undefined, true), "assume");
});

const row = (id, checked, { sibling = false } = {}) => {
  const sw = `<android.widget.Switch index="1" package="org.openvti.keyring" class="android.widget.Switch" text="" checkable="true" checked="${checked}" clickable="true" />`;
  const open = `<android.view.ViewGroup index="0" package="org.openvti.keyring" class="android.view.ViewGroup" text="" resource-id="com.ariesbifold:id/${id}" checkable="false" checked="false" clickable="true">`;
  return sibling ? `${open}<android.widget.TextView text="label" /></android.view.ViewGroup>${sw}` : `${open}<android.widget.TextView text="label" />${sw}</android.view.ViewGroup>`;
};

test("android, from the page source: the Switch inside the row is the state", () => {
  const page = `<hierarchy>${row("ToggleA", "true")}${row("ToggleEnableRoomNameWriting", "false")}${row("ToggleC", "true")}</hierarchy>`;
  assert.equal(switchCheckedInSource(page, "ToggleEnableRoomNameWriting"), "false");
  assert.equal(switchCheckedInSource(page, "ToggleA"), "true");
});

test("android, from the page source: a Switch drawn beside the row, before the next row, counts", () => {
  const page = `<hierarchy>${row("ToggleEnableRoomNameWriting", "true", { sibling: true })}${row("ToggleC", "false")}</hierarchy>`;
  assert.equal(switchCheckedInSource(page, "ToggleEnableRoomNameWriting"), "true");
});

test("CONTROL, from the page source: the next row's Switch is never taken, and a missing row reads null", () => {
  const noSwitch = `<android.view.ViewGroup resource-id="com.ariesbifold:id/ToggleEnableRoomNameWriting" checked="false"><android.widget.TextView text="label" /></android.view.ViewGroup>`;
  assert.equal(switchCheckedInSource(`<hierarchy>${noSwitch}${row("ToggleC", "true")}</hierarchy>`, "ToggleEnableRoomNameWriting"), null);
  assert.equal(switchCheckedInSource(`<hierarchy>${row("ToggleC", "true")}</hierarchy>`, "ToggleEnableRoomNameWriting"), null);
  assert.equal(switchCheckedInSource("", "ToggleEnableRoomNameWriting"), null);
  // The row's own checked="false" (a ViewGroup's) is not the switch's state.
  assert.equal(switchCheckedInSource(`<hierarchy>${noSwitch}</hierarchy>`, "ToggleEnableRoomNameWriting"), null);
});

test("android, from a real page source (a cloud emulator's Developer options): each row's own Switch", () => {
  // Three rows of the Developer screen as UiAutomator2 dumped them: the room-names switch on, the one above it off.
  const page = readFileSync(new URL("./testing/developer-switches.android.xml", import.meta.url), "utf8");
  assert.equal(switchCheckedInSource(page, "ToggleEnableRoomNameWriting"), "true");
  assert.equal(switchCheckedInSource(page, "ToggleEnableOpenIdLinks"), "false");
  assert.equal(switchCheckedInSource(page, "DeveloperLinkedAgentsPreview"), null);
});
