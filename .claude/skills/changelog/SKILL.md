---
name: changelog
description: Use when finishing any change that users, operators or the next developer would notice. Writes the CHANGELOG.md entry under Unreleased.
---

# Changelog entry

Add one bullet per change under `## Unreleased` in `CHANGELOG.md`, in the right group: **Added**, **Changed**, **Fixed**, **Security**, **Docs**.

- Say what changed for the user or operator, then why, in one or two plain sentences. Not the file names.
- Link the ADR or spec item if there is one (`ADR 004`, `A11`).
- New dependency: name it and say why it was needed (CLAUDE.md rule 7).
- If an AI suggestion was rejected or corrected during the change and the reason is useful to the next person, add it to `docs/ai-workflow.md` under "Corrections log", not to the changelog.
