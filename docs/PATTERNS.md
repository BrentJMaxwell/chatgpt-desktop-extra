# Common changes

## Add an appearance

1. Add a stable identifier and colours in [the catalogue](../ui/extra-scenes.js).
2. Reuse the existing frame scheduler for motion. Stop work when hidden and respect reduced motion.
3. Include new files in [the asset build](../tools/assets.mjs). Check the packaged copy.
4. Test light and dark modes, scaling, the preview and fallback. Record origin and licence for new assets.

## Add a preference

Give the setting a default and validate saved values on load. Test old profiles,
malformed values, changes on screen and reopening. Update [the controls guide](UI-DATA.md).

## Adapt to a desktop update

Reproduce the changed layout with a small fictional fixture. Match structure,
preserve existing handlers and fail safely on an ambiguous match. Test both
matching and unfamiliar layouts. Run [the signed compatibility check](TESTING.md).

## Change a project boundary

Update [the architecture](ARCHITECTURE.md), affected tests and the [guide index](README.md).
Add a [plan](../plans/PLAN_RULES.md) when delivery spans several pull requests.
