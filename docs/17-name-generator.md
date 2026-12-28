# 17. Random name generator

**Built 2026-12-29.** Index stub. The name generator is documented in [01-architecture.md](01-architecture.md#names). This page says where each part lives.

| Part | Where |
|---|---|
| Source lists, where the lists live (the `names` collection, defaults and seeding), names in use, the generators, the picker, where the button appears, records | [01 Names](01-architecture.md#names) |
| The `names` collection and `meta/names` | [01 Storage and sync](01-architecture.md#storage-and-sync) |
| The wizard's name buttons and "Mainworld takes the system name" | [04](04-system-generator.md#the-wbh-system-wizard), with the rules in [01 Body names](01-architecture.md#body-names-the-wizard) |
| Character, contact and ship name buttons, and the Dice dialog's name buttons | [02](02-crew-ship-dice.md#characters-crew-view), with the rules in [01 Where the button appears](01-architecture.md#where-the-button-appears) |
| Tests (`test/names.html`, `test/names-ui.html`) | [08](08-testing.md#test-pages) |
| The decision record | [../DECISIONS.md](../DECISIONS.md#name-generator) |

Code: `js/names.js` (lists, generators, used set, options), `js/names-ui.js` (the button and the picker), `js/names-data.js` (defaults, built by `tools/build_names.py` from `campaign/NAMES_*.md`), `store.seed` in `js/store.js` and `createIfMissing` in `js/firebase.js`.

## Open questions

1. Should the NPC generator learn a culture mix per world, for example from the world's ancestry or allegiance, so a Vilani-heavy world draws more of some groups? The data for that doesn't exist yet. The generator uses the user's ticked cultures only.
2. Should the Ask Claude prompts suggest names in the style of these lists? Left out for now. The lists work offline.
