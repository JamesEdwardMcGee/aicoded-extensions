// AiCoded for VS Code: a side panel webview and an editor tab, both loading
// https://aicoded.co.uk. The site updates on its own, so this extension has no
// copy of the app code.
const vscode = require('vscode')

const APP_URL = 'https://aicoded.co.uk/'

function pageHtml() {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; frame-src https://aicoded.co.uk; style-src 'unsafe-inline';" />
    <style>
      html, body { margin: 0; padding: 0; height: 100%; }
      iframe { width: 100%; height: 100%; border: 0; background: #f7f6f3; }
    </style>
  </head>
  <body>
    <iframe src="${APP_URL}" title="AiCoded"></iframe>
  </body>
</html>`
}

class PanelProvider {
  resolveWebviewView(view) {
    view.webview.options = { enableScripts: false }
    view.webview.html = pageHtml()
  }
}

function activate(context) {
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider('aicoded.panel', new PanelProvider(), {
      webviewOptions: { retainContextWhenHidden: true },
    }),
    vscode.commands.registerCommand('aicoded.openTab', () => {
      return vscode.commands.executeCommand('simpleBrowser.show', APP_URL)
    }),
    vscode.commands.registerCommand('aicoded.openBrowser', () => {
      return vscode.env.openExternal(vscode.Uri.parse(APP_URL))
    })
  )
}

function deactivate() {}

module.exports = { activate, deactivate }
