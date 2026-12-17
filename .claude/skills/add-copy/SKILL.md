---
name: add-copy
description: Use when adding or changing any user-visible text, validation message or email. Keeps messages/en.json and messages/vi.json in sync and in the product's voice.
---

# Adding or changing copy

1. Pick the namespace that matches the screen (`home`, `event`, `signUp`, `spot`, `cancel`, `errors`, `email`, …). Add the key to **both** `messages/en.json` and `messages/vi.json` in the same change.
2. **English voice** (DESIGN.md "Writing"): plain verbs, sentence case, no filler, no exclamation marks. Buttons name the action; the toast repeats the verb.
3. **Vietnamese voice:** write it, do not translate word by word. Address the reader as "bạn". Use the same terms everywhere: "giữ chỗ" (take a seat), "danh sách chờ" / "hàng chờ" (waitlist), "huỷ chỗ" (cancel), "đường link riêng" (private link). Keep it about as short as the English.
4. Plurals and numbers use ICU: `{count, plural, one {…} other {…}}`. Vietnamese has no plural forms, so `other` alone is fine there.
5. Validation errors: the Zod schema returns a key (type `ErrorKey` in `src/lib/validation.ts`); add the key there and to the `errors` namespace in both files.
6. Run `npx vitest run tests/i18n.test.ts`: it fails if the two files have different keys.
7. Look at the screen in both languages at 390px.
