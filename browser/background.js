// Open the side panel when the toolbar button is pressed.
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {})

// A right-click menu item opens the full app in a normal tab.
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'aicoded-open-tab',
    title: 'Open AiCoded in a new tab',
    contexts: ['action'],
  })
})
chrome.contextMenus.onClicked.addListener((info) => {
  if (info.menuItemId === 'aicoded-open-tab') chrome.tabs.create({ url: 'https://aicoded.co.uk/' })
})
