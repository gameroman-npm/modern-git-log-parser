import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it, before, after } from "node:test";

import { parse } from "modern-git-log-parser";
import type { CommitRecord } from "modern-git-log-parser";

function gitEnv(
  emptyConfigPath: string,
  extraEnv: NodeJS.ProcessEnv = {},
): NodeJS.ProcessEnv {
  return {
    ...process.env,
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_GLOBAL: emptyConfigPath,
    GIT_AUTHOR_NAME: "Test User",
    GIT_AUTHOR_EMAIL: "test@example.com",
    GIT_COMMITTER_NAME: "Test User",
    GIT_COMMITTER_EMAIL: "test@example.com",
    ...extraEnv,
  };
}

function git(
  cwd: string,
  emptyConfigPath: string,
  args: string[],
  extraEnv: NodeJS.ProcessEnv = {},
): string {
  const finalArgs =
    args[0] === "commit" && !args.includes("--no-gpg-sign")
      ? ["commit", "--no-gpg-sign", ...args.slice(1)]
      : args;

  return execFileSync("git", finalArgs, {
    cwd,
    encoding: "utf8",
    env: gitEnv(emptyConfigPath, {
      HOME: cwd,
      XDG_CONFIG_HOME: cwd,
      ...extraEnv,
    }),
  });
}

async function collect(
  stream: AsyncIterable<CommitRecord>,
): Promise<CommitRecord[]> {
  const out: CommitRecord[] = [];
  for await (const item of stream) out.push(item);
  return out;
}

describe("git-log-parser e2e (temp repo)", () => {
  let repoDir: string;
  let emptyConfigPath: string;

  before(() => {
    repoDir = mkdtempSync(join(tmpdir(), "git-log-parser-e2e-"));
    emptyConfigPath = join(repoDir, "empty.gitconfig");
    writeFileSync(emptyConfigPath, "");

    git(repoDir, emptyConfigPath, ["init", "-b", "main"]);

    writeFileSync(join(repoDir, "notes.txt"), "first\n");
    git(repoDir, emptyConfigPath, ["add", "notes.txt"]);
    git(repoDir, emptyConfigPath, ["commit", "-m", "Initial note"], {
      GIT_AUTHOR_DATE: "2025-01-01T00:00:00Z",
      GIT_COMMITTER_DATE: "2025-01-01T00:00:00Z",
    });

    writeFileSync(join(repoDir, "notes.txt"), "first\nsecond\n");
    git(repoDir, emptyConfigPath, ["add", "notes.txt"]);
    git(
      repoDir,
      emptyConfigPath,
      ["commit", "-m", "Update note\n\nBody line with ==END== inside"],
      {
        GIT_AUTHOR_DATE: "2025-01-02T12:30:00Z",
        GIT_COMMITTER_DATE: "2025-01-02T12:30:00Z",
      },
    );
  });

  after(() => {
    if (repoDir) rmSync(repoDir, { recursive: true, force: true });
  });

  it("parses real commits, dates, and bodies containing delimiters", async () => {
    const commits = await collect(
      parse(
        { _: ["--", "notes.txt"] },
        { cwd: repoDir, env: gitEnv(emptyConfigPath) },
      ),
    );

    assert.equal(commits.length, 2);
    assert.equal(commits[0]?.subject, "Update note");
    assert.ok(commits[0].body.includes("==END=="));
    assert.equal(
      commits[0].author.date.toISOString(),
      "2025-01-02T12:30:00.000Z",
    );
    assert.equal(commits[1]?.subject, "Initial note");
    assert.equal(
      commits[1].author.date.toISOString(),
      "2025-01-01T00:00:00.000Z",
    );
  });
});
