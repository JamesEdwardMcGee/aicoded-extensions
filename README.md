# AiCoded Extensions

Extensions that put [AiCoded](https://aicoded.co.uk) beside you at work.

- [`browser/`](browser/README.md): Chrome and Edge side-panel extension
  (Manifest V3, version 2.4.0). It matches the AiCoded web app look, can sign
  in with your AiCoded account to load saved provider keys (or unlock the
  AiCoded key vault locally), and can read and control the active browser tab.
  It has no step limit and three approval modes: Auto (approves every action),
  Normal (runs routine steps and asks before harder actions), and Manual (asks
  before every action). It shows your plan and wallet read-only; Upgrade on web
  opens https://aicoded.co.uk/billing in your browser. Load it unpacked from
  `chrome://extensions`: select the `browser` subfolder inside the extracted
  ZIP (the one that contains `manifest.json`), not the top
  `aicoded-extensions-main` or `aicoded-extensions-2.4.0` folder.
- [`vscode/`](vscode/README.md): VS Code extension with a side panel and an
  editor tab. Package it with `npx @vscode/vsce package`.

JetBrains is not included yet: the AiCoded Companion plugin ships inside AiCoded Desktop.
