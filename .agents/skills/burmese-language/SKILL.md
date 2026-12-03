---
name: burmese-language
description: Localize Burmese user interfaces and improve Myanmar-script font rendering, spacing, and layout. Use for Burmese UI copy, typography, or readability fixes.
---

# Burmese language and UI typography

Use this skill when adding Burmese (Myanmar language) copy to an interface or when Burmese script looks cramped, uneven, or difficult to read.

## Localize the interface

- Preserve the meaning and tone of the source copy. Keep translations in the app's existing localization system instead of replacing visible text globally or mutating the DOM.
- Keep Burmese text in Myanmar script and set the document language to `my` when Burmese is active.
- Treat translation quality and font rendering as separate concerns. For user-facing or high-visibility copy, prefer review by a fluent Burmese speaker when one is available; do not claim a translation is fluent if it has not been reviewed.
- Scope Burmese-specific styles to the Burmese language state so English and other languages keep their own typography.

## Choose fonts and spacing

- Inspect the full CSS cascade before changing fonts. A font set on `body` may not reach headings, buttons, or cards that declare their own `font-family`.
- Use a Myanmar-capable font and verify that it is available in the target environment. In this project, the useful fallback order is `Myanmar Text`, `Noto Sans Myanmar`, `Padauk`, then `sans-serif`. Prefer a properly licensed bundled webfont when consistent cross-device rendering is required.
- Remove or override aggressive negative letter spacing and uppercase transforms for Burmese. They can crowd glyphs and marks or produce awkward labels.
- If Burmese still feels tight, adjust line height and word spacing first, then add only modest letter spacing. Recheck combining marks at normal reading size; excessive tracking can make syllables look disconnected.
- Apply the adjustments to components that define their own typography, including headings, small labels, inputs, and buttons. Do not assume a body-level rule fixes them all.
- Recheck wrapping, button widths, and mobile layouts after increasing spacing. Burmese text often needs more vertical room than the English copy it replaces.

## Review the result

- Inspect a long heading, a paragraph, a compact label, a form control, and a narrow mobile layout in the Burmese language state.
- Review the actual rendered page after CSS changes; use the user's readability feedback to tune spacing rather than treating initial values as universal.
- For frontend changes, run the project's build command when appropriate and report any remaining platform font limitations plainly.
