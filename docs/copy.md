# Copy

**Name the action. Keep the consequence.** “Delete project” works. Put “This also deletes its files” in the confirmation.

Run `flick check --strict` for authored text. Use `flick verify` for rendered values. Flick never edits text or shortens accessible names.

## Limits

Exceeding **either** limit triggers `copy-length`. English filler such as “Please note that” and repeated headings earn warnings.

| Role                     | Words | Characters |
| ------------------------ | ----: | ---------: |
| Action, navigation       |     3 |         24 |
| Badge                    |     3 |         18 |
| Label                    |     5 |         40 |
| Placeholder              |     5 |         48 |
| Heading                  |     7 |         56 |
| Tooltip                  |    10 |         72 |
| Notice                   |    14 |        100 |
| Hint, error, description |    16 |        112 |
| Body                     |    32 |        220 |

Flick collapses whitespace, ignores URLs and direction markers, and counts `{name}`, `{{name}}` and `%s` as one token each.

It counts locale-aware words and graphemes, including native digits. Unicode words and code points provide a fallback.

## Project policy

Set only the limits you need in `flick.config.json`. Language limits override project limits. Regional limits apply last.

```json
{
  "locale": { "default": "en-US", "supported": ["en-US", "fr-CA", "ar"] },
  "copy": {
    "limits": { "heading": { "words": 6 } },
    "locales": {
      "fr": { "action": { "words": 4 } },
      "fr-CA": { "action": { "characters": 30 } }
    }
  },
  "exceptions": [
    {
      "file": "locales/en.json",
      "key": "renewal.action",
      "rule": "copy-length",
      "reason": "Required renewal consent."
    }
  ]
}
```

## Translation keys

`copy-placeholder` checks the names in matching messages. Translate “Paid {amount}” as “Montant payé {amount}”. Names can move or repeat.

Flick compares sibling catalogs in scope. With `en-US` as the default, it looks for `mocks/locales/en-US.json`, then `mocks/locales/en.json`. Checking the default also checks its translations.

Missing keys can fall back. Without a matching default catalog, only single-file checks run. The name check skips doubled braces and complex ICU branches.

## Files

- Add public `.md` or `.markdown` files to `sources`. Flick checks headings, paragraphs and list items. It skips code, badges, link destinations and `docs/PLAN.md`.
- Keep JSON catalogs under `locales`, `i18n`, `translations`, `messages` or `copy`. Use `locales/fr-CA.json` or `locales/fr-CA/billing.json` to select a locale. Other names inherit the project locale.
- Use role keys such as `actions.save`, `saveButton`, `billing.heading` and `email.placeholder`. Unknown roles use the body limit. Complex ICU branches count together. Verify the rendered variants.
- Copy the precise exception key from `flick check --json`. Array indices start at zero. Dots inside a single key are escaped.

See [Guard](guard.md) for editor setup and [locale](locale.md) for formatting and fallback.
