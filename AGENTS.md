# Working in this repository

## Package manager

Always use **pnpm**. Never `npm` or `yarn`, for any command. The version is pinned by
`packageManager` in `package.json`, and `pnpm-lock.yaml` is the only lockfile.

## Checks

`pnpm check` is the gate. Run it before committing. It runs more than `tsc` and
`eslint`: `check:knip` catches unused files, exports and dependencies, and
`check:audit` catches vulnerable packages.

## Fixing audit failures

`check:audit` fails when `pnpm audit` reports an advisory. Clearing it is mostly
mechanical, and `pnpm audit --fix` does the first pass, but what it writes always
needs reviewing by hand before it works.

Note that Renovate does not help here: `renovate.json` disables the
`pnpm.overrides` and `pnpm-workspace.overrides` dep types, so nothing bumps an
override target automatically. Whatever gets written into `pnpm-workspace.yaml`
stays there until someone changes it by hand, which is what makes the fix-ups in
step 3 matter.

1. From an up-to-date `master`, run `pnpm audit` and keep the output. The boxed
   table goes verbatim into the commit message and the PR body under a
   `To address:` line, so reviewers can see what was being fixed without rerunning
   anything.
2. Branch (`chore/audit-<packages>`), then `pnpm audit --fix` followed by
   `pnpm install`.
3. Read the `pnpm-workspace.yaml` diff and fix up what `--fix` appended — this
   step is load-bearing, not tidying:
   - **Fold each new entry into the existing entry for that package** rather than
     leaving both, keeping the list sorted. `--fix` only ever appends, and pnpm
     applies the first matching override, so a stale narrower range sorted above
     the appended one wins and the fix silently does nothing:
     `minimatch@<11.0.1: ^11.0.1` sorts above
     `minimatch@>=7.4.0 <=11.0.7: ^11.0.8` and beats it. Collapsing both to
     `minimatch@<11.0.8: ^11.0.8` is what actually fixes it.
   - **Check the target is a range, not an exact version.** Both `^11.0.8` and
     `">=4.0.8"` styles are in use here and either is fine — these targets are
     floors. An exact version clears today's advisory and then holds the package
     there, blocking later upgrades including its own next security fix, and since
     Renovate ignores overrides nothing will ever lift it. The exact versions in
     `package.json` are the opposite: deliberate pins, kept current by Renovate.
   - **Drop entries that are now obsolete.** `pnpm install` lists them:
     `[WARN] n overrides matched no dependency: …`. Remove those and quote the
     warning in the commit message.
   - **Check `minimumReleaseAgeExclude`.** Entries only exist to let a
     just-published fix through the `minimumReleaseAge` quarantine, and go stale
     once that version ages past the window; compare
     `pnpm info <pkg> time --json` against the window before leaving one in. If
     `pnpm install` can't resolve a fix because it is still quarantined, add the
     exact version here.
4. `pnpm install` again, then confirm `pnpm audit` reports no known
   vulnerabilities and `pnpm check` passes.
5. Open a draft PR (`gh pr create --draft`) titled
   `chore(audit): upgrade <packages>`, with the step 1 output and a note on any
   override consolidation. Marking a PR ready for review is the author's call, so
   never open one straight to ready-for-review. See #1816 and #1818.
