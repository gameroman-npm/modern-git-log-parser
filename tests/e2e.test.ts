import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it, before, after } from "node:test";

import { parse } from "modern-git-log-parser";

const emptyConfigPath = join(tmpdir(), "empty-gitconfig"); // or writeFileSync(emptyConfigPath, "")

function git(cwd, args, extraEnv = {}) {
  const finalArgs =
    args[0] === "commit" && !args.includes("--no-gpg-sign")
      ? ["commit", "--no-gpg-sign", ...args.slice(1)]
      : args;

  return execFileSync("git", finalArgs, {
    cwd,
    encoding: "utf8",
    env: {
      ...process.env,
      HOME: cwd, // also stops ~/.gitconfig / ~/.git-credentials lookups
      XDG_CONFIG_HOME: cwd,
      GIT_CONFIG_NOSYSTEM: "1",
      GIT_CONFIG_GLOBAL: emptyConfigPath, // Git 2.32+
      GIT_AUTHOR_NAME: "Test User",
      GIT_AUTHOR_EMAIL: "test@example.com",
      GIT_COMMITTER_NAME: "Test User",
      GIT_COMMITTER_EMAIL: "test@example.com",
      ...extraEnv,
    },
  });
}

async function collect(stream) {
  const out = [];
  for await (const item of stream) out.push(item);
  return out;
}

describe("git-log-parser e2e (temp repo)", () => {
  let repoDir;

  before(() => {
    repoDir = mkdtempSync(join(tmpdir(), "git-log-parser-e2e-"));
    git(repoDir, ["init", "-b", "main"]);

    writeFileSync(join(repoDir, "notes.txt"), "first\n");
    git(repoDir, ["add", "notes.txt"]);
    git(repoDir, ["commit", "-m", "Initial note"], {
      GIT_AUTHOR_DATE: "2025-01-01T00:00:00Z",
      GIT_COMMITTER_DATE: "2025-01-01T00:00:00Z",
    });

    writeFileSync(join(repoDir, "notes.txt"), "first\nsecond\n");
    git(repoDir, ["add", "notes.txt"]);
    git(
      repoDir,
      ["commit", "-m", "Update note\n\nBody line with ==END== inside"],
      {
        GIT_AUTHOR_DATE: "2025-01-02T12:30:00Z",
        GIT_COMMITTER_DATE: "2025-01-02T12:30:00Z",
      },
    );
  });

  after(() => {
    rmSync(repoDir, { recursive: true, force: true });
  });

  it("parses real commits, dates, and bodies containing delimiters", async () => {
    // Assumes parse/options supports cwd; if not, test via a wrapper/child process
    const commits = await collect(
      parse({ _: ["--", "notes.txt"] }, { cwd: repoDir }),
    );

    assert.equal(commits.length, 2);
    assert.equal(commits[0].subject, "Update note");
    assert.match(commits[0].body ?? "", /==END==/);
    assert.equal(
      commits[0].author.date.toISOString(),
      "2025-01-02T12:30:00.000Z",
    );
    assert.equal(commits[1].subject, "Initial note");
  });
});
