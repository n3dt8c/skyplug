import { test } from "node:test";
import assert from "node:assert/strict";
import { parseArgs } from "../src/cli.ts";

test("parses command and repeated --client", () => {
  assert.deepEqual(parseArgs(["init", "--client", "opencode", "--client", "cursor", "--dry-run"]),
    { command: "init", clients: ["opencode", "cursor"], dryRun: true, yes: false });
});

test("defaults to help with no args", () => {
  assert.equal(parseArgs([]).command, "help");
});

test("--version wins", () => {
  assert.equal(parseArgs(["--version"]).command, "version");
});

test("--help wins over a command", () => {
  assert.equal(parseArgs(["init", "--help"]).command, "help");
});

test("help is a known command", () => {
  assert.equal(parseArgs(["help"]).command, "help");
});

test("invalid options produce a friendly error", () => {
  assert.throws(() => parseArgs(["--bogus"]), /Invalid arguments/);
});
