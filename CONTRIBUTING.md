# Contributing to Pocket Ledger

Thanks for helping! Pocket Ledger is deliberately small: plain JavaScript, no frameworks, no build step and no runtime dependencies. Please keep it that way.

## Getting started
1. Fork and clone the repository.
2. Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked** and pick the folder.
3. Make your change, then click the reload icon on the extension card to see it.
4. Run `npm test` (Node 22+). All tests must pass.
5. Open a pull request describing what changed and why. Screenshots help for UI changes.

## Easy ways to help
- **Keywords for your region.** Add local shops, apps and services to `lib/categorize.js` (for example a supermarket chain to `groceries`, a ride app to `transport`). Add a line to `tests/categorize.test.js` showing it works.
- **Bug reports** with steps to reproduce.
- **Translations** (see the open issue).
- Pick an issue labelled **good first issue** or **help wanted**.

## Rules that keep users safe
These are checked by `tests/manifest.test.js` and in review:
- **No network access.** No `fetch`, analytics, fonts or CDNs. User data must never leave the device.
- **No new permissions** without discussion in an issue first.
- **No `innerHTML`, `eval` or inline scripts.** Build DOM with the `h()` helper in `popup.js`, which uses text nodes.
- **No dependencies** at runtime.
- Keep pure logic (`lib/categorize.js`, `lib/stats.js`, `lib/model.js`, `lib/io.js`) free of browser APIs so it stays testable in Node.
- If you change the stored data shape, update `migrate()` in `lib/model.js` so existing users' data keeps working.

## Style
- 2-space indentation, single quotes, semicolons.
- Small, focused pull requests are easier to review.
- Write user-facing text in plain, friendly language.

## Releasing (maintainers)
1. Bump `version` in both `manifest.json` and `package.json`.
2. Commit, then tag: `git tag v1.2.3 && git push --tags`.
3. The release workflow runs the tests and attaches `pocket-ledger-1.2.3.zip` to a GitHub release. Upload that zip to the Chrome Web Store dashboard.

By contributing you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md) and that your contribution is licensed under the MIT License.
