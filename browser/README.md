# AiCoded Browser Agent (Chrome / Edge extension)

The AiCoded side panel for Chrome and Edge. It matches the AiCoded web app
look: the orb logo (also the toolbar icon), glass top bar and composer, round
icon buttons, pill chips, a blue accent for Normal mode, a gold accent for
Auto mode, and a neutral accent for Manual mode. It can read the page you are
on, click, type, scroll, choose options, press keys, and open pages in your
browser. There are three approval modes:

- **Auto mode** approves every action automatically. No Allow cards appear.
  **Stop** still stops the task.
- **Normal mode** (default) runs routine steps right away and asks for your
  Allow before harder actions: paying, sending or publishing, deleting,
  account or security changes, passwords or card data, submitting forms, Enter
  key presses, and unusual addresses.
- **Manual mode** asks for your Allow before every action, including reading
  the page and scrolling.

A task has **no step limit** in any mode. The agent keeps working in rounds
until the task is done or you press **Stop**. The step counter is for display
only.

Use **Sign in with AiCoded** to load the provider keys already saved in your
AiCoded account. You can also paste your own API key for the provider you pick
(OpenRouter, Muse / Meta Model API, OpenCode Zen, OpenAI, Gemini, Groq, Mistral,
DeepSeek, Grok, Together, Cerebras, LLM7, local Ollama, or any
OpenAI-compatible API). Keys stay in this browser only
(`chrome.storage.local`) and are sent only to the provider you pick.

## Install (unpacked, version 2.3.0)

1. Download the extension folder to your computer. Keep all files together
   (`manifest.json`, `background.js`, `content.js`, `lib.js`, `panel.html`,
   `panel.css`, `panel.js`, and the `icons` and `fonts` folders).
   **If you download the GitHub ZIP:** extract it, then use the `browser`
   folder inside the extracted folder (`aicoded-extensions-main` for the main
   branch ZIP, or `aicoded-extensions-2.3.0` for the v2.3.0 release ZIP). Do
   not select that top folder itself. It has no `manifest.json`, and Chrome
   shows “Manifest file is missing or unreadable”.
2. Open `chrome://extensions` in Chrome, or `edge://extensions` in Edge.
3. Turn on **Developer mode** (top right in Chrome).
4. Press **Load unpacked** and select the extension folder: `browser` in a
   GitHub download, or `browser-extension` in the main website repo. The folder
   you pick must show `manifest.json` directly inside it.
5. Optional: press the puzzle-piece icon in the toolbar and pin **AiCoded
   Browser Agent** so its button stays visible.
6. Optional (for local `file://` pages only): on the extension's card press
   **Details** and turn on **Allow access to file URLs**.

The extension asks for permission to read and change data on all websites.
That is needed so it can read and control any normal page you open. Browser
settings pages (`chrome://…`), the Chrome Web Store, and some built-in PDF
viewers stay blocked by Chrome.

## First-time setup

1. Open any normal website tab.
2. Press the **AiCoded Browser Agent** button in the toolbar. The side panel
   opens on the right with the agent.
3. Press the gear button (Settings), or **Sign in with AiCoded** on the
   welcome card.
4. **Use your AiCoded account:** press **Sign in** in the AiCoded account box.
   If you are not signed in, the extension opens an AiCoded tab. Sign in with
   your email and password there (or create your account). Keep the side panel
   open; it checks again and loads your keys automatically. See the next
   section for details.
5. **Or add a key by hand:** pick an **API provider**. For example:
   - **Muse (Meta Model API)** with a model such as `muse-ember-1.1`.
   - **OpenCode Zen** for `muse-ember-1.1-free`, `muse-ember-1.1`, or `muse-spark-1.3`.
   - **OpenRouter**, **OpenAI**, **Google Gemini**, **Groq**, and the others in the list.
6. Pick or type a **model**. Only models that support tool calling can control
   the page. If one does not, the extension tells you to pick another.
7. Paste your **API key** for that provider. The **Get a key** link opens the
   provider's key page when one is known.
8. Optional: press **Test connection** to check the key and model before saving.
9. Press **Save**.

## Use your AiCoded account

The extension can use the same AiCoded account and keys as the website.

1. In Settings, press **Sign in** in the **AiCoded account** box. If you are
   already signed in on `aicoded.co.uk` in this browser, it connects at once.
   If not, it opens an AiCoded tab so you can sign in or create your account.
   The extension never sees or stores your AiCoded password.
2. When you are signed in with your own account (not a guest account), the
   extension reads the provider keys saved in AiCoded on this browser and
   loads them into Settings. It also selects the provider and model saved in
   AiCoded when this extension supports them.
3. If your keys are locked in the **AiCoded Key vault** (Account hub → Key
   vault), the panel shows a passphrase box. Type the passphrase you used to
   lock the vault and press **Unlock and load keys**. The vault opens in the
   extension panel only; the passphrase is never sent to AiCoded or saved.
4. Keys for providers this extension does not have are skipped. The web app's
   Ollama Cloud key is also skipped, because this extension's Ollama option is
   for a local server. An LLM7.io key is optional and stays editable. If no
   keys are found, lock your keys in the AiCoded Key vault or add a key in
   Settings.

Press **Check again** to load keys you added in AiCoded later. Press **Forget
account** to remove the account from this extension; keys already loaded stay
in Settings until you change them.

**Base URL** is optional for normal providers and only overrides the address
when needed. It is required for **Custom OpenAI-compatible API**. For a local
Ollama server, pick **Ollama (local)** (default address
`http://localhost:11434/v1/chat/completions`), or pick **Custom** and enter
`http://localhost:11434/v1`.

Each provider keeps its own saved key in this panel, so you can switch between
Muse, OpenCode, OpenRouter, and others without typing the key again.

## How to use it

1. Open the website you want help with in a normal tab.
2. Press the **AiCoded Browser Agent** button to open the side panel.
3. Type what you want in the box at the bottom and press **Enter** (or the
   send button). Use **Shift+Enter** for a new line.
4. The agent reads the page and works in steps. There is no limit on steps.
   Below the message box, choose the action mode from the mode button, or
   press the double-arrow icon beside the box to open the same menu:
   - **Auto mode**: every action is approved automatically, with no Allow
     cards. Press **Stop** to end the task.
   - **Normal mode** (default): routine steps run right away, such as reading
     the page, scrolling, clicking ordinary links and buttons, typing into
     normal fields, choosing options, navigating, and opening tabs. Harder
     actions show a card with **Allow** and **Deny** buttons and the reason it
     needs approval. Harder actions are payments or billing, sending or
     publishing, deleting or resetting or signing out, account or security
     changes, typing passwords or card numbers or one-time codes, submitting
     forms, pressing Enter, and unusual non-http(s) addresses. **Allow** runs
     that one action. **Deny** skips it and tells the agent you said no.
   - **Manual mode**: every action waits for your **Allow**, including reading
     the page and scrolling.
   - The same three choices are in Settings under **Action approval mode**.
     Updates keep your old choice: old **Ask before actions** becomes
     **Manual mode**, old **Act without asking** becomes **Auto mode**, and a
     fresh install starts in **Normal mode**.
5. Press **Stop** at any time to stop the current task. A task also stops when
   you close the side panel.
6. Press the **+** button for a new chat. Chat history is kept in this browser
   so it is there when you reopen the panel.
7. There is **no step limit** in any mode. While the agent works, the counter
   reads `Step N · no limit`; when idle it reads `No step limit`. The task
   stops only when the job is done, an error stops it, or you press **Stop**.
   Replies show headings, bold text, lists, links, and code blocks as clean
   text, without raw Markdown marks.

The pill in the top bar shows the active tab. Press it to refresh it. The
agent always works on the active tab at the moment it runs a tool, so open the
tab you want it to use before you send the next instruction.

### Things to try

- "Summarize this page in five bullets."
- "Find the pricing page and list the three plans."
- "Search this site for wireless headphones under £50 and list the top three."
- "Fill in the contact form with my name and email, but do not send it yet."
- "Open example.com in this tab and tell me what is on the page."

You can also break a job into a few messages. For example, ask it to find a
search box first, then tell it what to type next.

## Tools the agent can use

| Tool | What it does | Auto mode | Normal mode | Manual mode |
| --- | --- | --- | --- | --- |
| `read_page` | Reads the page title, URL, visible text, and interactive element ids. | Runs | Runs | Asks |
| `click` | Clicks an element by its `read_page` id or a CSS selector. | Runs | Runs; asks for hard labels | Asks |
| `type_text` | Types into a field and can press Enter to submit. | Runs | Runs; asks for sensitive fields, card data, or submit | Asks |
| `select_option` | Chooses an item in a dropdown. | Runs | Runs; asks for hard labels | Asks |
| `press_key` | Presses Enter, Escape, Tab, arrows, and similar keys. | Runs | Runs; asks for Enter | Asks |
| `scroll` | Scrolls up, down, top, or bottom. | Runs | Runs | Asks |
| `navigate` | Opens an http/https address in the active tab, or goes back, forward, or reloads. | Runs | Runs; asks for unusual addresses | Asks |
| `list_tabs` | Lists the open tabs in this window. | Runs | Runs | Asks |
| `open_tab` | Opens an http/https address in a new tab. | Runs | Runs; asks for unusual addresses | Asks |

In Normal mode, hard labels and targets include payment or billing words,
sending or publishing words, deleting or removing or signing out, account or
security changes, password or payment or one-time-code fields, card-number
values, form submit, and Enter/Return key presses. Auto mode asks nothing and
still lets you press **Stop**. Manual mode asks before every action, including
read-only ones.

The agent is instructed not to make purchases, send messages or emails,
delete data, change account settings, or enter passwords, card numbers, or
one-time codes unless you clearly ask and confirm. In Normal and Manual mode
the Allow/Deny prompt is a second check before harder actions run, but you are
still responsible for what you approve. Auto mode runs actions without that
check, so use it only for tasks and sites you trust.

## Troubleshooting

- **"Add your … API key in Settings to start."** Open Settings, choose the
  provider, paste the key, and press Save.
- **"… rejected the API key."** Check the key belongs to the chosen provider
  and has no extra spaces. Use **Test connection**.
- **"The model … was not found."** Check the model name in Settings, or pick
  one from the provider list.
- **"… did not accept the browser tools."** Pick a model that supports tool
  calling (function calling). Small free chat-only models often do not.
- **"… rate limit or free quota is reached."** Wait a moment, or pick another
  model or provider in Settings.
- **"This browser page cannot be controlled."** Chrome blocks extensions on
  `chrome://` pages, the Web Store, and some PDF viewers. Open a normal
  website tab. For `file://` pages, turn on **Allow access to file URLs**.
- **The side panel closed during a task.** The task stops. Reopen the panel
  and ask again; earlier chat messages are still there.
- **I changed code or settings and the panel is stale.** Go to
  `chrome://extensions` and press the reload button on the extension card.

## Files

- `manifest.json` – Manifest V3 setup, permissions, side panel, content script.
- `background.js` – Service worker: calls the provider, runs browser tools on
  the active tab, and reads saved keys from your signed-in AiCoded account.
- `content.js` – Runs on web pages: reads the page and performs page actions.
- `lib.js` – Provider list, request building (chat and Responses APIs), tool
  definitions, approval mode policy (Auto, Normal, Manual), friendly error
  messages, and local key vault unlock. Shared by the panel and worker.
- `panel.html`, `panel.css`, `panel.js` – Side panel interface and agent loop.
- `icons/` – Toolbar and extension icons.
- `fonts/` – Bundled Inter and JetBrains Mono fonts (SIL Open Font License)
  so the panel matches the web app offline.

The extension is not on the Chrome Web Store yet. Load it unpacked as above,
or zip this folder for your own distribution.
