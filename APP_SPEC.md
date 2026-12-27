# APP_SPEC.md

## 1. Product identity
- **Name:** Signal Screen
- **Version:** 1.1.4
- **Purpose:** Turn a phone or computer screen into a large, high-contrast visual signal.
- **Primary users:** People who need a temporary sign for meetups, directions, events, travel, or emergencies.
- **Release artifacts:** `dist/index.html`, `dist/index.self-extract.html`

## 2. Core outcome
A user can enter a short message or choose a preset, choose a signal color and optional low-frequency flash pattern, then show it as large as possible without installing an app.

## 3. Core user flow
1. Open locally or on GitHub Pages.
2. Choose Text & arrows or QR mode.
3. In text mode, enter up to 60 UTF-16 code units, or tap a text preset or direction arrow to replace the draft. In QR mode, enter up to 300 UTF-8 bytes.
4. In text mode, pick one of six high-contrast background colors.
5. Optionally choose Slow, Beacon, or SOS flashing after the first-use safety confirmation. QR mode never flashes.
6. Press **Show full screen**.
7. Tap the stage to toggle controls. In text mode, step through saved signals by hand. Exit to return to the draft.

## 4. Functional requirements
- Live preview.
- Local QR generation for URLs and short UTF-8 text with a 4-module quiet zone.
- QR mode uses fixed black modules on white and disables flashing for scan reliability.
- Auto-fit message size in preview and stage using a stable content box; short (up to 12 characters) single-line messages are fitted on one line when readable, and otherwise wrap; explicit multiline input is preserved.
- One tap on a direction arrow replaces the entire draft with that arrow. Text presets also replace it. Quick controls do not interrupt an ongoing text composition.
- Save up to three custom text/color signals in LocalStorage; selecting one restores its message and background without modifying the active flash mode. Removal requires confirmation. While showing a text sign, previous and next traverse saved signals in order with wraparound. A single saved entry needs only Show saved signal. Switches use steady mode and do not change editor text, color or flash settings. No saved selector in QR mode.
- QR Paste is activated only by the user, reads the Clipboard API when available, and falls back to manual paste guidance when unavailable or denied. Keep QR on this device is on by default as before; disabling it removes the stored QR but keeps the current content in memory only. Reload or page exit clears temporary content. Clear QR only removes the QR without affecting the text, saved signals, mode, or preferences.
- Mobile editor shows a taller preview on normal-height phones and a smaller one in short windows, puts text entry before the adjacent arrow and preset controls, and places Reset next to the mode switch, outside the sign.
- Mobile action bar reacts to visual viewport occlusion by the on-screen keyboard.
- Full-stage API/Wake Lock notifications are visible on the stage, and auto-dismiss.
- Automatic white/black foreground contrast.
- Steady, slow, beacon, and SOS flash patterns.
- Flashing must be disabled when `prefers-reduced-motion` is active.
- First non-steady selection requires an in-app safety confirmation.
- Fullscreen API is progressive enhancement.
- Screen Wake Lock is progressive enhancement. Manual Off persists for the current display session, including tab visibility changes; obsolete acquisitions are released.
- Settings, current text, saved signals, and QR content with saving enabled persist where LocalStorage is available. A storage update failure must not be presented as a successful erasure. The initial message follows the browser language; changing the interface language preserves user input.
- Japanese/English switch without reload; the header shows EN in Japanese and JA in English, with localized target-language and Help accessible names/titles.
- Core functionality works from `file://`.

## 5. Safety
- Never claim this is certified emergency equipment.
- Do not provide high-frequency strobe modes.
- Show a visible warning when flashing is selected.
- Respect reduced-motion preferences by forcing steady display.

## 6. Data and privacy
- Message and settings remain in memory/LocalStorage.
- No runtime network requests, analytics, telemetry, or account.
- CSP includes `connect-src 'none'`.

## 7. Non-goals
- Controlling hardware flashlight LEDs.
- Controlling device screen brightness.
- Location tracking.
- Remote synchronized signs.
- Certified road, maritime, aviation, or emergency signaling.

## 8. UX
- Mobile-first from 320px.
- Mobile primary action is safe-area-aware and fixed at the bottom.
- Desktop places the preview and Show button beside the controls, with usage tips below. The initial Show button fits in short desktop windows.
- The header has a separate Help button and no version label. The last Help section uses config and build metadata for the version and UTC time, and includes the complete first-party MIT license, including its final liability sentence, and the separate QR library notice offline. The desktop footer lists version, MIT License, and the repository. Phones hide the footer and local-processing badge.
- Visible focus and keyboard access; display controls isolate keyboard focus from the editor and return focus to Show on exit.
- Escape dismisses only the topmost confirmation before closing the display.
- Reset discloses QR and saved-signal deletion, keeps the language and QR storage preference, and restores a localized default message.
- Native modal dialogs lock both page scroll roots; only their bodies scroll. Reset and flashing confirmations reserve nonshrinking header/footer space in short windows.
- Dialog dismissal restores the current visible opener without scrolling or activating it. If resizing hides Reset, fall back to a visible enabled Show control, then an available header control; delayed close events never steal newer valid focus or a newer modal.
- The local-processing badge keeps its shield/check artwork; the app logo is unchanged. Its English label is “Fully local processing”, matching 完全ローカル処理.
- No dark-mode switch.
- Full-stage controls auto-hide after a short delay, unless focused or protected by an open dialog. Hidden buttons cannot intercept taps. Keyboard focus reveals controls even after hiding.
- Session-only Pin controls defaults off, exposes aria-pressed, and prevents both auto-hide and background-tap hiding until unpinned or closed.

## 9. Browser target
Current stable Chromium, Firefox, and Safari on desktop/mobile. Core display works with `file://`. Fullscreen and Wake Lock depend on browser/security context support.

## 10. Release integrity
- The GitHub Pages build is generated from the current source; checked-in distribution snapshots may lag behind a pull request.
- The PR CI validates release packaging through `scripts/package-release.ps1` before merging. The post-merge release workflow skips already published versions. A new release must use an unused tag or a tag that resolves to its exact main commit. For a new version it publishes versioned HTML downloads, a ZIP, SHA-256 hashes, screenshots, and the first-party and third-party license notices after validation succeeds.
- README and the release must identify the same version and limitations.

## 11. Acceptance criteria
- Both release HTML variants build.
- Self-extract wrapper is ASCII-only, inherits favicon, and restores readable HTML byte-for-byte.
- No unresolved placeholders.
- No external runtime asset URL.
- `connect-src 'none'` exists.
- 320px layout has no horizontal overflow.
- Short signals (e.g. ここです / HERE) stay on one line when readable at the available width; long messages and explicit newlines wrap.
- Mobile Reset is reachable in both modes and never obscures the QR quiet zone.
- With reduced motion on, explicit line breaks still fit the preview and display without a font-size transition.
- Saved signal create/apply/remove survives reload; storage is local; saved-signal removal and full Reset require confirmation.
- Paste is a user-initiated clipboard read; denied or unsupported access never clears the existing QR input. A late result must not overwrite a newer paste, edit, display session, mode change, QR clear, storage-preference change, or reset. Unrelated saves from stale copies of this version never restore older persisted QR content. QR storage is separate from editor storage; existing QR content is migrated when the app opens.
- Warnings are visible while the full-screen stage is active.
- Flashes never activate when reduced-motion is active.
- At 393×252, Help outside-wheel input does not move the page; Reset and flashing confirmation Close/Cancel/action buttons remain reachable, with internal text scrolling.
- Desktop-to-mobile and mobile-to-desktop modal resizing preserves safe visible focus on dismissal in both languages; native Escape, Close, Cancel, and backdrop dismissal keep editor data and flashing policy unchanged.

## Offline application information

- Keep the app title, language switch and Help in the header. Use the desktop footer for the version, the app license and the configured GitHub link. At 820 CSS pixels or less hide the informational footer, preserving controls and operational notices.
- Finish Help with a collapsed **アプリ情報 / About this app** section. Show the same release version, a UTC build timestamp and the original license. Keep the source address readable offline. A repository link opens only at the user's request.
- Copy only the public app name, version, build time, variant and source revision when available. If clipboard access fails, offer the same text for manual copying. Never read the clipboard or include file paths or user input in this operation.
- Test both languages with a keyboard, a narrow viewport and a clean offline browser. Verify the last line of the license is reachable, Escape closes Help and keyboard focus returns to the trigger.
- Keep `src/app-info.json` aligned with `LICENSE`, the repository configuration and the actual distributed components. The builder reads these files locally through `scripts/expand-app-info.ps1`. Review the original attribution, license, notice, applicable source and distribution terms before changing a component or its recorded digest. Bundled text hashes use UTF-8 without BOM, trimmed and with LF line endings.

## v1.1.3 — Interaction requirements

A failed save or removal leaves the saved signals unchanged. The current text stays available so you can try again.

## v1.1.4 — Interaction requirements

Typing or deleting a signal keeps changes made in other tabs. Removal checks the selected text and color again. You can retry unsaved messages and settings, and a failed editor reset keeps your draft visible.
