# Publishing to the Chrome Web Store

A checklist and ready-to-paste listing text for the maintainer.

## One-time setup
1. Go to https://chrome.google.com/webstore/devconsole and sign in with the Google account that should own the listing.
2. Pay the one-time US$5 developer registration fee and verify your email.

## Each release
1. `npm test && npm run package` (or download the zip from the GitHub release).
2. In the developer console: **New item** (first time) or open the item → **Package** → **Upload new package**, and upload `dist/pocket-ledger-<version>.zip`.
3. Fill in the tabs below, then **Submit for review**. Reviews usually take a few days.

## Store listing
**Name:** Pocket Ledger - Private Expense & Income Tracker

**Summary** (from manifest): Log daily income and expenses in seconds. Auto-categorised, with weekly and monthly reports. Private: data stays in your browser.

**Category:** Productivity (alternatively: Tools)

**Description:**
```
Track your money in seconds, privately.

Type an amount and a reason, like "12.50 lunch", "+3200 salary" or "250 sold AAPL shares profit". Pocket Ledger works out whether it's income or an expense, puts it in the right category, and keeps your history.

WHAT YOU GET
• Two-field entry: amount + reason. Categories are picked for you, and it learns from your corrections.
• Today's income, spending and net at a glance, plus an optional monthly budget bar.
• Weekly, monthly and yearly reports: income, spending, net gain, how much you kept, a chart, category breakdowns and comparison with the previous period.
• Helpful insights: average daily spend, projected month-end spend, how much you can spend per day to stay on budget.
• Built for investors too: dividends, interest, profits and trading losses are tracked so your real net gain is clear.
• Searchable, editable history with undo.
• Export to CSV or back up and restore with JSON.
• 50+ currencies, light and dark themes, a full-tab dashboard and keyboard shortcut Alt+Shift+L.

PRIVATE BY DESIGN
• No account, no server, no ads, no analytics.
• Your data is stored only in your browser on your device.
• The extension has no network access at all, and only uses the "storage" permission.
• Optional passcode encrypts everything with AES-256.

Free and open source: https://github.com/ThevinduFernando2003/pocket-ledger
```

**Screenshots** (1280×800 or 640×400): capture the popup and full-tab view with sample data. `docs/screenshots/full.png` is a starting point. Resize or pad to 1280×800.

**Small promo tile** (440×280): optional.

**Icon:** `icons/icon128.png`.

## Privacy tab
- **Single purpose:** "Record personal income and expenses and show summaries of them."
- **Permission justification, `storage`:** "Saves the user's entries and settings locally on their device."
- **Remote code:** No, I am not using remote code.
- **Data usage:** do not tick any data type. The extension collects no user data.
- Tick all three certification boxes (no selling, no unrelated use, no creditworthiness use).
- **Privacy policy URL:** https://github.com/ThevinduFernando2003/pocket-ledger/blob/main/PRIVACY.md

## Distribution
- Visibility: **Public** (or **Unlisted** to test with friends first via the direct link).
- Regions: all.
