// Background service worker for the AiCoded Browser Agent extension.
// Calls the selected AI provider and carries out browser tools on the active tab.
importScripts('lib.js')

const EXT = globalThis.AICODED_EXT
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const providerControllers = new Map()
let controllerSeq = 0

// Toolbar button opens the side panel.
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {})

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'aicoded-open-tab',
      title: 'Open AiCoded website in a new tab',
      contexts: ['action'],
    })
    chrome.contextMenus.create({
      id: 'aicoded-open-side',
      title: 'Open AiCoded Browser Agent',
      contexts: ['action'],
    })
  })
})

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'aicoded-open-tab') {
    chrome.tabs.create({ url: 'https://aicoded.co.uk/' }).catch(() => {})
  } else if (info.menuItemId === 'aicoded-open-side' && tab && chrome.sidePanel.open) {
    chrome.sidePanel.open({ windowId: tab.windowId }).catch(() => {})
  }
})

function isRestrictedUrl(url) {
  return EXT.RESTRICTED_URL_RE.test(String(url || ''))
}

function friendlyTabError(err, url) {
  const raw = err instanceof Error ? err.message : String(err || '')
  if (/file:\/\//i.test(String(url || ''))) {
    return 'This is a local file page. In chrome://extensions, open AiCoded Browser Agent → Details and turn on "Allow access to file URLs", then reload the page.'
  }
  if (/chrome:\/\/|edge:\/\/|webstore|extensions|Cannot access|cannot be scripted|Missing host permission|permission/i.test(raw) || isRestrictedUrl(url)) {
    return 'This browser page cannot be controlled. Browser settings pages, the Web Store, and some built-in PDF viewers are blocked by Chrome. Open a normal website tab.'
  }
  return raw || 'The page did not respond.'
}

async function getActiveTab() {
  let tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true })
  if (!tabs || tabs.length === 0) tabs = await chrome.tabs.query({ active: true, currentWindow: true })
  const tab = tabs && tabs[0]
  if (!tab || tab.id == null) throw new Error('No active tab found. Open a website tab first.')
  if (isRestrictedUrl(tab.url)) throw new Error(friendlyTabError(new Error('restricted'), tab.url))
  return tab
}

async function sendToTab(tab, payload) {
  try {
    const res = await chrome.tabs.sendMessage(tab.id, payload)
    if (res !== undefined) return res
  } catch {
    // The content script may not be in this tab yet. Inject it and retry.
  }
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] })
    await sleep(160)
    const res = await chrome.tabs.sendMessage(tab.id, payload)
    if (res === undefined) {
      if (/^file:/i.test(String(tab.url || ''))) return { ok: false, error: friendlyTabError(new Error('file'), tab.url) }
      return { ok: false, error: 'The page did not answer. Reload the page and try again.' }
    }
    return res
  } catch (err) {
    return { ok: false, error: friendlyTabError(err, tab.url) }
  }
}

async function readTabPage(tab, include, maxChars) {
  const res = await sendToTab(tab, {
    source: 'aicoded-agent',
    type: 'READ',
    args: { include: include || 'all', max_chars: maxChars || 9000 },
  })
  if (res && res.ok) {
    // Keep the snapshot in every tool result small enough for the model.
    if (Array.isArray(res.elements) && res.elements.length > 160) res.elements = res.elements.slice(0, 160)
    return res
  }
  return { ok: false, error: (res && res.error) || 'Could not read this page.' }
}

async function safePageSnapshot(include, maxChars) {
  try {
    const tab = await getActiveTab()
    // A click can open a new tab, or a site can navigate itself. Wait for a
    // loading tab so the snapshot shows the new page, not the old one.
    if (tab.status === 'loading') await waitForTabReady(tab.id, 6000).catch(() => {})
    const page = await readTabPage(tab, include, maxChars)
    return page && page.ok ? page : undefined
  } catch {
    return undefined
  }
}

async function waitForTabReady(tabId, timeoutMs = 15000) {
  const start = Date.now()
  await sleep(350)
  let tab = null
  while (Date.now() - start < timeoutMs) {
    tab = await chrome.tabs.get(tabId).catch(() => null)
    if (!tab) throw new Error('The tab was closed before the page loaded.')
    if (tab.status === 'complete') {
      await sleep(300)
      return (await chrome.tabs.get(tabId).catch(() => tab)) || tab
    }
    await sleep(200)
  }
  if (!tab) throw new Error('The page did not finish loading.')
  return tab
}

function normalizeUrlInput(raw) {
  let text = String(raw || '').trim()
  if (!text) throw new Error('Give a web address to open.')
  if (text.startsWith('//')) text = `https:${text}`
  else if (!/^[a-z][a-z0-9+.-]*:/i.test(text)) text = `https://${text}`
  let url
  try {
    url = new URL(text)
  } catch {
    throw new Error('That does not look like a valid web address.')
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('Only http and https web addresses can be opened.')
  }
  return url.href
}

async function toolListTabs() {
  let tabs = await chrome.tabs.query({ lastFocusedWindow: true })
  if (!tabs || tabs.length === 0) tabs = await chrome.tabs.query({})
  const items = tabs
    .filter((t) => t.id != null)
    .slice(0, 40)
    .map((t) => ({
      id: t.id,
      title: t.title || '',
      url: t.url || '',
      active: Boolean(t.active),
    }))
  return { ok: true, tabs: items }
}

async function execTool(name, args) {
  const a = args && typeof args === 'object' ? args : {}
  if (name === 'list_tabs') return toolListTabs()

  if (name === 'read_page') {
    const tab = await getActiveTab()
    return readTabPage(tab, a.include, a.max_chars)
  }

  if (name === 'open_tab') {
    const url = normalizeUrlInput(a.url)
    const created = await chrome.tabs.create({ url, active: true })
    if (created.id == null) return { ok: false, error: 'Could not open a new tab.' }
    const tab = await waitForTabReady(created.id)
    const page = await safePageSnapshot('all', 4000)
    return { ok: true, message: `Opened ${url} in a new tab.`, tab: { id: tab.id, title: tab.title || '', url: tab.url || url }, page }
  }

  if (name === 'navigate') {
    const tab = await getActiveTab()
    if (a.url) {
      const url = normalizeUrlInput(a.url)
      await chrome.tabs.update(tab.id, { url })
    } else if (a.action === 'back') {
      await chrome.tabs.goBack(tab.id)
    } else if (a.action === 'forward') {
      await chrome.tabs.goForward(tab.id)
    } else if (a.action === 'reload') {
      await chrome.tabs.reload(tab.id)
    } else {
      return { ok: false, error: 'Give a URL or an action (back, forward, or reload).' }
    }
    const ready = await waitForTabReady(tab.id)
    const page = await safePageSnapshot('all', 4500)
    return {
      ok: true,
      message: a.url ? `Opened ${normalizeUrlInput(a.url)}.` : `Went ${a.action}.`,
      tab: { id: ready.id, title: ready.title || '', url: ready.url || '' },
      page,
    }
  }

  if (['click', 'type_text', 'select_option', 'press_key', 'scroll'].includes(name)) {
    const tab = await getActiveTab()
    const typeMap = { click: 'CLICK', type_text: 'TYPE', select_option: 'SELECT', press_key: 'KEY', scroll: 'SCROLL' }
    const res = await sendToTab(tab, { source: 'aicoded-agent', type: typeMap[name], args: a })
    if (!res || !res.ok) return { ok: false, error: (res && res.error) || `${name} failed.` }
    await sleep(name === 'click' || name === 'type_text' ? 550 : 350)
    const page = await safePageSnapshot('all', name === 'scroll' ? 2800 : 4000)
    return { ...res, page }
  }

  return { ok: false, error: `Unknown tool: ${name}` }
}

/* ── AiCoded account sign-in and saved keys ─────────────────── */

const AICODED_SITE_URL = 'https://aicoded.co.uk/'

function isAiCodedTab(tab) {
  try {
    const url = new URL(tab.url || '')
    return url.protocol === 'https:' && url.hostname.toLowerCase() === 'aicoded.co.uk'
  } catch {
    return false
  }
}

async function findAiCodedTab() {
  const all = (await chrome.tabs.query({})) || []
  const matches = all.filter((tab) => tab && tab.id != null && !tab.discarded && isAiCodedTab(tab))
  return matches.find((tab) => tab.active) || matches.find((tab) => tab.status === 'complete') || matches[0] || null
}

/** Runs inside an aicoded.co.uk tab so the account cookie stays same-origin.
 *  It returns only the signed-in user, the locked key vault text, and the
 *  provider keys saved in the web app's local storage. */
async function readAccountInPage() {
  const out = { me: null, vault: null, local: null, billing: null, reachable: false }
  try {
    const res = await fetch('/api/auth/me', {
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { accept: 'application/json' },
    })
    const data = await res.json().catch(() => null)
    if (res.ok && data && typeof data === 'object') {
      out.reachable = true
      if (data.user && typeof data.user.email === 'string') out.me = data.user
    }
  } catch {
    // The page may be offline; the caller reports the error.
  }
  if (!out.reachable) return out
  if (out.me && !out.me.guest) {
    // Read-only plan + wallet summary from the server (never starts checkout).
    try {
      const res = await fetch('/api/billing', {
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { accept: 'application/json' },
      })
      const data = await res.json().catch(() => null)
      if (res.ok && data && typeof data === 'object') {
        const wallet = data.wallet && typeof data.wallet === 'object' ? data.wallet : {}
        out.billing = {
          plan: data.plan === 'max' ? 'max' : data.plan === 'pro' ? 'pro' : 'free',
          active: Boolean(data.active),
          status: typeof data.status === 'string' ? data.status : '',
          byokOnly: Boolean(data.byokOnly),
          walletBalancePence: Math.max(0, Number(wallet.balancePence) || 0),
          walletCreditPence: Math.max(0, Number(wallet.creditPence) || 0),
          currentPeriodEnd: Number(data.currentPeriodEnd) || 0,
          cancelAtPeriodEnd: Boolean(data.cancelAtPeriodEnd),
          paymentFailed: Boolean(data.paymentFailed),
        }
      }
    } catch {
      // The plan row stays hidden when billing cannot be read.
    }
    try {
      const res = await fetch('/api/sync?op=list', {
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { accept: 'application/json' },
      })
      const data = await res.json().catch(() => null)
      const item = data && Array.isArray(data.items) ? data.items.find((entry) => entry && entry.key === 'vault:keys') : null
      if (item && typeof item.value === 'string' && item.value) {
        out.vault = { value: item.value, updatedAt: Number(item.updatedAt) || 0 }
      }
    } catch {
      // The vault is optional; local keys may still be present.
    }
    try {
      const raw = localStorage.getItem('opencode-agent:v1')
      if (raw) {
        const saved = JSON.parse(raw)
        const keys = {}
        if (saved && saved.keys && typeof saved.keys === 'object') {
          for (const [provider, value] of Object.entries(saved.keys)) {
            if (typeof value === 'string' && value.trim()) keys[provider] = value.trim()
          }
        }
        const sel = saved && saved.selection && typeof saved.selection === 'object' ? saved.selection : null
        out.local = {
          keys,
          selection: sel ? { provider: sel.provider, modelId: sel.modelId } : null,
        }
      }
    } catch {
      // Local storage is optional.
    }
  }
  return out
}

async function readAiCodedAccount(tabId) {
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId },
      func: readAccountInPage,
    })
    const data = results && results[0] && results[0].result
    return data && typeof data === 'object' ? data : null
  } catch {
    return null
  }
}

function accountUserIsOwn(user) {
  return Boolean(
    user &&
      typeof user.email === 'string' &&
      user.email &&
      !user.guest &&
      !/@guest\.aicoded\.local$/i.test(user.email)
  )
}

async function closeTabQuietly(tabId) {
  if (tabId == null || !chrome.tabs.remove) return
  try {
    await chrome.tabs.remove(tabId)
  } catch {
    // The user may have closed it already.
  }
}

async function connectAiCodedAccount(silentCheck) {
  let tab = await findAiCodedTab()
  let openedTabId = null
  if (!tab) {
    if (silentCheck) return { ok: false, needsTab: true, error: 'The AiCoded sign-in tab was closed.' }
    tab = await chrome.tabs.create({ url: AICODED_SITE_URL, active: false })
    if (!tab || tab.id == null) return { ok: false, error: 'Could not open AiCoded. Try again.' }
    openedTabId = tab.id
    await waitForTabReady(tab.id, 15000).catch(() => {})
  } else if (tab.status === 'loading') {
    await waitForTabReady(tab.id, 15000).catch(() => {})
  }

  let data = null
  for (let attempt = 0; attempt < 3 && !data; attempt += 1) {
    data = await readAiCodedAccount(tab.id)
    if (!data) await sleep(450)
  }
  if (!data) {
    await closeTabQuietly(openedTabId)
    return { ok: false, error: 'Could not reach AiCoded. Reload the page or check your connection.' }
  }

  if (!data.reachable) {
    await closeTabQuietly(openedTabId)
    return { ok: false, error: 'Could not reach AiCoded. Check your connection and try again.' }
  }

  const user = data.me && typeof data.me.email === 'string' ? data.me : null
  const signedIn = accountUserIsOwn(user)
  if (!signedIn) {
    if (silentCheck) {
      return { ok: true, signedIn: false, needsSignIn: true, guest: Boolean(user && user.guest) }
    }
    // Bring the AiCoded tab forward so the user can sign in or create an account.
    if (tab.id != null) {
      try {
        await chrome.tabs.update(tab.id, { active: true })
      } catch {
        // The tab can stay in the background; the panel still polls.
      }
    }
    return { ok: true, signedIn: false, needsSignIn: true, guest: Boolean(user && user.guest) }
  }

  await closeTabQuietly(openedTabId)
  return {
    ok: true,
    signedIn: true,
    user: { name: String(user.name || ''), email: String(user.email || '') },
    vault: data.vault && typeof data.vault.value === 'string' ? data.vault : null,
    local: data.local && typeof data.local === 'object' ? data.local : null,
    billing: data.billing && typeof data.billing === 'object' ? data.billing : null,
  }
}

async function handleMessage(msg) {
  if (msg.type === 'GET_ACTIVE_TAB') {
    const tab = await getActiveTab()
    return { ok: true, tab: { id: tab.id, title: tab.title || '', url: tab.url || '', favIconUrl: tab.favIconUrl || '' } }
  }

  if (msg.type === 'PROVIDER_CHAT') {
    const requestId = msg.requestId || `req_${++controllerSeq}`
    const controller = new AbortController()
    providerControllers.set(requestId, controller)
    try {
      const res = await EXT.callProvider(
        {
          provider: msg.provider,
          model: msg.model,
          apiKey: msg.apiKey,
          baseUrl: msg.baseUrl,
          messages: msg.messages,
          tools: msg.tools,
          maxTokens: msg.maxTokens || 1800,
          signal: controller.signal,
        },
        (url, init) => fetch(url, init)
      )
      return res
    } finally {
      providerControllers.delete(requestId)
    }
  }

  if (msg.type === 'TEST_CONNECTION') {
    const res = await EXT.callProvider(
      {
        provider: msg.provider,
        model: msg.model,
        apiKey: msg.apiKey,
        baseUrl: msg.baseUrl,
        messages: [
          { role: 'system', content: 'Reply with one word: OK' },
          { role: 'user', content: 'Say OK.' },
        ],
        maxTokens: 24,
        temperature: 0,
      },
      (url, init) => fetch(url, init)
    )
    if (!res.ok) return { ok: false, error: res.error }
    return { ok: true, model: res.model || msg.model, text: (res.message && res.message.content) || '' }
  }

  if (msg.type === 'EXEC_TOOL') {
    try {
      const result = await execTool(msg.name, msg.args || {})
      return result && typeof result === 'object' ? result : { ok: false, error: 'The tool returned no result.' }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'The action failed.' }
    }
  }

  if (msg.type === 'ACCOUNT_CONNECT') {
    try {
      return await connectAiCodedAccount(Boolean(msg.silentCheck))
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Could not check your AiCoded account. Try again.' }
    }
  }

  if (msg.type === 'CANCEL') {
    const controller = providerControllers.get(msg.requestId)
    if (controller) controller.abort()
    return { ok: true }
  }

  return { ok: false, error: 'Unknown request.' }
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || msg.source !== 'aicoded-panel') return false
  handleMessage(msg)
    .then((data) => {
      try {
        sendResponse(data)
      } catch {
        // The side panel closed.
      }
    })
    .catch((err) => {
      try {
        sendResponse({ ok: false, error: err instanceof Error ? err.message : 'Something went wrong.' })
      } catch {
        // The side panel closed.
      }
    })
  return true
})
