import type { SpawnOptionsWithoutStdio } from "node:child_process";

import * as fieldsModule from "./fields";
import type { GitLogFields } from "./fields";
import { parseStream } from "./parse";
import type { CommitStream, GitLogConfig } from "./parse";

export type { CommitRecord } from "./record";

const fields: GitLogFields = fieldsModule.config;

export function parse(
  config: GitLogConfig = {},
  options?: SpawnOptionsWithoutStdio,
): CommitStream {
  return parseStream(config, options);
}

export { fields };
