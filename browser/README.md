# AiCoded browser extension (Chrome / Edge)

A Manifest V3 side panel that shows https://aicoded.co.uk next to the page you
are on. It loads the live site, so it updates at the same time as the website.

## Install (unpacked)

1. Open `chrome://extensions` (or `edge://extensions`) and turn on **Developer mode**.
2. Press **Load unpacked** and pick this `browser` folder.
3. Press the AiCoded button in the toolbar to open the side panel.

## Notes

- Sign-in inside the panel can be blocked by browser third-party cookie rules.
  If you are not signed in inside the panel, press **Open in a tab**: the full
  app in a normal tab signs in and syncs as usual.
- It is not on the Chrome Web Store yet. Load it unpacked, or zip the `browser`
  folder for your own distribution.
- The toolbar icons (`icon16.png`, `icon48.png`, `icon128.png`) are required for
  the store listing; the panel itself works without them when loaded unpacked if
  you remove the `icons` block from `manifest.json`.
