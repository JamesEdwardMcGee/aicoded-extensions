# AiCoded Extensions

Extensions that put [AiCoded](https://aicoded.co.uk) beside your work.

- [`browser/`](browser/README.md): Chrome and Edge side-panel extension
  (Manifest V3, version 2.2.0). It matches the AiCoded web app look, can sign
  in with your AiCoded account to load saved provider keys (or unlock the
  AiCoded key vault locally), and can read and control the active browser tab
  after you approve actions or in Act without asking mode. Load it unpacked
  from `chrome://extensions`: select the `browser` subfolder (the one that
  contains `manifest.json`), not the top `aicoded-extensions-main` folder from
  a ZIP.
- [`vscode/`](vscode/README.md): VS Code extension with a side panel and an
  editor tab. Package it with `npx @vscode/vsce package`.

JetBrains is not included yet.
