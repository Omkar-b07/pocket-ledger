# Privacy Policy: Pocket Ledger

_Last updated: 23 December 2026_

Pocket Ledger is a browser extension for recording your own income and expenses. It is built so that your financial information stays with you.

## What we collect
**Nothing.** The developers of Pocket Ledger do not collect, receive, store, sell or share any data. There is no account, no server, no analytics, no advertising and no tracking.

## What the extension stores, and where
The amounts, reasons, categories, dates and settings you enter are stored **only on your device**, inside your browser profile, using the browser's extension storage (`chrome.storage.local`). If you set a passcode, this data is encrypted (AES-256-GCM) before it is stored. While the extension is unlocked, the encryption key is kept in the browser's in-memory session storage until it auto-locks or the browser closes.

## Network access
The extension does not make network requests. It has no host permissions, and its Content Security Policy blocks all outgoing connections (`connect-src 'none'`).

## Permissions
- `storage`: to save your entries on your device.

## Exports
When you export a CSV or JSON backup, the file is saved where you choose. Those files are not encrypted, and what happens to them afterwards is under your control.

## Deleting your data
Use **Settings → Delete all data**, or remove the extension. Both permanently delete everything it stored.

## Changes
Any change to this policy will be published in this file in the project's public repository.

## Contact
Open an issue at https://github.com/ThevinduFernando2003/pocket-ledger/issues
