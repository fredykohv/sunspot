# SunSpot milestones

Start each major change in a fresh worktree session based on the latest published
`origin/main`. Read the README handoff first. Keep one milestone per session.

1. Update the README with the result, limits and one concrete next task. Run
   `npm test` and `npm run build`. Check the affected behavior in the built app.
2. For an authorized milestone publication, commit only the reviewed work. Fetch
   `origin` and check that `origin/main` is an ancestor of the milestone. If it
   moved, reconcile and repeat the checks. Never force-push or move an existing tag.
3. Publish the commit to `main` and a new `milestone-NN` tag together. Verify
   the remote SHA, the Pages run for that SHA and the live map. Repair a failed
   release in the same session before continuing.
4. Report the published SHA, URL and next task to the coordinator. The coordinator
   starts one fresh session from that SHA. Avoid duplicate sessions and local-only
   bases. Stop at a user pause, a genuine blocker or the end of the agreed scope.
