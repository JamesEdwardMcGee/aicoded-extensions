// Shared provider and tool helpers for the AiCoded Browser Agent extension.
// Loaded by panel.html as a script and by background.js with importScripts.
(function (root) {
  'use strict'

  const PROVIDERS = {
    openrouter: {
      label: 'OpenRouter',
      endpoint: 'https://openrouter.ai/api/v1/chat/completions',
      keyUrl: 'https://openrouter.ai/keys',
      models: ['openrouter/free', 'openai/gpt-4o-mini', 'anthropic/claude-3.5-haiku'],
    },
    openai: {
      label: 'OpenAI',
      endpoint: 'https://api.openai.com/v1/chat/completions',
      keyUrl: 'https://platform.openai.com/api-keys',
      models: ['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-5-mini'],
    },
    gemini: {
      label: 'Google Gemini',
      endpoint: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
      keyUrl: 'https://aistudio.google.com/app/apikey',
      models: ['gemini-2.5-flash', 'gemini-2.0-flash'],
    },
    groq: {
      label: 'Groq',
      endpoint: 'https://api.groq.com/openai/v1/chat/completions',
      keyUrl: 'https://console.groq.com/keys',
      models: ['llama-3.3-70b-versatile', 'openai/gpt-oss-120b'],
    },
    opencode: {
      label: 'OpenCode Zen',
      endpoint: 'https://opencode.ai/inference/openai/v1/chat/completions',
      responsesEndpoint: 'https://opencode.ai/inference/openai/v1/responses',
      keyUrl: 'https://opencode.ai/auth',
      models: ['muse-ember-1.1-free', 'muse-ember-1.1', 'muse-spark-1.3', 'gpt-5-nano'],
    },
    muse: {
      label: 'Muse (Meta Model API)',
      endpoint: 'https://api.meta.ai/v1/responses',
      nativeResponses: true,
      models: ['muse-ember-1.1', 'muse-spark-1.2', 'muse-spark-1.3', 'muse-wonder-1.0'],
    },
    mistral: {
      label: 'Mistral AI',
      endpoint: 'https://api.mistral.ai/v1/chat/completions',
      keyUrl: 'https://console.mistral.ai/api-keys',
      models: ['mistral-small-latest', 'mistral-large-latest'],
    },
    deepseek: {
      label: 'DeepSeek',
      endpoint: 'https://api.deepseek.com/v1/chat/completions',
      keyUrl: 'https://platform.deepseek.com/api_keys',
      models: ['deepseek-chat', 'deepseek-reasoner'],
    },
    grok: {
      label: 'Grok (xAI)',
      endpoint: 'https://api.x.ai/v1/chat/completions',
      keyUrl: 'https://console.x.ai',
      models: ['grok-3-mini', 'grok-4-fast'],
    },
    together: {
      label: 'Together AI',
      endpoint: 'https://api.together.xyz/v1/chat/completions',
      keyUrl: 'https://api.together.ai/settings/api-keys',
      models: ['meta-llama/Llama-3.3-70B-Instruct-Turbo'],
    },
    cerebras: {
      label: 'Cerebras',
      endpoint: 'https://api.cerebras.ai/v1/chat/completions',
      keyUrl: 'https://cloud.cerebras.ai',
      models: ['llama-3.3-70b', 'gpt-oss-120b'],
    },
    llm7: {
      label: 'LLM7.io (key optional)',
      endpoint: 'https://api.llm7.io/v1/chat/completions',
      keyOptional: true,
      models: ['gpt-oss:120b', 'llama-4-maverick'],
    },
    ollama: {
      label: 'Ollama (local)',
      endpoint: 'http://localhost:11434/v1/chat/completions',
      keyless: true,
      keyOptional: true,
      models: ['llama3.2', 'qwen2.5', 'mistral'],
    },
    custom: {
      label: 'Custom OpenAI-compatible API',
      endpoint: '',
      keyOptional: true,
      custom: true,
      models: [],
    },
  }

  const OPENCODE_RESPONSES_RE = /^(gpt-|chatgpt-|grok-|o\d|muse-(?:ember|spark|wonder|glimmer))/i
  const RESTRICTED_URL_RE = /^(chrome|edge|about|chrome-extension|moz-extension|devtools|view-source|chrome-search|chrome-untrusted):/i

  const TOOLS = [
    {
      type: 'function',
      function: {
        name: 'read_page',
        description:
          'Read the active browser tab: page title, URL, visible text, and a list of interactive elements (links, buttons, fields) with ids. Call this first, and again when you need fresh ids after the page changes.',
        parameters: {
          type: 'object',
          properties: {
            include: {
              type: 'string',
              enum: ['all', 'text', 'elements'],
              description: 'What to read. Default: all (text and interactive elements).',
            },
            max_chars: {
              type: 'integer',
              description: 'Maximum characters of page text to return (500 to 16000). Default: 9000.',
            },
          },
          additionalProperties: false,
        },
      },
    },
    {
      type: 'function',
      function: {
        name: 'click',
        description:
          'Click an element on the active tab. Use the element id from read_page (preferred), or a CSS selector. A fresh page snapshot is returned after the click.',
        parameters: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'Element id from read_page, such as e3.' },
            selector: { type: 'string', description: 'CSS selector when no id is available.' },
          },
          additionalProperties: false,
        },
      },
    },
    {
      type: 'function',
      function: {
        name: 'type_text',
        description:
          'Type text into an input, textarea, or editable field on the active tab. Use an element id from read_page or a CSS selector. Replaces the current value unless clear is false. Set submit true to press Enter after typing (useful for search boxes).',
        parameters: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'Element id from read_page.' },
            selector: { type: 'string', description: 'CSS selector when no id is available.' },
            text: { type: 'string', description: 'The text to enter.' },
            clear: { type: 'boolean', description: 'Clear the field first. Default: true.' },
            submit: { type: 'boolean', description: 'Press Enter after typing. Default: false.' },
          },
          required: ['text'],
          additionalProperties: false,
        },
      },
    },
    {
      type: 'function',
      function: {
        name: 'select_option',
        description: 'Choose an option in a <select> dropdown on the active tab by its value or visible text.',
        parameters: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'Element id from read_page.' },
            selector: { type: 'string', description: 'CSS selector when no id is available.' },
            value: { type: 'string', description: 'Option value or visible label to choose.' },
          },
          required: ['value'],
          additionalProperties: false,
        },
      },
    },
    {
      type: 'function',
      function: {
        name: 'press_key',
        description: 'Press a key on the active tab, such as Enter, Escape, Tab, ArrowDown, ArrowUp, PageDown, Home, or End.',
        parameters: {
          type: 'object',
          properties: { key: { type: 'string', description: 'Key name, for example Enter or Escape.' } },
          required: ['key'],
          additionalProperties: false,
        },
      },
    },
    {
      type: 'function',
      function: {
        name: 'scroll',
        description: 'Scroll the active tab up, down, to the top, or to the bottom to see more of the page.',
        parameters: {
          type: 'object',
          properties: {
            direction: { type: 'string', enum: ['down', 'up', 'top', 'bottom'] },
            amount: { type: 'integer', description: 'Pixels to scroll for up or down. Default: about one screen.' },
          },
          required: ['direction'],
          additionalProperties: false,
        },
      },
    },
    {
      type: 'function',
      function: {
        name: 'navigate',
        description:
          'Open an http or https URL in the active tab, or go back, forward, or reload. Use this when the user asks to visit a site or page.',
        parameters: {
          type: 'object',
          properties: {
            url: { type: 'string', description: 'Full http:// or https:// address to open.' },
            action: { type: 'string', enum: ['back', 'forward', 'reload'] },
          },
          additionalProperties: false,
        },
      },
    },
    {
      type: 'function',
      function: {
        name: 'list_tabs',
        description: 'List the open tabs in this browser window with their ids, titles, URLs, and which one is active.',
        parameters: { type: 'object', properties: {}, additionalProperties: false },
      },
    },
    {
      type: 'function',
      function: {
        name: 'open_tab',
        description: 'Open an http or https URL in a new tab and make it the active tab for the next steps.',
        parameters: {
          type: 'object',
          properties: { url: { type: 'string', description: 'Full http:// or https:// address.' } },
          required: ['url'],
          additionalProperties: false,
        },
      },
    },
  ]

  const MUTATING = new Set(['click', 'type_text', 'select_option', 'press_key', 'navigate', 'open_tab'])
  const READ_ONLY_TOOLS = new Set(['read_page', 'list_tabs', 'scroll'])

  /** Three approval modes: auto approves everything, normal asks for harder actions, manual asks for every action. */
  const APPROVAL_MODES = {
    auto: {
      id: 'auto',
      label: 'Auto mode',
      sub: 'Approve every action automatically. No Allow cards. Stop still works.',
      footer: 'Auto mode approves every action. Press Stop at any time. AI models can make mistakes.',
      toast: 'Auto mode is on. Every action is approved automatically.',
      prompt:
        'Every tool action is approved automatically. Still avoid risky actions unless the user asked for them, and check the page before acting.',
    },
    normal: {
      id: 'normal',
      label: 'Normal mode',
      sub: 'Routine steps run. Harder actions wait for your Allow.',
      footer: 'Normal mode runs routine steps and asks before harder actions. AI models can make mistakes.',
      toast: 'Normal mode is on. Routine steps run; harder actions wait for your Allow.',
      prompt:
        'Routine steps run automatically. Harder actions (paying, sending or publishing, deleting, account or security changes, passwords or card data, submitting forms, and Enter key presses) wait for the user to press Allow. If they deny an action, stop and ask what they want instead.',
    },
    manual: {
      id: 'manual',
      label: 'Manual mode',
      sub: 'Every action waits for your Allow, including reading the page.',
      footer: 'Manual mode asks before every action. AI models can make mistakes.',
      toast: 'Manual mode is on. Every action waits for your Allow.',
      prompt:
        'Every action waits for the user to press Allow, including reading the page and scrolling. If they deny an action, stop and ask what they want instead.',
    },
  }
  const APPROVAL_MODE_ORDER = ['auto', 'normal', 'manual']

  /** Old settings only had askBeforeActions. false => Auto, true => Manual, nothing saved => Normal. */
  function normalizeApprovalMode(mode, legacyAskBeforeActions) {
    if (typeof mode === 'string' && Object.prototype.hasOwnProperty.call(APPROVAL_MODES, mode)) return mode
    if (legacyAskBeforeActions === false) return 'auto'
    if (legacyAskBeforeActions === true) return 'manual'
    return 'normal'
  }

  // Harder actions that Normal mode asks about. Auto approves them; Manual asks about everything.
  const HARD_RULES = [
    {
      re: /\b(buy|purchase|pay|payments?|checkout|check out|place(?:\s+\w+){0,3}\s+order|complete(?:\s+\w+){0,3}\s+order|confirm(?:\s+\w+){0,3}\s+order|subscribe|billing|add(?:\s+a)?\s+(?:card|payment)|bank\s+transfer|send\s+money|withdraw|donate)\b/i,
      reason: 'It may spend money or change billing.',
    },
    {
      re: /\b(send|submit|publish|post|tweet|reply|comment|share|invite|contact|email\s+us|message\s+(?:seller|buyer|host|support|us))\b/i,
      reason: 'It may send or publish something.',
    },
    {
      re: /\b(delete|remove|erase|discard|trash|clear\s+all|reset|unsubscribe|deactivate|close(?:\s+my)?\s+account|log\s*out|sign\s*out|disconnect|revoke|block|report|cancel(?:\s+\w+){0,3}\s+(?:account|subscription|order|booking))\b/i,
      reason: 'It may delete data or change an account.',
    },
    {
      re: /\b(grant\s+access|allow\s+access|manage\s+access|permissions?|authorize|verify(?:\s+\w+){0,3}\s+identity|verify\s+it'?s\s+you|identity\s+verification|two[-\s]?factor|2fa|change\s+password|reset\s+password|security\s+settings|passkeys?)\b/i,
      reason: 'It may change account access or security.',
    },
  ]
  // Words like "Email" or "Message" are only risky on buttons/links (for example "Email us" or "Message seller").
  const SEND_BUTTON_RE = /\b(email|message)\b/i
  const SENSITIVE_FIELD_RE = /\b(password|passcode|one[-\s]?time|otp|verification\s+code|security\s+code|cvv|cvc|card\s+number|credit\s+card|debit\s+card|card\s+details|ssn|social\s+security|passport|api\s+key|secret|recovery\s+code)\b/i
  const SENSITIVE_VALUE_RE = /\b(?:\d[ -]?){13,19}\b|\b\d{3}-\d{2}-\d{4}\b/

  function elementMeta(args, labels) {
    if (!args || !args.id || !labels || typeof labels.get !== 'function') return {}
    const hit = labels.get(String(args.id))
    return hit && typeof hit === 'object' ? hit : {}
  }

  function hardRuleFor(text) {
    for (const rule of HARD_RULES) {
      if (rule.re.test(text)) return rule
    }
    return null
  }

  function hardReasonFor(name, args, labels) {
    const a = args && typeof args === 'object' ? args : {}
    const meta = elementMeta(a, labels)
    const target = [meta.label, meta.placeholder, meta.tag, a.selector].filter((v) => typeof v === 'string' && v.trim()).join(' ')

    if (name === 'type_text') {
      const textValue = String(a.text == null ? '' : a.text)
      const type = typeof meta.type === 'string' ? meta.type.toLowerCase() : ''
      if (type === 'password' || SENSITIVE_FIELD_RE.test(target) || SENSITIVE_VALUE_RE.test(textValue)) {
        return 'It may type a password, card number, or one-time code.'
      }
      if (a.submit === true) return 'It may submit a form or send a message.'
      return ''
    }
    if (name === 'press_key') {
      const key = String(a.key || '').trim().toLowerCase()
      if (key === 'enter' || key === 'return' || key === 'numpadenter') return 'Pressing Enter may submit a form or send a message.'
      return ''
    }
    if (name === 'navigate' || name === 'open_tab') {
      const url = String(a.url || '').trim()
      if (url && !/^https?:\/\//i.test(url)) return 'It may open an unusual or unsafe address.'
      return ''
    }
    if (name === 'click' || name === 'select_option') {
      const text = `${target} ${name === 'select_option' ? String(a.value || '') : ''}`
      if (SENSITIVE_FIELD_RE.test(text)) return 'It may touch a password, payment, or security field.'
      const tag = typeof meta.tag === 'string' ? meta.tag.toLowerCase() : ''
      const type = typeof meta.type === 'string' ? meta.type.toLowerCase() : ''
      const role = typeof meta.role === 'string' ? meta.role.toLowerCase() : ''
      const isButtonish = tag === 'button' || tag === 'a' || tag === 'select' || role === 'button' || type === 'submit' || type === 'button'
      if (isButtonish && SEND_BUTTON_RE.test(text)) return 'It may send or publish something.'
      const rule = hardRuleFor(text)
      return rule ? rule.reason : ''
    }
    return ''
  }

  /**
   * Decide if one tool action needs an Allow card.
   * - auto: never asks.
   * - normal: asks only for harder actions (safe and routine steps run right away).
   * - manual: asks for every action, including reading the page and scrolling.
   */
  function approvalDecision({ mode, name, args, labels } = {}) {
    const safeMode = normalizeApprovalMode(mode)
    const tool = String(name || '')
    const risk = READ_ONLY_TOOLS.has(tool) ? 'safe' : 'routine'
    const hardReason = hardReasonFor(tool, args, labels)
    const finalRisk = hardReason ? 'hard' : risk

    if (safeMode === 'auto') return { required: false, risk: finalRisk, reason: '' }
    if (safeMode === 'manual') {
      const extra = hardReason || (finalRisk === 'safe' ? 'This includes reading the page and scrolling.' : '')
      return {
        required: true,
        risk: finalRisk,
        reason: extra ? `Manual mode asks before every action. ${extra}` : 'Manual mode asks before every action.',
      }
    }
    if (finalRisk === 'hard') return { required: true, risk: 'hard', reason: hardReason || 'Normal mode asks before harder actions.' }
    return { required: false, risk: finalRisk, reason: '' }
  }

  function getProvider(id) {
    return Object.prototype.hasOwnProperty.call(PROVIDERS, id) ? PROVIDERS[id] : null
  }

  function defaultBaseUrl(id) {
    const info = getProvider(id)
    return (info && info.endpoint) || ''
  }

  function normalizeBase(raw) {
    return String(raw || '').trim().replace(/\/+$/, '')
  }

  function resolveRequest({ provider, model, baseUrl }) {
    const info = getProvider(provider)
    if (!info) throw new Error('Choose an API provider in Settings.')
    const cleanModel = String(model || '').trim()
    if (!cleanModel) throw new Error('Add a model name in Settings.')
    const override = normalizeBase(baseUrl)
    let endpoint = override || info.endpoint
    if (!endpoint) throw new Error('Add the API base URL in Settings.')
    let useResponses = false
    if (provider === 'muse') {
      useResponses = true
      if (override) {
        if (/\/responses\/?$/i.test(endpoint)) endpoint = endpoint
        else if (/\/chat\/completions\/?$/i.test(endpoint)) endpoint = endpoint.replace(/\/chat\/completions\/?$/i, '/responses')
        else if (/\/v1$/i.test(endpoint)) endpoint += '/responses'
      } else {
        endpoint = info.endpoint
      }
    } else if (provider === 'opencode' && OPENCODE_RESPONSES_RE.test(cleanModel)) {
      useResponses = true
      if (!override) endpoint = info.responsesEndpoint
      else if (/\/chat\/completions\/?$/i.test(endpoint)) endpoint = endpoint.replace(/\/chat\/completions\/?$/i, '/responses')
      else if (/\/v1$/i.test(endpoint)) endpoint += '/responses'
    } else if (override && !/\/chat\/completions\/?$/i.test(endpoint)) {
      if (/\/v1$/i.test(endpoint)) endpoint += '/chat/completions'
    }
    return { info, url: endpoint, useResponses, model: cleanModel }
  }

  function contentText(content) {
    if (typeof content === 'string') return content
    if (Array.isArray(content)) {
      return content
        .map((part) => {
          if (typeof part === 'string') return part
          if (part && typeof part === 'object' && typeof part.text === 'string') return part.text
          return ''
        })
        .join('')
    }
    return content == null ? '' : String(content)
  }

  /** Convert OpenAI-style chat messages and tools into an OpenAI Responses API body. */
  function toResponsesPayload({ model, messages, tools, toolChoice, maxTokens }) {
    const instructions = []
    const input = []
    for (const raw of Array.isArray(messages) ? messages : []) {
      if (!raw || typeof raw !== 'object') continue
      if (raw.role === 'system' || raw.role === 'developer') {
        const text = contentText(raw.content)
        if (text.trim()) instructions.push(text.trim())
        continue
      }
      if (raw.role === 'tool') {
        input.push({
          type: 'function_call_output',
          call_id: String(raw.tool_call_id || raw.toolCallId || ''),
          output: contentText(raw.content),
        })
        continue
      }
      if (raw.role === 'assistant' && Array.isArray(raw.tool_calls) && raw.tool_calls.length > 0) {
        const text = contentText(raw.content)
        if (text.trim()) input.push({ role: 'assistant', content: text })
        for (const call of raw.tool_calls) {
          const fn = call && (call.function || call)
          const name = fn && typeof fn.name === 'string' ? fn.name : ''
          if (!name) continue
          const args = typeof fn.arguments === 'string' ? fn.arguments : JSON.stringify((fn.arguments ?? {}))
          input.push({
            type: 'function_call',
            call_id: String((call && (call.id || call.call_id)) || `call_${input.length}`),
            name,
            arguments: args || '{}',
          })
        }
        continue
      }
      const text = contentText(raw.content)
      if (!text.trim()) continue
      input.push({ role: raw.role === 'assistant' ? 'assistant' : 'user', content: text })
    }
    const body = { model, input, max_output_tokens: maxTokens, stream: false }
    if (instructions.length > 0) body.instructions = instructions.join('\n\n')
    if (Array.isArray(tools) && tools.length > 0) {
      const converted = []
      for (const tool of tools) {
        if (tool && tool.type === 'function' && tool.function && tool.function.name) {
          converted.push({
            type: 'function',
            name: tool.function.name,
            description: tool.function.description || '',
            parameters: tool.function.parameters || { type: 'object', properties: {} },
          })
        }
      }
      if (converted.length > 0) {
        body.tools = converted
        body.tool_choice =
          typeof toolChoice === 'string'
            ? toolChoice
            : toolChoice && toolChoice.function && toolChoice.function.name
              ? { type: 'function', name: toolChoice.function.name }
              : 'auto'
      }
    }
    return body
  }

  function parseResponsesResult(data, fallbackModel) {
    const output = data && Array.isArray(data.output) ? data.output : []
    let content = ''
    const toolCalls = []
    for (const item of output) {
      if (!item || typeof item !== 'object') continue
      if (item.type === 'message' && Array.isArray(item.content)) {
        for (const part of item.content) {
          if (part && typeof part.text === 'string' && (part.type === 'output_text' || part.type === 'text')) content += part.text
        }
      } else if (item.type === 'function_call') {
        const argumentsText = typeof item.arguments === 'string' ? item.arguments : JSON.stringify(item.arguments ?? {})
        toolCalls.push({
          id: String(item.call_id || item.id || `call_${toolCalls.length}`),
          type: 'function',
          function: { name: String(item.name || ''), arguments: argumentsText || '{}' },
        })
      }
    }
    if (!content && data && typeof data.output_text === 'string') content = data.output_text
    if (!content && toolCalls.length === 0) return null
    return {
      model: (data && typeof data.model === 'string' && data.model) || fallbackModel,
      message: {
        role: 'assistant',
        content,
        ...(toolCalls.length > 0 ? { tool_calls: toolCalls } : {}),
      },
      finishReason: toolCalls.length > 0 ? 'tool_calls' : data && data.status === 'incomplete' ? 'length' : 'stop',
    }
  }

  function parseChatResult(data, fallbackModel) {
    const choice = data && Array.isArray(data.choices) ? data.choices[0] : null
    const message = choice && choice.message ? choice.message : null
    if (!message) return null
    const toolCalls = Array.isArray(message.tool_calls) ? message.tool_calls : undefined
    const content =
      typeof message.content === 'string'
        ? message.content
        : Array.isArray(message.content)
          ? message.content.map((p) => (p && typeof p.text === 'string' ? p.text : '')).join('')
          : ''
    if (!content && (!toolCalls || toolCalls.length === 0)) return null
    return {
      model: (data && typeof data.model === 'string' && data.model) || fallbackModel,
      message: {
        role: 'assistant',
        content,
        ...(toolCalls && toolCalls.length > 0 ? { tool_calls: toolCalls } : {}),
      },
      finishReason: choice.finish_reason || '',
    }
  }

  function parseResponse(data, { useResponses, model }) {
    return useResponses ? parseResponsesResult(data, model) : parseChatResult(data, model)
  }

  function rawError(data, raw) {
    if (data && typeof data === 'object') {
      if (data.error) {
        if (typeof data.error === 'string') return data.error
        if (typeof data.error.message === 'string') return data.error.message
      }
      if (typeof data.message === 'string') return data.message
      if (typeof data.detail === 'string') return data.detail
    }
    return String(raw || '').replace(/\s+/g, ' ').trim()
  }

  function friendlyError(status, detail, label, model) {
    const extra = detail ? ` (${String(detail).slice(0, 180)})` : ''
    if (status === 401 || status === 403) {
      return `${label} rejected the API key. Open Settings and check the key for ${label}.${extra}`
    }
    if (status === 402) return `${label} says the account has no credit for this model.${extra}`
    if (status === 404) {
      return `The model "${model}" was not found on ${label}. Check the model name in Settings.${extra}`
    }
    if (status === 429) {
      return `${label} says the rate limit or free quota is reached. Wait a moment, or pick another model or provider in Settings.${extra}`
    }
    if ((status === 400 || status === 422) && /tool|function|tool_choice|unsupported parameter|not supported/i.test(detail || '')) {
      return `The model "${model}" did not accept the browser tools. Pick a model that supports tool calling in Settings.${extra}`
    }
    return detail ? `${label} error ${status}: ${detail}` : `${label} error ${status}. Try again.`
  }

  function buildRequest({ provider, model, apiKey, baseUrl, messages, tools, maxTokens = 1800, temperature = 0.2, toolChoice }) {
    const resolved = resolveRequest({ provider, model, baseUrl })
    const { info, useResponses, model: cleanModel } = resolved
    const key = String(apiKey || '').trim()
    if (!info.keyless && !info.keyOptional && !key) {
      throw new Error(`Add your ${info.label} API key in Settings.`)
    }
    const headers = { 'content-type': 'application/json', accept: 'application/json' }
    if (key) headers.authorization = `Bearer ${key}`
    if (provider === 'openrouter') {
      headers['HTTP-Referer'] = 'https://aicoded.co.uk'
      headers['X-Title'] = 'AiCoded Browser Agent'
    }
    let body
    if (useResponses) {
      body = toResponsesPayload({ model: cleanModel, messages, tools, toolChoice, maxTokens })
      if (provider === 'muse') body.reasoning = { effort: 'high' }
    } else {
      const openaiReasoning = provider === 'openai' && /^(o\d|gpt-5|chatgpt-5)/i.test(cleanModel)
      body = {
        model: cleanModel,
        messages,
        ...(openaiReasoning ? { max_completion_tokens: maxTokens } : { max_tokens: maxTokens, temperature }),
        ...(Array.isArray(tools) && tools.length > 0 ? { tools, tool_choice: toolChoice || 'auto' } : {}),
      }
    }
    return { url: resolved.url, headers, body, useResponses }
  }

  /** Call the chosen provider. Never throws: returns { ok: true, message, ... } or { ok: false, error }. */
  async function callProvider(options, fetchImpl = fetch) {
    const provider = options && options.provider
    const info = getProvider(provider) || { label: 'API' }
    const model = String((options && options.model) || '').trim()
    let req
    try {
      req = buildRequest(options)
    } catch (err) {
      return { ok: false, status: 0, error: err instanceof Error ? err.message : String(err) }
    }
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 90_000)
    const external = options && options.signal
    const onAbort = () => controller.abort()
    if (external) {
      if (external.aborted) controller.abort()
      else external.addEventListener('abort', onAbort, { once: true })
    }
    let res
    let raw = ''
    try {
      res = await fetchImpl(req.url, {
        method: 'POST',
        headers: req.headers,
        body: JSON.stringify(req.body),
        signal: controller.signal,
      })
      raw = await res.text()
    } catch (err) {
      const name = err && err.name
      if (name === 'AbortError' || name === 'TimeoutError') {
        return { ok: false, status: 504, error: 'The request was stopped or took too long.', aborted: true }
      }
      return {
        ok: false,
        status: 502,
        error: `Could not reach ${info.label}. Check your internet connection and the API address in Settings.`,
      }
    } finally {
      clearTimeout(timer)
      if (external) external.removeEventListener('abort', onAbort)
    }
    let data = null
    try {
      data = raw ? JSON.parse(raw) : null
    } catch {
      data = null
    }
    if (!res.ok) {
      return { ok: false, status: res.status, error: friendlyError(res.status, rawError(data, raw), info.label, model) }
    }
    const parsed = parseResponse(data, { useResponses: req.useResponses, model })
    if (!parsed) {
      return { ok: false, status: 502, error: `${info.label} sent an empty reply. Try again, or pick another model.` }
    }
    return { ok: true, status: 200, ...parsed }
  }

  function parseToolArguments(raw) {
    if (raw && typeof raw === 'object') return { ok: true, value: raw }
    const text = String(raw == null ? '' : raw).trim()
    if (!text) return { ok: true, value: {} }
    try {
      const value = JSON.parse(text)
      if (value && typeof value === 'object' && !Array.isArray(value)) return { ok: true, value }
      return { ok: false, error: 'Tool arguments must be a JSON object.' }
    } catch {
      return { ok: false, error: 'Tool arguments were not valid JSON.' }
    }
  }

  function preview(text, max) {
    const clean = String(text == null ? '' : text).replace(/\s+/g, ' ').trim()
    const limit = max || 60
    return clean.length > limit ? `${clean.slice(0, limit - 1)}…` : clean
  }

  /* ── AiCoded account helpers ──────────────────────────────── */

  function accountFromBase64(value) {
    const bin = atob(value)
    const out = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i)
    return out
  }

  /** Decrypt the locked key vault synced by aicoded.co.uk (PBKDF2 + AES-GCM).
   *  This runs in the side panel; the passphrase never leaves the device. */
  async function decryptVaultPayload(payload, passphrase) {
    const phrase = String(passphrase || '')
    if (!phrase) throw new Error('Enter your AiCoded key vault passphrase.')
    let parsed = null
    try {
      parsed = JSON.parse(String(payload || ''))
    } catch {
      parsed = null
    }
    if (!parsed || parsed.v !== 1 || typeof parsed.salt !== 'string' || typeof parsed.iv !== 'string' || typeof parsed.ct !== 'string') {
      throw new Error('The saved key vault is damaged. Lock your keys again in AiCoded.')
    }
    const iterations = Number(parsed.iter) >= 100000 ? Number(parsed.iter) : 250000
    const subtle = root.crypto && root.crypto.subtle
    if (!subtle) throw new Error('This browser cannot unlock the key vault. Add your key in Settings instead.')
    try {
      const base = await subtle.importKey('raw', new TextEncoder().encode(phrase), 'PBKDF2', false, ['deriveKey'])
      const key = await subtle.deriveKey(
        { name: 'PBKDF2', salt: accountFromBase64(parsed.salt), iterations, hash: 'SHA-256' },
        base,
        { name: 'AES-GCM', length: 256 },
        false,
        ['decrypt']
      )
      const plain = await subtle.decrypt(
        { name: 'AES-GCM', iv: accountFromBase64(parsed.iv) },
        key,
        accountFromBase64(parsed.ct)
      )
      const data = JSON.parse(new TextDecoder().decode(plain))
      const out = {}
      for (const [provider, value] of Object.entries(data || {})) {
        if (typeof value === 'string' && value.trim()) out[provider] = value.trim()
      }
      return out
    } catch {
      throw new Error('That passphrase did not unlock your keys. Check it and try again.')
    }
  }

  /** Keep only provider keys and model choices that this extension supports.
   *  The web app's Ollama key is for Ollama Cloud, while this extension's
   *  Ollama provider is local and keyless. Custom needs a base URL from
   *  Settings, so both are skipped instead of importing a wrong setup. */
  function mapAccountKeys(rawKeys, selection) {
    const UNIMPORTABLE = new Set(['ollama', 'custom'])
    const supported = (provider) => Boolean(PROVIDERS[provider]) && !UNIMPORTABLE.has(provider)
    const keys = {}
    const skipped = []
    for (const [provider, value] of Object.entries(rawKeys && typeof rawKeys === 'object' ? rawKeys : {})) {
      if (typeof value !== 'string' || !value.trim()) continue
      if (supported(provider)) keys[provider] = value.trim()
      else skipped.push(provider)
    }
    let pick = null
    if (selection && typeof selection === 'object' && typeof selection.provider === 'string' && supported(selection.provider)) {
      const model = typeof selection.modelId === 'string' ? selection.modelId.trim().slice(0, 120) : ''
      if (model) pick = { provider: selection.provider, model }
    }
    return { keys, skipped, selection: pick }
  }

  function targetLabel(args, labels) {
    if (args && args.id) {
      const hit = labels && labels.get ? labels.get(String(args.id)) : null
      if (hit && hit.label) return `"${preview(hit.label, 50)}"`
      if (hit && hit.tag) return `<${hit.tag}>`
      return args.id
    }
    if (args && args.selector) return args.selector
    return 'the element'
  }

  /** Short, human-friendly description of an action for the approval card and activity log. */
  function summarizeAction(name, args, labels) {
    const a = args && typeof args === 'object' ? args : {}
    const target = targetLabel(a, labels)
    switch (name) {
      case 'read_page':
        return 'Read this page'
      case 'click':
        return `Click ${target}`
      case 'type_text': {
        const text = preview(a.text, 60)
        return `Type "${text}" into ${target}${a.submit ? ', then press Enter' : ''}`
      }
      case 'select_option':
        return `Choose "${preview(a.value, 50)}" in ${target}`
      case 'press_key':
        return `Press ${String(a.key || 'a key')}`
      case 'scroll':
        return `Scroll ${a.direction || 'down'}`
      case 'navigate':
        return a.url ? `Open ${preview(a.url, 120)}` : `Go ${a.action || 'back'} on this tab`
      case 'list_tabs':
        return 'List open tabs'
      case 'open_tab':
        return `Open ${preview(a.url, 120)} in a new tab`
      default:
        return name
    }
  }

  root.AICODED_EXT = {
    PROVIDERS,
    TOOLS,
    MUTATING,
    READ_ONLY_TOOLS,
    APPROVAL_MODES,
    APPROVAL_MODE_ORDER,
    normalizeApprovalMode,
    approvalDecision,
    RESTRICTED_URL_RE,
    getProvider,
    defaultBaseUrl,
    resolveRequest,
    buildRequest,
    toResponsesPayload,
    parseResponse,
    callProvider,
    parseToolArguments,
    summarizeAction,
    friendlyError,
    decryptVaultPayload,
    mapAccountKeys,
  }
})(typeof globalThis !== 'undefined' ? globalThis : this)
