import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileP = promisify(execFile);

export async function runAdapterStatus(opts: { timeoutMs?: number } = {}): Promise<{
  code: number;
  stdout: string;
  stderr: string;
}> {
  try {
    const { stdout, stderr } = await execFileP("npx", ["-y", "codex-computer-use-mcp", "--status"], {
      timeout: opts.timeoutMs ?? 60_000,
    });
    return { code: 0, stdout, stderr };
  } catch (error) {
    const e = error as { code?: number; stdout?: string; stderr?: string; message?: string };
    return { code: e.code ?? 1, stdout: e.stdout ?? "", stderr: e.stderr ?? e.message ?? String(error) };
  }
}

export async function runTestCommand(): Promise<number> {
  const result = await runAdapterStatus();
  if (result.stdout.trim()) console.log(result.stdout.trim());
  if (result.stderr.trim()) console.error(result.stderr.trim());
  return result.code === 0 ? 0 : 1;
}
