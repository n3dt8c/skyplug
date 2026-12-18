import { existsSync, readFileSync } from "node:fs";
import {
  applyEdits,
  findNodeAtLocation,
  getNodeValue,
  modify,
  parse,
  parseTree,
  type ParseError,
} from "jsonc-parser";
import { writeFileAtomic } from "./atomic-write.ts";
import { backupFile } from "./backup.ts";

export type JsonPath = (string | number)[];

/** Parse a JSONC file (comments and trailing commas allowed). Missing file parses as `{}`. */
export function readJsonc(file: string): unknown {
  const text = existsSync(file) ? readFileSync(file, "utf8") : "{}";
  const errors: ParseError[] = [];
  const value = parse(text, errors, { allowTrailingComma: true });
  if (errors.length > 0) {
    const first = errors[0];
    throw new SyntaxError(`Invalid JSONC in ${file} at offset ${first.offset} (error code ${first.error})`);
  }
  return value;
}

/**
 * Set a value in a JSONC file while preserving comments and formatting.
 * Returns true when the file changed.
 */
export function setJsoncValue(file: string, jsonPath: JsonPath, value: unknown): boolean {
  const text = existsSync(file) ? readFileSync(file, "utf8") : "{}";

  const tree = parseTree(text, [], { allowTrailingComma: true });
  const node = tree ? findNodeAtLocation(tree, jsonPath) : undefined;
  if (node && JSON.stringify(getNodeValue(node)) === JSON.stringify(value)) return false;

  const edits = modify(text, jsonPath, value, {
    formattingOptions: { insertSpaces: true, tabSize: 2 },
  });
  if (edits.length === 0) return false;
  backupFile(file);
  writeFileAtomic(file, applyEdits(text, edits));
  return true;
}
