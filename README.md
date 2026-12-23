# Pocket Ledger

**A private, offline expense and income tracker that lives in your browser toolbar.**

Type an amount and a reason, such as `12.50 lunch`, `+3200 salary` or `250 sold AAPL shares profit`. Pocket Ledger decides whether it's income or an expense, files it in the right category, and keeps your history. Weekly, monthly and yearly reports show what you earned, spent and gained.

Nothing leaves your device. There is no account, no server, no analytics and no network access at all.

<p>
  <img src="docs/screenshots/add.png" width="260" alt="Add entry screen">
  <img src="docs/screenshots/reports.png" width="260" alt="Monthly report">
  <img src="docs/screenshots/history.png" width="260" alt="History">
</p>

*(Screenshots show sample data.)*

## Features

- **Two-field entry.** Type an amount and a reason. It picks income or expense and the category, and you can always override. Start the amount with `+` or `−` to force income or expense.
- **It learns.** Change a category once and it remembers that choice for the same reason next time. You can review learned rules in Settings.
- **Today at a glance.** Today's income, spending and net, the month's net, and a progress bar for an optional monthly budget.
- **Reports.** Week, month or year, with income, spending, net gain, how much of your income you kept, a day-by-day (or month-by-month) chart, comparison with the previous period, category breakdowns and plain-language insights. Examples: average daily spending, projected month-end spend, how much you can spend per day and stay on budget.
- **Built for investors too.** Dividends, interest, profits and sold shares count as *Investment Returns*. Buying shares, ETFs or crypto and trading losses count as *Investing & Trading*, so your net gain shows the real picture.
- **History.** Search, filter by type and month, then tap any entry to edit or delete it (with undo).
- **Passcode lock (optional).** Encrypts all your data with AES-256-GCM using a key derived from your passcode (PBKDF2-SHA256, 600,000 iterations). Auto-locks after a time you choose.
- **Your data, your files.** Export CSV for spreadsheets or a JSON backup, and restore it on any computer.
- **Full-tab view** (⤢ button) for a larger dashboard. Light and dark themes follow your system. Keyboard shortcut **Alt+Shift+L** opens it.
- 50+ currencies.

## Install

### From the Chrome Web Store
*Coming soon.* The listing is under review.

### From a release (any Chromium browser: Chrome, Edge, Brave, Opera, Vivaldi)
1. Download `pocket-ledger-x.y.z.zip` from the [latest release](https://github.com/ThevinduFernando2003/pocket-ledger/releases/latest) and unzip it.
2. Open `chrome://extensions` (in Edge, `edge://extensions`).
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and choose the unzipped folder.
5. Pin Pocket Ledger from the puzzle-piece menu so it's always one click away.

### From source
```bash
git clone https://github.com/ThevinduFernando2003/pocket-ledger.git
```
Then follow steps 2–5 above, choosing the cloned folder.

## Privacy and security

Pocket Ledger was designed so that **only you can see your finances**:

| | |
|---|---|
| **Where data lives** | `chrome.storage.local` inside your own browser profile. Websites, other extensions and other browser profiles cannot read it. |
| **Network** | None. The extension has no host permissions, and its Content Security Policy sets `connect-src 'none'`, so it *cannot* send data anywhere. |
| **Permissions** | Only `storage`. No access to your tabs, browsing history or the pages you visit. |
| **Passcode** | Optional, but recommended on shared computers. With a passcode, everything is encrypted before it is written to disk. The unlocked key is kept only in memory (`chrome.storage.session`) until auto-lock. Wrong guesses are rate-limited. |
| **Code safety** | No remote code, no `eval`, no `innerHTML`. Your text is always inserted as plain text. CSV exports are protected against spreadsheet formula injection. |

Things to know:
- **There is no passcode recovery.** If you forget it, the data cannot be decrypted by anyone. Keep a backup.
- Backup files (JSON/CSV) are **not** encrypted. Store them somewhere safe.
- Removing the extension deletes its data. Back up first.
- Without a passcode, anyone who can use your browser profile can open the extension.

See [PRIVACY.md](PRIVACY.md) and [SECURITY.md](SECURITY.md).

## Development

No build step and no dependencies: plain HTML, CSS and JavaScript modules.

```bash
npm test          # unit tests (Node 22+)
npm run package   # builds dist/pocket-ledger-<version>.zip for the Web Store
npm run icons     # regenerates icons/ (Python 3)
```

| Path | What it does |
|---|---|
| `manifest.json` | Extension manifest (MV3) |
| `popup.html/css/js` | The UI (toolbar popup, and full tab with `?full=1`) |
| `lib/categorize.js` | Categories, keywords, auto-categorisation, amount parsing |
| `lib/stats.js` | Periods, summaries, insights |
| `lib/storage.js` | Saving, passcode encryption, auto-lock |
| `lib/crypto.js` | Web Crypto helpers (PBKDF2 + AES-GCM) |
| `lib/model.js` | Data schema, validation, migration |
| `lib/io.js` | CSV export, JSON backup and restore |

After editing, click the reload icon on the extension's card in `chrome://extensions`.

## Contributing

Contributions are very welcome, especially **new keywords for your country's shops and services**, translations, and features from the [issues list](https://github.com/ThevinduFernando2003/pocket-ledger/issues). Start with [CONTRIBUTING.md](CONTRIBUTING.md). Issues labelled `good first issue` are a gentle start.

## License

[MIT](LICENSE)
