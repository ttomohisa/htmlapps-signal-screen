# Changelog

## 1.1.4 - 2026-12-28

- Typing or deleting a signal keeps changes made in other tabs. Removal checks the selected text and color again. You can retry unsaved messages and settings, and a failed editor reset keeps your draft visible.

## 1.1.3 - 2026-12-27

- A failed save or removal leaves the saved signals unchanged. The current text stays available so you can try again.

## 1.1.2

- Complete the app’s MIT license with the standard final limitation of liability. Keep the copyright and separate QR library notice unchanged. Earlier release files are unchanged.

- Place the version and app license in the desktop footer. Make version details, source and the license available offline in Help on phones and desktops.
- Add a version-only copy action with a manual fallback when clipboard access is denied.

## 1.1.1

- Put the message field first and keep one-tap arrows and text presets together. Keep the phone preview tall in portrait, with a compact layout on short screens.
- Step through saved signals in full screen, without changing the editor or carrying over flashing.
- Use a QR without saving it, or clear only the QR while keeping saved signals and other settings.
- Stop release publication when an unreleased tag points at a different commit.

- Put the desktop preview and Show button beside the controls. Keep mobile Reset outside the sign and show the initial message above the fixed button in short windows.
- Move version, UTC build time and license notices into Help. Add a desktop footer and localize the first message, control names and tips.
- Fix reduced-motion text fitting, invisible controls intercepting taps, and late fullscreen or clipboard responses undoing newer actions.
- Keep unconfirmed stored flash settings off. Hide the flash warning when the display is steady.

## 1.1.0

- Remove redundant hero title and inline hints; shorten the bilingual introduction.
- Prioritize one-line short messages while allowing wrapping when a single line becomes too small.
- Compact the mobile preview, put presets first in reading order, expose a mobile reset button, and account for the on-screen keyboard in the fixed action bar.
- Save and reuse up to three text/background combinations locally, with confirmation before removal; full reset also clears them.
- Add user-initiated QR clipboard paste with safe denial/unsupported behavior.
- Display temporary Fullscreen / Wake Lock warnings on the active signal screen.
- Update Help, README and regression tests for the new workflows.
- Bundle full QR-library MIT license terms in the single HTML and the release archive.
- Standardize the English local-processing badge to “Fully local processing” without changing its artwork or behavior.
- Validate stored settings and saved messages before restoring a session.
- Correct the fixed mobile action bar positioning when a virtual keyboard is open.

## 1.0.4 - 2026-10-11

- Keep page scrolling locked while Help or a native confirmation is open, with contained dialog-body scrolling.
- Reserve Reset and flashing confirmation header/footer space so actions stay reachable in short windows.
- Restore a visible opener after dismissal or resizing without starting the display or stealing newer focus.
- Preserve the existing local-processing shield/check and app logo; expand bilingual Help and dialog regressions.

## 1.0.3 - 2026-10-09

- Normalize the app icon background to `#16624f` with 25% corner radii, and keep the asset, header and favicon consistent without changing the artwork.

## 1.0.2 - 2026-10-09

- Add a real English catalog screenshot and use it in the English README, preserving app behavior and the supplied icon.

## 1.0.1 - 2026-10-07

- Standardized header language targets as EN / JA with localized accessible names and tooltips.
- Localized Help tooltips and standardized the Japanese fully-local processing badge.
- Added a session-only Pin controls toggle with Japanese/English labels and accessible pressed state.
- Kept manual Keep awake Off across tab returns and prevented obsolete wake-lock requests from reviving an earlier intent.
- Fixed preview and stage text fitting for short, long, and multiline messages.
- Isolated display focus, restored invokers, and kept Escape scoped to the topmost dialog.
- Prevented late display-session completions from retaining wake locks or exiting a newer fullscreen session.
- Localized reset defaults and disclosed QR deletion and flashing acknowledgement reset.
- Added automated regression and artifact-parity checks; canonical builds refresh the root HTML download.

## 1.0.0 - 2026-08-17
- Separated the display-mode switch and preview into distinct visual surfaces on desktop and mobile.
- Initial Signal Screen release.
- Added giant text and direction presets.
- Added local QR display mode for URLs and UTF-8 text with scan-friendly black/white rendering and quiet zone.
- Added six high-contrast background colors.
- Added low-frequency Slow, Beacon, and SOS flash patterns with a first-use safety confirmation.
- Added reduced-motion protection, Fullscreen, Wake Lock, LocalStorage, and bilingual UI.
- Adopted the current template self-extract safeguards: ASCII-only loader and inherited favicon.
