# Handover: run the daily ugcformats import on the server laptop

Paste this file into a Claude Code session (desktop app, Code tab) that runs ON THE LAPTOP (desktop-a5bebud), in the repo folder (C:\apps\tiktok-hook-finder, or wherever the laptop's checkout is).

## What it is
The Studio slideshow scout uses proven app carousels from ugcformats.com. Its connector shows 100 different posts a day, so a daily task pulls the next 100 (filters from state.json "query"; since 2026-12-13 emotional/self-help topics, sorted by saves) and `research/tiktok/ugc_image_framework/ugcf_library/append.mjs` appends them to `carousels.jsonl` and pushes only that folder to `origin master`. It works in its own worktree next to the repo (`<repo>_ugcf_push`), so the laptop's main checkout stays clean and `deploy/pull-deploy.ps1` keeps pulling. The owner approved this auto-push on 2026-12-12.

## Steps
1. Check the laptop can push: in the repo run `git fetch origin && git push --dry-run origin HEAD:refs/heads/ugcf-push-test`. If it asks for credentials, stop and ask the owner to sign in to GitHub on the laptop (`gh auth login`). Do not enter credentials yourself.
2. Add the connector for this repo: `claude mcp add --transport http --scope local ugc-formats https://www.ugcformats.com/api/mcp`. Then the owner signs in to ugcformats when Claude asks (OAuth in the browser). Check: call the ugc-formats tool `list_filters` once.
3. Create a scheduled task (desktop app → Scheduled, or the scheduled-tasks tool) named "ugcformats daily carousel import", every day at 08:00, with the prompt in the next section (replace REPO with the laptop's repo path, forward slashes).
4. Open the task and press "Run now" once, so the connector and the node/git commands get approved for later runs. Expected last line: `added 100, library 102, next offset 102 of 3369` then `pushed …`.
5. Tell the owner it is done. The owner then asks the main PC session to delete the task there (only one machine may run it, both share the 100 posts a day).

## Task prompt (copy, replace REPO)
Daily import of proven app carousels from ugcformats.com into the DBT-Mind Studio scout library. Repo: REPO. Do only these steps, no other changes, and reply with one line at the end.
1. Run `git -C REPO fetch -q origin master` and read the file `research/tiktok/ugc_image_framework/ugcf_library/state.json` from origin/master with `git -C REPO show origin/master:research/tiktok/ugc_image_framework/ugcf_library/state.json`. Take its "offset" (0 if missing). If offset >= total, reply "library complete" and stop.
2. Call the ugc-formats tool search_posts twice with exactly the filters in state.json's "query" object (pass every key as given, e.g. type, topics, sort), limit 50; offset = that offset, then offset + 50. Context: "daily import of proven app carousels into a slideshow idea scout". Never more than these two calls.
3. Save each answer exactly as returned (the JSON with total, offset, returned, posts) to `%TEMP%/ugcf_import/page1.json` and `page2.json`. Do not shorten or edit it.
4. Run `node REPO/research/tiktok/ugc_image_framework/ugcf_library/append.mjs <page1.json> <page2.json>`. It commits and pushes only that folder from its own worktree (approved by the owner). Run no other git command and do not edit the main checkout.
5. If the connector says the daily limit is reached or the script fails, reply with the exact error line and stop. Never print keys or tokens.
6. Reply with the script's last lines.
