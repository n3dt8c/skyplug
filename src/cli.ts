#!/usr/bin/env node
import { parseArgs as nodeParseArgs } from "node:util";
import { realpathSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { getPreset, PRESETS } from "./clients/index.ts";
import { genericPreset } from "./clients/generic.ts";
import { COMPUTER_USE_SERVER } from "./clients/types.ts";
import { runDoctor } from "./commands/doctor.ts";
import { runTestCommand } from "./commands/test.ts";
import { defaultRestoreFiles, runRestore } from "./commands/restore.ts";
import { runInit } from "./commands/init.ts";
import { runServe } from "./commands/serve.ts";
import { createInterface } from "node:readline/promises";

export type Command =
  | "init"
  | "doctor"
  | "test"
  | "serve"
  | "restore"
  | "print-config"
  | "help"
  | "version";

export interface ParsedArgs {
  command: Command;
  clients: string[];
  dryRun: boolean;
  yes: boolean;
}

const COMMANDS = new Set(["init", "doctor", "test", "serve", "restore", "print-config", "help"]);

export function parseArgs(argv: string[]): ParsedArgs {
  let parsed;
  try {
    parsed = nodeParseArgs({
      args: argv,
      options: {
        client: { type: "string", multiple: true },
        "dry-run": { type: "boolean" },
        yes: { type: "boolean" },
        version: { type: "boolean" },
        help: { type: "boolean" },
      },
      allowPositionals: true,
    });
  } catch (error) {
    throw new Error(`Invalid arguments: ${(error as Error).message}`);
  }
  const { values, positionals } = parsed;

  if (values.version) return { command: "version", clients: [], dryRun: false, yes: false };
  if (values.help) return { command: "help", clients: [], dryRun: false, yes: false };

  const pos = positionals[0];
  const command: Command = pos && COMMANDS.has(pos) ? (pos as Command) : "help";

  return {
    command,
    clients: values.client ?? [],
    dryRun: values["dry-run"] ?? false,
    yes: values.yes ?? false,
  };
}

function printUsage(stream: NodeJS.WriteStream = process.stdout): void {
  stream.write(`skyplug - Skydive/Sky computer use for every MCP client

Usage:
  skyplug <command> [options]

Commands:
  init          Configure Sky override and register the MCP server in clients
  doctor        Diagnose prerequisites
  test          Verify the computer-use adapter answers
  serve         Run the computer-use MCP server on stdio
  restore       Restore the newest backups of touched config files
  print-config  Print ready-made config snippets per client

Options:
  --client <id>  Target client (repeatable): opencode, claude, cursor, generic
  --dry-run      Show what would change, write nothing
  --yes          Skip confirmation prompts
  --version      Print version
  --help         Show this help
`);
}

async function main(argv: string[]): Promise<number> {
  let args: ParsedArgs;
  try {
    args = parseArgs(argv);
  } catch (error) {
    console.error((error as Error).message);
    printUsage(process.stderr);
    return 1;
  }

  switch (args.command) {
    case "version":
      console.log("skyplug 0.1.0");
      return 0;
    case "init":
      return await runInit({
        home: homedir(),
        stateDir: process.env.CODEX_COMPUTER_USE_HOME ?? join(homedir(), ".direct-computer-use"),
        clients: args.clients,
        dryRun: args.dryRun,
        yes: args.yes,
      });
    case "test":
      return await runTestCommand();
    case "serve":
      return await runServe();
    case "restore": {
      const stateDir = process.env.CODEX_COMPUTER_USE_HOME ?? join(homedir(), ".direct-computer-use");
      const files = defaultRestoreFiles(stateDir, homedir());
      if (!args.yes) {
        console.log("Will restore the newest backup for:");
        for (const f of files) console.log(`  ${f}`);
        const rl = createInterface({ input: process.stdin, output: process.stdout });
        const answer = await rl.question("Continue? [y/N] ");
        rl.close();
        if (!/^y(es)?$/i.test(answer.trim())) return 1;
      }
      for (const result of runRestore(files, { yes: args.yes })) {
        console.log(
          result.restoredFrom
            ? `restored ${result.file} from ${result.restoredFrom}`
            : `no backup for ${result.file}`,
        );
      }
      return 0;
    }
    case "doctor": {
      const stateDir = process.env.CODEX_COMPUTER_USE_HOME ?? join(homedir(), ".direct-computer-use");
      return await runDoctor({ home: homedir(), stateDir });
    }
    case "print-config": {
      const ids = args.clients.length > 0 ? args.clients : PRESETS.map((p) => p.id);
      for (const id of ids) {
        const preset = getPreset(id);
        if (!preset) {
          console.error(`unknown client: ${id}`);
          return 1;
        }
        console.log(`# ${preset.displayName} (${preset.id})`);
        if (preset.id === "generic") {
          console.log(genericPreset.printSnippet(COMPUTER_USE_SERVER));
        } else if (preset.id === "opencode") {
          console.log(`// in ${preset.configPath(homedir())}`);
          console.log(
            `"mcp": {\n  "computer-use": {\n    "type": "local",\n    "command": ["npx", "-y", "codex-computer-use-mcp"],\n    "enabled": true\n  }\n}`,
          );
        } else {
          console.log(`// in ${preset.configPath(homedir())}`);
          console.log(
            JSON.stringify(
              { mcpServers: { "computer-use": { command: COMPUTER_USE_SERVER.command, args: COMPUTER_USE_SERVER.args } } },
              null,
              2,
            ),
          );
        }
        console.log();
      }
      return 0;
    }
    case "help":
    default: {
      const pos = argv.find((a) => !a.startsWith("-"));
      const known = pos !== undefined && COMMANDS.has(pos);
      printUsage(known || pos === undefined ? process.stdout : process.stderr);
      return known || pos === undefined ? 0 : 1;
    }
  }
}

const invoked = process.argv[1] ? realpathSync(process.argv[1]) : "";
const self = fileURLToPath(import.meta.url);
if (invoked === self) {
  process.exit(await main(process.argv.slice(2)));
}
