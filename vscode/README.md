# AiCoded for VS Code

Opens https://aicoded.co.uk in a VS Code side panel (AiCoded icon in the
activity bar) and in an editor tab. It loads the live site, so it updates at
the same time as the website.

## Run it

```bash
cd vscode
npx @vscode/vsce package     # makes aicoded-vscode-1.0.0.vsix
code --install-extension aicoded-vscode-1.0.0.vsix
```

Or press F5 in VS Code with this folder open to start an Extension Development
Host.

## Notes

- Sign-in inside the VS Code panel can be blocked by webview cookie rules. If
  you are not signed in there, run **AiCoded: Open in your web browser** from the
  command palette: the normal browser keeps your session.
- It is not on the VS Code Marketplace or Open VSX yet.
- AiCoded for JetBrains is not built.
