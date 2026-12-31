#!/usr/bin/env node
/**
 * What the stand-in `claude` runs (e2e/cloud/room-agent-android.sh): the part of a headless Claude turn the agent's
 * daemon relies on, with no model. It starts the MCP server the daemon's `--mcp-config` names (the plugin's own
 * `serve --room --no-channel`), calls `room_inbox`, and answers every event that carries a token `rk-<letters>` with
 * one `room_reply`: "Room stub reply to rk-<letters>". Everything it saw and did goes to /plug/room-turns.jsonl, one
 * line per step. Exit 0 when every reply was queued, 1 otherwise.
 */
import { spawn } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";

const LOG = "/plug/room-turns.jsonl";
const note = (o) => appendFileSync(LOG, `${JSON.stringify({ at: new Date().toISOString(), ...o })}\n`);
const argv = process.argv.slice(2);
const cfgPath = argv[argv.indexOf("--mcp-config") + 1];
if (!cfgPath || argv.indexOf("--mcp-config") < 0) {
  note({ step: "start", error: "no --mcp-config in the arguments", argv });
  process.exit(1);
}
const servers = JSON.parse(readFileSync(cfgPath, "utf8")).mcpServers ?? {};
const [name, server] = Object.entries(servers)[0] ?? [];
if (!server) {
  note({ step: "start", error: `no server in ${cfgPath}` });
  process.exit(1);
}
// The daemon clears the turn's environment; the room server reads the plugin's key store, which on this headless box
// is the SDK's file store (as the job's container sets for every plugin command).
const env = { ...process.env, ...(server.env ?? {}), VTI_SECURE_STORE: process.env.VTI_SECURE_STORE || "file" };
note({ step: "start", server: name, command: server.command, args: server.args, addedSecureStore: !process.env.VTI_SECURE_STORE });
const child = spawn(server.command, server.args ?? [], { env, stdio: ["pipe", "pipe", "pipe"] });
let stderr = "";
child.stderr.on("data", (c) => (stderr += c.toString()));
let buf = "";
const waiting = new Map();
child.stdout.on("data", (c) => {
  buf += c.toString();
  for (let i; (i = buf.indexOf("\n")) >= 0; ) {
    const line = buf.slice(0, i).trim();
    buf = buf.slice(i + 1);
    if (!line) continue;
    let msg;
    try {
      msg = JSON.parse(line);
    } catch {
      continue;
    }
    if (msg.id !== undefined && waiting.has(msg.id)) {
      waiting.get(msg.id)(msg);
      waiting.delete(msg.id);
    }
  }
});
let nextId = 1;
const rpc = (method, params) =>
  new Promise((resolve, reject) => {
    const id = nextId++;
    const timer = setTimeout(() => reject(new Error(`${method}: no answer in 60 s; server stderr: ${stderr.slice(-400)}`)), 60_000);
    waiting.set(id, (m) => {
      clearTimeout(timer);
      resolve(m);
    });
    child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`);
  });
const notify = (method, params) => child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", method, ...(params ? { params } : {}) })}\n`);
child.on("exit", (code) => {
  for (const r of waiting.values()) r({ error: { message: `the server exited ${code}; stderr: ${stderr.slice(-400)}` } });
});

let failed = 0;
try {
  const init = await rpc("initialize", { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "ci-stand-in-claude", version: "0" } });
  if (init.error) throw new Error(`initialize: ${init.error.message}`);
  notify("notifications/initialized");
  const inbox = await rpc("tools/call", { name: "room_inbox", arguments: {} });
  if (inbox.error) throw new Error(`room_inbox: ${inbox.error.message}`);
  const text = inbox.result?.content?.find((c) => c.type === "text")?.text ?? "[]";
  let views;
  try {
    views = JSON.parse(text);
  } catch {
    views = [];
  }
  if (!Array.isArray(views)) views = views?.events ?? views?.items ?? [];
  note({ step: "room_inbox", count: views.length, views });
  for (const v of views) {
    const token = (JSON.stringify(v).match(/\brk-[a-z0-9]+\b/) || [])[0];
    if (!token || !v.id) {
      note({ step: "skip", id: v.id, why: token ? "no id" : "no rk- token" });
      continue;
    }
    const reply = `Room stub reply to ${token}`;
    const r = await rpc("tools/call", { name: "room_reply", arguments: { mention: String(v.id), text: reply } });
    const ok = !r.error && !r.result?.isError;
    if (!ok) failed++;
    note({ step: "room_reply", id: v.id, token, reply, ok, answer: r.error ?? r.result });
  }
} catch (e) {
  failed++;
  note({ step: "error", error: e.message });
}
child.stdin.end();
await new Promise((r) => setTimeout(r, 1500));
if (child.exitCode === null) child.kill("SIGTERM");
note({ step: "end", failed, serverExit: child.exitCode, serverStderr: stderr.slice(-600) });
process.exit(failed ? 1 : 0);
