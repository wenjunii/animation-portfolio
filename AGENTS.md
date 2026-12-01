# Portfolio project instructions

## Cleanup after verification

- Before finishing a task, stop the preview processes you started for it and recycle its disposable scripts, fixtures, logs, downloads, and other scratch files once verification is complete.
- Put task scratch files under `.codex-tmp/<task>/` when practical. Record their exact paths while you work so cleanup can use task ownership and completed verification.
- If a completed task must defer cleanup, record the exact paths and their purpose in `.codex-tmp/cleanup-pending.md` for the weekly sweep.
- Check paths, Git status, and dependencies before removing files. Preserve active assets, tracked source, uploaded media, and references unless the task authorizes their removal. Keep a verified original when retiring a duplicate copy. Prefer the Windows Recycle Bin for local files.
- Briefly report material cleanup, its approximate size, and how to recover the files.
