import { spawn } from "node:child_process";
import { COMPUTER_USE_SERVER } from "../clients/types.ts";

/** The MCP server this command exposes: the computer-use adapter. */
export function serveArgs(): { command: string; args: string[] } {
  return { command: COMPUTER_USE_SERVER.command, args: COMPUTER_USE_SERVER.args };
}

/** Run the MCP server on stdio (passthrough). Resolves with its exit code. */
export function runServe(): Promise<number> {
  const { command, args } = serveArgs();
  return new Promise((resolve) => {
    const child = spawn(command, args, { stdio: "inherit" });
    child.on("exit", (code) => resolve(code ?? 1));
    child.on("error", () => resolve(1));
  });
}
