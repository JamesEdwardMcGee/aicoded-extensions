// Content script for the AiCoded Browser Agent extension.
// Runs on normal web pages. It reads the page and performs clicks, typing,
// scrolling and key presses when the extension background asks.
(function () {
  'use strict'
  if (window.__aicodedAgentContentLoaded) return
  window.__aicodedAgentContentLoaded = true

  const ID_ATTR = 'data-aicoded-id'
  const SELECTOR =
    'a[href], button, input:not([type="hidden"]), textarea, select, [role="button"], [role="link"], [role="checkbox"], [role="radio"], [role="menuitem"], [role="tab"], [role="combobox"], [role="option"], [contenteditable="true"], [contenteditable=""], summary'

  let idCounter = 1

  function clean(text, max) {
    const value = String(text == null ? '' : text).replace(/\s+/g, ' ').trim()
    const limit = max || 100
    return value.length > limit ? `${value.slice(0, limit - 1)}…` : value
  }

  function isVisible(el) {
    if (!el || !(el instanceof Element)) return false
    if (el.closest('[aria-hidden="true"]')) return false
    const style = window.getComputedStyle(el)
    if (!style || style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse') return false
    if (Number(style.opacity) === 0) return false
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 && rect.height <= 0) return false
    // Off-screen elements are still usable after scrollIntoView, so keep them.
    return true
  }

  function labelFor(el) {
    const tag = el.tagName.toLowerCase()
    const aria = el.getAttribute('aria-label')
    if (aria && aria.trim()) return clean(aria)
    const labelledBy = el.getAttribute('aria-labelledby')
    if (labelledBy) {
      const text = labelledBy
        .split(/\s+/)
        .map((id) => document.getElementById(id)?.textContent || '')
        .join(' ')
      if (text.trim()) return clean(text)
    }
    if (tag === 'input' || tag === 'textarea' || tag === 'select') {
      const id = el.getAttribute('id')
      if (id) {
        const lab = document.querySelector(`label[for="${CSS.escape(id)}"]`)
        if (lab && lab.textContent.trim()) return clean(lab.textContent)
      }
      const wrapping = el.closest('label')
      if (wrapping && wrapping.textContent.trim()) return clean(wrapping.textContent)
      const placeholder = el.getAttribute('placeholder')
      if (placeholder && placeholder.trim()) return clean(placeholder)
      const name = el.getAttribute('name') || el.getAttribute('title')
      if (name && name.trim()) return clean(name)
      return clean(el.getAttribute('value') || tag)
    }
    const text = el.innerText || el.textContent || ''
    if (text.trim()) return clean(text)
    const title = el.getAttribute('title')
    if (title && title.trim()) return clean(title)
    const img = el.querySelector('img[alt]')
    if (img && img.getAttribute('alt')) return clean(img.getAttribute('alt'))
    return clean(el.getAttribute('name') || tag)
  }

  function elementInfo(el, id) {
    const tag = el.tagName.toLowerCase()
    const info = { id, tag, label: labelFor(el) }
    const role = el.getAttribute('role')
    if (role) info.role = role
    const type = el.getAttribute('type')
    if (type) info.type = type.toLowerCase()
    if (tag === 'a') {
      const href = el.getAttribute('href')
      if (href) info.href = clean(href, 180)
    }
    if (tag === 'input' || tag === 'textarea' || tag === 'select') {
      if (el.disabled) info.disabled = true
      if (type && type.toLowerCase() === 'password') {
        info.value = el.value ? '••••' : ''
      } else if (tag === 'select') {
        info.value = clean(el.value, 80)
      } else {
        info.value = clean(el.value, 100)
      }
      if (tag === 'input' && (type === 'checkbox' || type === 'radio')) info.checked = Boolean(el.checked)
      if (el.getAttribute('placeholder')) info.placeholder = clean(el.getAttribute('placeholder'), 100)
    }
    if (el.disabled) info.disabled = true
    if (el.isContentEditable) info.editable = true
    return info
  }

  function collectElements() {
    // Fresh ids on every read, so the model never uses an id that means
    // something else after a page update.
    for (const old of document.querySelectorAll(`[${ID_ATTR}]`)) old.removeAttribute(ID_ATTR)
    idCounter = 1
    const list = []
    for (const el of document.querySelectorAll(SELECTOR)) {
      if (!isVisible(el)) continue
      const id = `e${idCounter++}`
      el.setAttribute(ID_ATTR, id)
      list.push(elementInfo(el, id))
      if (list.length >= 160) break
    }
    return list
  }

  function snapshot(include, maxChars) {
    const mode = include === 'text' || include === 'elements' ? include : 'all'
    const text =
      mode === 'elements'
        ? undefined
        : String((document.body && document.body.innerText) || '')
            .replace(/[ \t]+\n/g, '\n')
            .replace(/\n{3,}/g, '\n\n')
            .trim()
    const limit = Math.max(500, Math.min(16000, Number(maxChars) || 9000))
    const elements = mode === 'text' ? undefined : collectElements()
    return {
      ok: true,
      title: document.title || '',
      url: location.href,
      scrollY: Math.round(window.scrollY || 0),
      scrollHeight: Math.max(document.documentElement ? document.documentElement.scrollHeight : 0, document.body ? document.body.scrollHeight : 0),
      viewportHeight: window.innerHeight,
      text: text === undefined ? undefined : text.slice(0, limit),
      textTruncated: text === undefined ? undefined : text.length > limit,
      textLength: text === undefined ? undefined : text.length,
      elements,
      elementCount: elements ? elements.length : undefined,
    }
  }

  function resolveTarget(args) {
    const a = args && typeof args === 'object' ? args : {}
    let el = null
    if (a.id) {
      el = document.querySelector(`[${ID_ATTR}="${CSS.escape(String(a.id))}"]`)
      if (!el) return { error: `Element ${a.id} is no longer on the page. Call read_page again for fresh ids.` }
    } else if (a.selector) {
      try {
        el = document.querySelector(String(a.selector))
      } catch {
        return { error: 'That CSS selector is not valid.' }
      }
      if (!el) return { error: `No element matches selector ${String(a.selector).slice(0, 120)}.` }
    } else {
      return { error: 'Give an element id from read_page (or a CSS selector).' }
    }
    return { el }
  }

  function focusElement(el) {
    try {
      el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'auto' })
    } catch {
      // Ignore scroll errors.
    }
    try {
      if (typeof el.focus === 'function') el.focus({ preventScroll: true })
    } catch {
      // Ignore focus errors.
    }
  }

  function nativeSetValue(el, value) {
    const proto =
      el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')
    if (setter && setter.set) setter.set.call(el, value)
    else el.value = value
  }

  function keyEvent(el, type, key) {
    const code = key.length === 1 ? `Key${key.toUpperCase()}` : key
    const event = new KeyboardEvent(type, { key, code, bubbles: true, cancelable: true, composed: true })
    return el.dispatchEvent(event)
  }

  function pressEnter(el) {
    const notCancelled = keyEvent(el, 'keydown', 'Enter')
    keyEvent(el, 'keypress', 'Enter')
    keyEvent(el, 'keyup', 'Enter')
    if (notCancelled && el.form && typeof el.form.requestSubmit === 'function') {
      try {
        el.form.requestSubmit()
      } catch {
        // The site may handle Enter itself.
      }
    }
  }

  function appInfo(el) {
    return { tag: el.tagName.toLowerCase(), label: labelFor(el) }
  }

  function doClick(args) {
    const found = resolveTarget(args)
    if (found.error) return { ok: false, error: found.error }
    const el = found.el
    focusElement(el)
    if (el.disabled) return { ok: false, error: `"${labelFor(el)}" is disabled.` }
    const rect = el.getBoundingClientRect()
    const opts = {
      bubbles: true,
      cancelable: true,
      composed: true,
      view: window,
      button: 0,
      clientX: rect.left + rect.width / 2,
      clientY: rect.top + rect.height / 2,
    }
    try {
      if (typeof PointerEvent === 'function') el.dispatchEvent(new PointerEvent('pointerdown', opts))
      el.dispatchEvent(new MouseEvent('mousedown', opts))
      if (typeof PointerEvent === 'function') el.dispatchEvent(new PointerEvent('pointerup', opts))
      el.dispatchEvent(new MouseEvent('mouseup', opts))
    } catch {
      // Fall back to a plain click below.
    }
    if (typeof el.click === 'function') el.click()
    else el.dispatchEvent(new MouseEvent('click', opts))
    return { ok: true, message: `Clicked "${labelFor(el)}".`, element: appInfo(el) }
  }

  function doType(args) {
    const found = resolveTarget(args)
    if (found.error) return { ok: false, error: found.error }
    const el = found.el
    const text = String(args && args.text != null ? args.text : '')
    const clear = !(args && args.clear === false)
    focusElement(el)
    if (el.disabled || el.readOnly) return { ok: false, error: `"${labelFor(el)}" cannot be edited.` }
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
      if (el instanceof HTMLInputElement && ['checkbox', 'radio', 'file', 'submit', 'button', 'range', 'color', 'hidden'].includes(el.type)) {
        return { ok: false, error: `"${labelFor(el)}" is not a text field (type ${el.type}).` }
      }
      nativeSetValue(el, clear ? '' : el.value)
      el.dispatchEvent(new Event('input', { bubbles: true }))
      nativeSetValue(el, clear ? text : `${el.value}${text}`)
      el.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
      el.dispatchEvent(new Event('change', { bubbles: true }))
    } else if (el.isContentEditable) {
      if (clear) el.textContent = ''
      el.textContent = `${el.textContent || ''}${text}`
      el.dispatchEvent(
        new InputEvent('input', { bubbles: true, composed: true, inputType: 'insertText', data: text })
      )
    } else {
      return { ok: false, error: `"${labelFor(el)}" is not a text field.` }
    }
    if (args && args.submit) pressEnter(el)
    const info = appInfo(el)
    return {
      ok: true,
      message: `Typed ${text.length} ${text.length === 1 ? 'character' : 'characters'} into "${info.label}"${args && args.submit ? ' and pressed Enter' : ''}.`,
      element: info,
    }
  }

  function doSelect(args) {
    const found = resolveTarget(args)
    if (found.error) return { ok: false, error: found.error }
    const el = found.el
    if (!(el instanceof HTMLSelectElement)) return { ok: false, error: `"${labelFor(el)}" is not a dropdown menu.` }
    const wanted = String((args && args.value) != null ? args.value : '')
    const option =
      Array.from(el.options).find((o) => o.value === wanted) ||
      Array.from(el.options).find((o) => clean(o.textContent, 200).toLowerCase() === wanted.trim().toLowerCase()) ||
      Array.from(el.options).find((o) => clean(o.textContent, 200).toLowerCase().includes(wanted.trim().toLowerCase()))
    if (!option) {
      const choices = Array.from(el.options)
        .slice(0, 12)
        .map((o) => `"${clean(o.textContent, 40)}"`)
        .join(', ')
      return { ok: false, error: `No option matches "${wanted}". Options: ${choices}` }
    }
    focusElement(el)
    nativeSetValue(el, option.value)
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.dispatchEvent(new Event('change', { bubbles: true }))
    return { ok: true, message: `Selected "${clean(option.textContent, 80)}".`, element: appInfo(el) }
  }

  function doPressKey(args) {
    const key = String((args && args.key) || '').trim()
    if (!key) return { ok: false, error: 'Give a key name, such as Enter or Escape.' }
    if (key.length > 24) return { ok: false, error: 'That key name is too long.' }
    let target = document.activeElement
    if (!target || target === document.body || target === document.documentElement) {
      const focusable = Array.from(document.querySelectorAll(SELECTOR)).filter(isVisible)
      target = focusable[0] || document.body
      if (target !== document.body) focusElement(target)
    }
    if (key === 'Tab') {
      const focusable = Array.from(document.querySelectorAll(SELECTOR)).filter(isVisible)
      if (focusable.length > 0) {
        const current = focusable.indexOf(document.activeElement)
        const next = focusable[(current + 1 + focusable.length) % focusable.length]
        focusElement(next)
        return { ok: true, message: `Focused "${labelFor(next)}".`, element: appInfo(next) }
      }
    }
    if (key === 'Enter') {
      pressEnter(target)
      return { ok: true, message: 'Pressed Enter.' }
    }
    keyEvent(target, 'keydown', key)
    keyEvent(target, 'keypress', key)
    keyEvent(target, 'keyup', key)
    return { ok: true, message: `Pressed ${key}.` }
  }

  function doScroll(args) {
    const direction = String((args && args.direction) || 'down')
    const viewport = window.innerHeight || document.documentElement.clientHeight || 600
    const amount = Math.max(100, Math.min(20000, Number(args && args.amount) || Math.round(viewport * 0.75)))
    const maxY = Math.max(0, document.documentElement.scrollHeight - viewport)
    if (direction === 'top') window.scrollTo(0, 0)
    else if (direction === 'bottom') window.scrollTo(0, maxY)
    else if (direction === 'up') window.scrollBy(0, -amount)
    else window.scrollBy(0, amount)
    return {
      ok: true,
      message: `Scrolled ${direction}.`,
      scrollY: Math.round(window.scrollY || 0),
      scrollHeight: document.documentElement.scrollHeight,
      viewportHeight: viewport,
    }
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || msg.source !== 'aicoded-agent') return false
    try {
      if (msg.type === 'READ') sendResponse(snapshot(msg.args && msg.args.include, msg.args && msg.args.max_chars))
      else if (msg.type === 'CLICK') sendResponse(doClick(msg.args))
      else if (msg.type === 'TYPE') sendResponse(doType(msg.args))
      else if (msg.type === 'SELECT') sendResponse(doSelect(msg.args))
      else if (msg.type === 'KEY') sendResponse(doPressKey(msg.args))
      else if (msg.type === 'SCROLL') sendResponse(doScroll(msg.args))
      else sendResponse({ ok: false, error: 'Unknown page command.' })
    } catch (err) {
      sendResponse({ ok: false, error: err instanceof Error ? err.message : 'The page command failed.' })
    }
    return false
  })
})()
