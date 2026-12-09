# Releasing PragatStage

## 1. Build

Bump `"version"` in `package.json`, then:

```bash
npm install
npm run dist:mac      # dist/PragatStage-<version>-mac-arm64.dmg (Apple Silicon) and -mac-x64.dmg (Intel)
npm run dist:win      # dist/PragatStage-<version>-windows-x64-setup.exe
```

`npm run icon` redraws `build/icon.png` from `build/make-icon.py`.

## 2. Publish on GitHub

Upload the three installers to a new release **with these exact names**, so the download links in the README always point at the newest one:

| Build output | Upload as |
|---|---|
| `PragatStage-<version>-mac-arm64.dmg` | `PragatStage-Mac-Apple-Silicon.dmg` |
| `PragatStage-<version>-mac-x64.dmg` | `PragatStage-Mac-Intel.dmg` |
| `PragatStage-<version>-windows-x64-setup.exe` | `PragatStage-Windows-Setup.exe` |
| `PragatStage-<version>-mac-arm64.zip` | `PragatStage-Mac-Apple-Silicon.zip` (for self-updating) |
| `PragatStage-<version>-mac-x64.zip` | `PragatStage-Mac-Intel.zip` (for self-updating) |

```bash
gh release create v<version> --title "PragatStage <version>" --notes-file notes.md \
  "dist/PragatStage-<version>-mac-arm64.dmg#PragatStage-Mac-Apple-Silicon.dmg" ...
```

(Copy or rename the files first if your `gh` doesn't support `#` labels as names.)

## 3. Tell everyone (and let PragatStage update itself)

PragatStage checks the PragatStage website when it opens and every few hours, and shows **“Update available”** with what's new. The website serves the `update.json` attached to the **latest GitHub release** (checked every 5 minutes), so attaching it to the release is all it takes — no website deploy. (`LumenSite/src/update.json` is only the fallback if GitHub can't be reached.) **Update Now** downloads the file under `install` for that computer, checks its SHA-256, replaces the installed PragatStage (the old version is deleted) and restarts. Point `install` at this version's files (not `latest`, so the checksum always matches):

```json
{
  "version": "1.5.0",
  "date": "9 December 2026",
  "notes": ["What's new, in plain words", "…"],
  "downloads": { "mac-arm64": "…/latest/download/PragatStage-Mac-Apple-Silicon.dmg", "mac-x64": "…/PragatStage-Mac-Intel.dmg", "win-x64": "…/PragatStage-Windows-Setup.exe" },
  "install": {
    "mac-arm64": { "url": "https://github.com/bkt-baps-solutions/pragatstage/releases/download/v1.5.0/PragatStage-Mac-Apple-Silicon.zip", "sha256": "…" },
    "mac-x64":   { "url": "…/v1.5.0/PragatStage-Mac-Intel.zip", "sha256": "…" },
    "win-x64":   { "url": "…/v1.5.0/PragatStage-Windows-Setup.exe", "sha256": "…" }
  }
}
```

`shasum -a 256 <file>` gives the checksum. Upload it with the release files: `gh release upload v<version> update.json`. The Mac `.app` must stay with its program named `Lumen` (that is `mac.executableName`) so older versions can update themselves.

## Unsigned builds

These builds aren't signed by a registered developer, so the first time:

- **Mac:** right-click PragatStage › **Open** › **Open** (or System Settings › Privacy & Security › **Open Anyway**).
- **Windows:** SmartScreen shows “Windows protected your PC” › **More info** › **Run anyway**.

To remove the warnings: an Apple Developer Program membership ($99/year) with a Developer ID certificate and `npm run release:mac` (set `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID`), and a Windows code-signing certificate (`CSC_LINK`, `CSC_KEY_PASSWORD`, then `npm run release:win`).
