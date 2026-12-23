# Security Policy

Pocket Ledger holds people's financial records, so security reports are taken seriously.

## Reporting a vulnerability
Please **do not open a public issue** for security problems. Instead use GitHub's private reporting: **Security → Report a vulnerability** on this repository. Include steps to reproduce and the impact. You should get a reply within a few days.

## Security model
- Data is stored only in the user's browser profile (`chrome.storage.local`).
- The only permission is `storage`. There are no host permissions, no content scripts and no network access (CSP `connect-src 'none'`).
- Optional passcode: PBKDF2-SHA256 (600,000 iterations, 16-byte random salt) derives an AES-256-GCM key. Each save uses a fresh 96-bit IV. The unlocked key lives only in `chrome.storage.session` (memory, trusted extension contexts only) until auto-lock.
- After 5 wrong passcodes, further attempts are delayed, with the delay growing exponentially.
- All user text is rendered with `textContent`. There is no `innerHTML`, `eval` or remote code. A test enforces this.

## Known limits
- Anyone with access to the same unlocked browser profile can open the extension if no passcode is set.
- An attacker who copies the profile's files can attempt offline guessing of a passcode. Longer passcodes are much stronger.
- Exported backups are plain text.

## Supported versions
Only the latest release receives fixes.
