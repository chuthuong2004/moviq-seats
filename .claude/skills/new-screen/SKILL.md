---
name: new-screen
description: Use when adding or reshaping a page, form, dialog or component in src/app or src/components. Covers DESIGN.md tokens, shadcn components, required states, both languages and the browser check.
---

# Building a screen

1. **Read `DESIGN.md`.** If the screen needs a pattern it does not describe, add the pattern there first (with why), then build.
2. **Components:** use what is in `src/components/ui` (shadcn) before writing your own. Add a new shadcn component with `npx shadcn@latest add <name>`; never hand-edit files in `src/components/ui` (the guard hook blocks it) except to swap a value for a token.
3. **Colors and type:** tokens only (`bg-primary`, `text-queue`, `bg-success-soft`…). No hex values in components. Be Vietnam Pro, weights from the Type table.
4. **Copy:** every string goes through next-intl. Use the `add-copy` skill. Server Components: `getTranslations("ns")`; Client Components: `useTranslations("ns")`.
5. **States.** Go through the "States every screen must handle" table in `DESIGN.md`: loading (`loading.tsx` skeleton shaped like the page), empty, error, pending (button text changes, button disabled), success (toast with the same verb as the button), event started. Forms keep typed values after an error (`FormState.values` as `defaultValue`).
6. **Accessibility:** visible label on every field, `aria-invalid` + `FieldError`, 44px touch targets (`h-11`), status as icon + words, focus visible, keyboard path works.
7. **Check it in a real browser** (Playwright, not the user's Chrome) at 390px and 1280px, **in both EN and VI**, including the error state. Vietnamese strings are longer; nothing may wrap badly or overflow.
8. Run the `ui-reviewer` agent, then the `verify` skill.
