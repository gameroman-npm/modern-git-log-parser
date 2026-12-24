import type { FieldSpec } from "./fields";

export const FIELD = "==FIELD==";

export interface CommitRef {
  long: string;
  short: string;
}

export interface CommitIdentity {
  name: string;
  email: string;
  date: Date;
}

export interface CommitRecord {
  commit: CommitRef;
  tree: CommitRef;
  author: CommitIdentity;
  committer: CommitIdentity;
  subject: string;
  body: string;
}

export type ParsedRecord = Record<string, unknown>;

function setByPath(
  target: ParsedRecord,
  path: readonly string[] | string,
  value: unknown,
): void {
  const keys = Array.isArray(path) ? path : String(path).split(".");
  let curr = target;

  for (let i = 0; i < keys.length - 1; i++) {
    const key = keys[i];
    if (key === undefined) continue;
    const next = curr[key];
    if (next === undefined || next === null || typeof next !== "object") {
      const child: ParsedRecord = {};
      curr[key] = child;
      curr = child;
    } else {
      curr = next as ParsedRecord;
    }
  }

  const last = keys[keys.length - 1];
  if (last !== undefined) {
    curr[last] = value;
  }
}

export function parseRecord(
  rawRecord: string,
  fieldMap: readonly FieldSpec[],
): ParsedRecord {
  const values = rawRecord.split(FIELD);
  const record: ParsedRecord = {};

  fieldMap.forEach((field, i) => {
    const raw = values[i] ?? "";
    const value = field.type ? new field.type(raw) : raw;
    setByPath(record, field.path, value);
  });

  return record;
}
