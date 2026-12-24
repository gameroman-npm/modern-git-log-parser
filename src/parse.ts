import { spawn as defaultSpawn } from "node:child_process";
import type {
  ChildProcessWithoutNullStreams,
  SpawnOptionsWithoutStdio,
} from "node:child_process";
import { Readable } from "node:stream";

import * as fields from "./fields";
import type { FieldSpec } from "./fields";
import { FIELD, parseRecord } from "./record";
import type { CommitRecord, ParsedRecord } from "./record";

export type GitLogConfigValue = string | number | boolean | bigint | Date;

export interface GitLogConfig {
  _?: GitLogConfigValue | readonly GitLogConfigValue[];
  [key: string]:
    | GitLogConfigValue
    | readonly GitLogConfigValue[]
    | null
    | undefined;
}

export type SpawnImpl = (
  command: string,
  args: readonly string[],
  options?: SpawnOptionsWithoutStdio,
) => ChildProcessWithoutNullStreams;

export interface CommitStream extends Readable {
  [Symbol.asyncIterator](): NodeJS.AsyncIterator<CommitRecord>;
}

const END = "==END==\n";

function formatArgv(object: GitLogConfig): string[] {
  const argv: string[] = [];

  for (const key of Object.keys(object)) {
    if (key === "_") continue;
    const value = object[key];
    if (!value) continue;

    const flag = key.length === 1 ? `-${key}` : `--${key}`;
    if (key.length === 1) {
      argv.push(flag);
      if (value !== true) {
        argv.push(String(value));
      }
    } else if (value === true) {
      argv.push(flag);
    } else {
      argv.push(`${flag}=${String(value)}`);
    }
  }

  const positional = object._;
  if (positional) {
    const values = Array.isArray(positional) ? positional : [positional];
    for (const value of values) {
      argv.push(String(value));
    }
  }

  return argv;
}

function format(fieldMap: readonly FieldSpec[]): string {
  return `${fieldMap.map((field) => `%${field.key}`).join(FIELD)}${END}`;
}

function log(
  args: readonly string[],
  options: SpawnOptionsWithoutStdio | undefined,
  spawnImpl: SpawnImpl,
): Readable {
  const child = spawnImpl("git", ["log", ...args], options);
  const stderr: Buffer[] = [];

  child.stderr.on("data", (chunk: Buffer) => {
    stderr.push(chunk);
  });
  child.on("close", (code: number | null) => {
    if (code !== 0) {
      child.stdout.emit(
        "error",
        new Error(`git log failed:\n\n${Buffer.concat(stderr).toString()}`),
      );
    }
  });

  return child.stdout;
}

function args(config: GitLogConfig, fieldMap: readonly FieldSpec[]): string[] {
  return formatArgv({ ...config, format: format(fieldMap) });
}

async function* parseCommits(
  source: AsyncIterable<Buffer | string>,
  fieldMap: readonly FieldSpec[],
): AsyncGenerator<ParsedRecord, void, unknown> {
  let buffer = "";

  for await (const chunk of source) {
    buffer += typeof chunk === "string" ? chunk : chunk.toString("utf8");

    let idx;
    while ((idx = buffer.indexOf(END)) !== -1) {
      const rawRecord = buffer.slice(0, idx);
      buffer = buffer.slice(idx + END.length);
      if (rawRecord) {
        yield parseRecord(rawRecord, fieldMap);
      }
    }
  }

  const tail = buffer.trim();
  if (tail) {
    yield parseRecord(tail, fieldMap);
  }
}

export function parseStream(
  config: GitLogConfig = {},
  options?: SpawnOptionsWithoutStdio,
  spawnImpl: SpawnImpl = defaultSpawn,
): CommitStream {
  const map = fields.map();
  const stdout = log(args(config, map), options, spawnImpl);
  const out = Readable.from(parseCommits(stdout, map), { objectMode: true });

  const onError = (err: Error) => {
    if (!out.destroyed) {
      out.destroy(err);
    }
  };

  stdout.on("error", onError);
  out.once("close", () => {
    stdout.off("error", onError);
  });

  return out;
}
