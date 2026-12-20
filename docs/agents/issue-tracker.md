# Issue tracker: GitHub

Issues and specs for this repo live as GitHub issues on
`San-Diego-Fine-Woodworkers-Association/Digital-Services`. Use the `gh` CLI for all operations.
(This repo used to track work in Linear. It doesn't any more.)

## Conventions

- **Create an issue**: `gh issue create --title "..." --body "..."`. Use a heredoc for multi-line bodies.
- **Read an issue**: `gh issue view <number> --comments`.
- **List issues**: `gh issue list --state open --json number,title,body,labels --jq '[.[] | {number, title, labels: [.labels[].name]}]'`, with `--label` and `--state` filters as needed.
- **Comment on an issue**: `gh issue comment <number> --body "..."`
- **Apply / remove labels**: `gh issue edit <number> --add-label "..."` / `--remove-label "..."`
- **Close**: `gh issue close <number> --comment "..."`
- **Titles** start with the kind of work: `Research:`, `Decide:`, `Build:`, `Task:`, or `Epic:` for a parent issue.

Infer the repo from `git remote -v`; `gh` does this automatically when run inside a clone.

GitHub shares one number space across issues and PRs, so a bare `#42` may be either: resolve with
`gh pr view 42` and fall back to `gh issue view 42`.

## When a skill says "publish to the issue tracker"

Create a GitHub issue.

## When a skill says "fetch the relevant ticket"

Run `gh issue view <number> --comments`.

## Epics: a parent issue with sub-issues

An **epic** is one issue titled `Epic: …` whose body holds the destination, the why, the
phases and the ground rules. Its tickets are GitHub **sub-issues**, so the epic shows a progress
bar and lists its children in order. Example: #38.

- **Add a child**: `gh api --method POST repos/<owner>/<repo>/issues/<epic>/sub_issues -F sub_issue_id=<child-db-id>`.
- **Database id**: `<…-db-id>` is the issue's numeric database id (`gh api repos/<owner>/<repo>/issues/<n> --jq .id`), _not_ its `#number` or `node_id`.
- **Child body**: starts with `Part of #<epic> · Phase <n>`, and says which repo the code lives in when it isn't this one.
- **Blocking**: GitHub's native issue dependencies:
  `gh api --method POST repos/<owner>/<repo>/issues/<child>/dependencies/blocked_by -F issue_id=<blocker-db-id>`.
  Also end the child body with a `**Blocked by:** #<n>, #<n>` line for readers. A ticket is
  unblocked when every blocker is closed (`issue_dependencies_summary.blocked_by` is 0).
- **Superseding issues elsewhere**: when an epic absorbs tickets from another repo, close each old
  ticket with a comment pointing to the issue that took it over.

## Wayfinding operations

Used by `/wayfinder`. The **map** is an epic as above; **children** are its sub-issues.

- **Map**: the epic issue, holding the Notes / Decisions-so-far / Fog write-up in its body.
- **Child ticket**: a sub-issue of the map. Optional labels `wayfinder:<type>` (`research`/`prototype`/`grilling`/`task`), created on first use. The title prefix already carries the type. Once claimed, the ticket is assigned to the driving dev.
- **Frontier query**: list the map's open sub-issues (`gh api repos/<owner>/<repo>/issues/<map>/sub_issues`), drop any with an open blocker or an assignee; first in map order wins.
- **Claim**: `gh issue edit <n> --add-assignee @me`, the session's first write.
- **Resolve**: `gh issue comment <n> --body "<answer>"`, then `gh issue close <n>`, then append a pointer (gist + link) to the map's Decisions-so-far.
