# Releasing PragatStage

Releases are published in **bkt-baps-solutions/pragatstage**. The website's download buttons and the app's
“Update available” banner both read the **latest release** there, so a new release is all it takes.

## 0. Check nothing is broken

```bash
npm install
npx playwright install chromium   # once, for the website checks
npm test
```

This opens the real app many times with an empty library of its own (your presentations are never touched) and checks
the clicker, Next and Back, Commencing and Concluded, announcements, timers, the stage screen, the panels at small and
large window sizes, the template slides, and the website. It takes about five minutes. Every pull request runs the same
checks on a Mac and on Windows (`.github/workflows/tests.yml`), and a red cross there means something needs fixing
before release. If a check fails, `npm run test:report` shows what it saw. Things these checks can't do (a real
projector, a second screen, a clicker, a Windows laptop at the venue) still need trying by hand.

## 1. Build (on a Mac)

Bump `"version"` in `package.json` (and `package-lock.json`), then:

```bash
npm install
scripts/build-release.sh "What's new, in plain words" "Another line"
```

This makes `dist/release-<version>/` with exactly these files:

| File | Used by |
|---|---|
| `PragatStage-Mac-Apple-Silicon.dmg` | Download button (Mac with Apple chip) |
| `PragatStage-Mac-Intel.dmg` | Download button (Mac with Intel chip) |
| `PragatStage-Windows-Setup.exe` | Download button (Windows) and the Windows self-update |
| `PragatStage-Mac-Apple-Silicon.zip` | Mac self-update (Apple chip) |
| `PragatStage-Mac-Intel.zip` | Mac self-update (Intel) |
| `update.json` | The update banner: version, notes, links, and SHA-256 checksums calculated from the files above |
| `SHA256SUMS.txt` | Checksums, for anyone who wants to check a download |

Never rename these files. The download links and the update banner look for these exact names.

## 2. Publish

```bash
cd dist/release-<version>
gh release create v<version> -R bkt-baps-solutions/pragatstage --target main --title "PragatStage <version>" \
  --notes "PragatStage <version>" --latest \
  PragatStage-Mac-Apple-Silicon.dmg PragatStage-Mac-Intel.dmg PragatStage-Windows-Setup.exe \
  PragatStage-Mac-Apple-Silicon.zip PragatStage-Mac-Intel.zip update.json SHA256SUMS.txt
```

Or on github.com: **Releases › Draft a new release**, tag `v<version>`, then drag in all 7 files and publish it as the latest release.

## 3. How updates reach people

- PragatStage reads
  `https://github.com/bkt-baps-solutions/pragatstage/releases/latest/download/update.json`
  when it opens and every few hours.
- If GitHub can't be reached, it falls back to `https://app.pragatstage.workers.dev/update.json`. That Cloudflare worker (`cloudflare/app`) serves the same file.
- When the version there is newer, the app shows **Update available**. **Update Now** then:
  1. downloads the file listed under `install` for that computer;
  2. checks its SHA-256;
  3. replaces the installed app and restarts.
- People's presentations, media and settings live in a separate data folder (`Application Support/PragatStage` on a Mac, `AppData\Roaming\PragatStage` on Windows), so they're never touched.
- The Mac `.app` must keep its program named `Lumen` (`mac.executableName`) and the `appId` must stay `app.lumen.presenter`. That way updates replace the old app instead of installing a second copy.

## Unsigned builds

These builds aren't signed by a registered developer, so the first time:

- **Mac:** right-click PragatStage › **Open** › **Open** (or System Settings › Privacy & Security › **Open Anyway**).
- **Windows:** SmartScreen shows “Windows protected your PC” › **More info** › **Run anyway**.
