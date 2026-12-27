# Continuum 2 for Mac

[Install the local Apple silicon build](https://github.com/sidhartha182/continuum/releases/download/v2.0.0/Continuum.dmg) · [Test results](VALIDATION.md)

## Before upgrading

In your existing copy, use Settings → Data & backups → Export full project for each important project. These older files contain plaintext. Save them privately. Quit with ⌘Q, open the DMG, drag Continuum to Applications and choose Replace. Eject the disk image. Launch the Applications copy. The library upgrades automatically on first launch. The earlier app cannot open the upgraded database. Keep one installed version. This build is locally signed and has no Apple notarization.

## A library for many projects

![Project grid with sample data](Screenshots/Grid.png)

Open All projects. Filter by collection, favourite, stage or duplicate names. Search for a tag or part of a title. Sort by name, recent use, update or manual order. Organize on the project overview lets you pin a project and choose a collection, icon, colour and tags. Drag cards to reorder within a group. On Board, drag between active stages. Archive and restore under Settings → Data & backups. Use List for the largest collections.

![Board](Screenshots/Board.png)

## Take an existing Codex project to Claude

1. Open or create its workspace. Choose Import → Find Codex sessions. Grant access to a sessions directory or a specific date folder. Select one eligible JSONL file and inspect the extracted messages. You can also use Capture clipboard or paste a structured checkpoint. No background access is required.
2. Optional Git snapshot reads a trusted working copy on demand. Review the branch, up to 50 status lines and five commit titles. Import only what you need. The folder choice lasts for this app session. A snapshot does not copy the repository.
3. Review proposed memories. Approve verified records and pin essential constraints. Project DNA shows current work, documentation gaps, activity and a source-based comparison. Counts describe the notes you saved. They cannot establish who actually wrote code.
4. Choose Resume in Claude. Review the draft, omissions, source labels and estimated token count. Leave duplicate suppression enabled unless separate copies matter. Copy or save the result. Paste into Claude yourself and supply relevant files or use the same folder in Claude Code. Use Context file for an assistant-neutral Markdown export. Regenerate after changes.
5. At the end of the session choose Checkpoint → Snapshot & copy request. Paste into Claude, then import its reply on the same branch. Timeline → Compare dates displays the differences between two dated revisions. Restore adds a new revision.

![Project DNA](Screenshots/DNA.png)

## Faster capture

Choose Settings → Global shortcut and save. While the app runs, press Control + Option and the chosen key for Quick actions. Choose a project and assistant. Resume opens the draft for review. Capture clipboard opens an import draft. Finish any open draft before switching. Private projects stay out of this panel and global search.

Under Settings → Performance & shared preferences enter reusable guidance. In each project, opt in under Organize. Keep sensitive values out of these shared settings. Related projects lets you link public-to-your-library workspaces and copy selected notes into review. These are independent copies. Linked projects never sync automatically.

## Energy and storage

Intelligent follows macOS Low Power Mode. Eco reduces effects and requests SQLite cache release on inactivity. Ultra Eco also reduces list and record batches. All three run scans on demand. Large imports and optional AI can temporarily use more memory.

Data & backups shows estimated record payload sizes separately from the database file size. Compact library reclaims free pages and needs spare disk space. History retention permanently discards revisions older than the selected window in single-branch projects. Export first. Current source records remain. This is a manual operation. The removal guide covers local data, exports and keys.

## Privacy

- Settings → Privacy offers a launch lock and Lock now using macOS device authentication. This is an interface lock. Encryption is separate.
- Encrypt project protects record contents and project history with a password. Names, IDs, library settings and some metadata remain readable. Passwords cannot be recovered. Full-text indexing is disabled for encrypted projects. Existing external copies remain unchanged.
- Use Encrypted backup for portable password-protected archives. Restore with Import project archive. The restored copy uses the backup password. Export full project creates plaintext even for a protected project. Shared preference opt-ins and project links reset on restore.
- Optional clipboard expiry clears unchanged Continuum handoffs after 60 seconds while the app runs. Clipboard managers may keep copies. Inspect imports, drafts, file paths and filenames before sharing.
