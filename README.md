<div align="center">

# Continuum

### Switch your AI. Keep your context.

A local project library for Mac. Carry decisions, constraints and unfinished work from one AI conversation to the next.

**[Explore the website](https://sidhartha182.github.io/continuum/)**  ·  **[Download for Apple silicon](https://github.com/sidhartha182/continuum/releases/download/v2.0.0/Continuum.dmg)**  ·  [Product film · 0:47](https://github.com/sidhartha182/continuum/releases/download/v2.0.0/Continuum-Product-2.mp4)  ·  [Walkthrough · 5:29](https://github.com/sidhartha182/continuum/releases/download/v2.0.0/Continuum-Walkthrough-2.mp4)

[![Animated preview of Continuum, showing the project grid and Project DNA](media/Preview.gif)](https://github.com/sidhartha182/continuum/releases/download/v2.0.0/Continuum-Product-2.mp4)

macOS 14+   ·   Apple silicon   ·   Offline by default   ·   MIT

</div>

## The two-minute question

Your first conversation says pairing invitations expire in five minutes. A later one says two. Which rule should the next assistant implement?

Continuum puts the two sources side by side. Choose the rule you want to keep, pin the constraints that matter and preview exactly what the next assistant will receive.

![Comparing two conflicting pairing timeouts in the fictional Orbit project](Screenshots/Conflict.png)

## Try a handoff in five minutes

1. **Open a project.** Choose the fictional Orbit tutorial or create your own workspace.
2. **Capture a checkpoint.** Press ⌘I and paste a reply, select a supported local Codex session or review a Git snapshot from a trusted repository.
3. **Approve the facts.** In Memory, review each suggestion. Pin essential constraints. Resolve conflicting values under Decisions.
4. **Switch assistants.** Press ⌘Return, select Claude or another destination and inspect the draft. Copy it or save Markdown. Provide the relevant files separately.
5. **Bring the changes back.** Choose Checkpoint, paste its request into your assistant, then import the reply on the same branch.

Try these three lines in a new project.

```text
Decision: Pairing timeout = 2 minutes
Constraint: Keep transfers on local Wi-Fi
Task: Check recovery when the tablet disconnects
```

## See the whole project

![Project DNA with the next action, activity and context health](Screenshots/DNA.png)

| Workspace | What you can do |
|---|---|
| **Library** | Switch between grid, board and list. Pin favourites and filter by tag, collection or stage. |
| **Project DNA** | Find your next task, missing documentation, recent activity and recorded assistant contributions. |
| **Quick actions** | Set a global shortcut to capture copied text or resume from another app. |
| **Timeline** | Compare dated revisions, save a snapshot and restore a previous state as a new revision. |
| **Branches** | Explore a different direction and merge selected memories. Git branches are independent. |
| **Handoffs** | Choose a purpose, token budget and format. Review omissions and possible secrets before sharing. |

<details>
<summary><strong>See the project board and dark appearance</strong></summary>

![Board view](Screenshots/Board.png)
![Dark workspace](Screenshots/Dark.png)

</details>

## Watch the demo

Both narrated videos use fictional examples. The full HD files are available in [Releases](https://github.com/sidhartha182/continuum/releases/tag/v2.0.0).

| Video | What’s inside | Captions |
|---|---|---|
| [Product film · 47 seconds](https://github.com/sidhartha182/continuum/releases/download/v2.0.0/Continuum-Product-2.mp4) | Follow a decision from Codex to Claude. | [English](media/Product.en.srt) |
| [Feature walkthrough · 5 minutes 29 seconds](https://github.com/sidhartha182/continuum/releases/download/v2.0.0/Continuum-Walkthrough-2.mp4) | Eleven chapters covering capture, organization, handoffs, privacy and backups. | [English](media/Walkthrough.en.srt) |

Jump to **1:15** for Codex and Git, **3:05** for the Claude handoff or **4:21** for power and privacy controls.

## Install

[Download Continuum.dmg](https://github.com/sidhartha182/continuum/releases/download/v2.0.0/Continuum.dmg), open the disk image, drag Continuum into Applications and eject the image.

This build is locally ad hoc signed and has no Developer ID notarization. macOS may block it. Keep system protections enabled and verify the source before opening any downloaded app. Compare the output of `shasum -a 256 Continuum.dmg` with the [published checksum](Continuum.dmg.sha256).

**Upgrading from an earlier build?** Export important projects first and quit the previous copy. The database upgrades on first launch. Old versions cannot read the upgraded library. Recheck the app lock and shortcut settings after upgrading.

## What stays on your Mac

The manual workflow works offline without an account or model. Imports and Git snapshots run on request. Sharing a handoff is manual. Optional remote model requests require confirmation and may incur charges.

Project encryption and encrypted backups are opt-in. Names and settings remain visible. Standard JSON exports are plaintext. Inspect drafts yourself because pattern matching can miss private information. Use a password you can recover independently.

## Build from source

On an Apple silicon Mac with Apple command line tools, run the following from the repository root. The tests additionally require a recent Node.js runtime and an unlocked graphical desktop.

```sh
bash build.sh
bash test.sh
bash Packaging/dmg.sh
```

The app uses Swift, AppKit, system WebKit and SQLite. There is no bundled browser or background model service.

[Feature guide](WHATS-NEW.md) · [Validation and limits](VALIDATION.md) · [Changelog](CHANGELOG.md) · [MIT license](LICENSE) · [Lucide notices](UI/lucide-LICENSE.txt)
