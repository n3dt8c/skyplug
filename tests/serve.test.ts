import { test } from "node:test";
import assert from "node:assert/strict";
import { serveArgs } from "../src/commands/serve.ts";

test("serve runs the computer-use adapter", () => {
  assert.deepEqual(serveArgs(), { command: "npx", args: ["-y", "codex-computer-use-mcp"] });
});
