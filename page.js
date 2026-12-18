// iframes follow the top page's blocklist entry, so they opt out of force dark too
// shortcut: a sandboxed top page reports its origin as 'null' (URL throws, frame stays dark)
const origins = location.ancestorOrigins
const host = new URL(origins[origins.length - 1] || location.href).hostname
const config = { attributes: false, childList: true, subtree: false }
const originals = new Map()
let isLight, observer

const dom = {
  get themeColor() {
    return document.head.querySelector('meta[name="theme-color"]') || document.createElement('meta')
  },

  get colorScheme() {
    return document.head.querySelector('meta[name="color-scheme"]') || document.createElement('meta')
  },

  get contrast() {
    return document.documentElement.style.getPropertyValue('--blackout-contrast')
  },

  set contrast(val) {
    document.documentElement.style.setProperty('--blackout-contrast', +(val))
  },
}

const callback = (element, name, content) => {
  const observerCallback = (_, observer) => {
    const meta = dom[element]
    if (meta.content !== content) setMeta(element, name, content)
  }

  return observerCallback
}

const observe = (isLight) => {
  const observerCallback = isLight ? callback('colorScheme', 'color-scheme', 'only light') : callback('themeColor', 'theme-color', '#000000')

  observer = new MutationObserver(observerCallback)
  observer.observe(document.head, config)
}

const update = () => {
  chrome.storage.local.get({ contrast: '1.4', blockListUrls: [] }, ({ blockListUrls, contrast }) => {
    isLight = blockListUrls.includes(host)

    restore()
    pinLight()
    if (!isLight && window !== window.top) return

    observe(isLight)
    if (isLight) return setMeta('colorScheme', 'color-scheme', 'only light')

    if (dom.contrast !== contrast) dom.contrast = contrast

    setMeta('themeColor', 'theme-color', '#000000')
  })
}

const setMeta = (element, name, content) => {
  const meta = dom[element]
  if (!originals.has(meta)) originals.set(meta, meta.isConnected ? meta.content : null)
  meta.name = name
  meta.content = content
  document.head.appendChild(meta)
}

// Gives the page its own metas back before switching
const restore = () => {
  observer?.disconnect()
  originals.forEach((content, meta) => (content === null ? meta.remove() : (meta.content = content)))
  originals.clear()
}

// Force dark still darkens a plain 'light' root, and an iframe set to light, so pin those roots to 'only light'
// shortcut: cross-origin iframes can't see their frame element, and prefers-color-scheme still reports dark; chrome.debugger's setAutoDarkModeOverride fixes both
const sheet = new CSSStyleSheet()
sheet.replaceSync(':root { color-scheme: only light !important }')

const pinLight = () => {
  sheet.disabled = true // to read the page's own value
  if (!isLight) return

  if (!document.adoptedStyleSheets.includes(sheet)) document.adoptedStyleSheets.push(sheet)
  const elements = [document.documentElement, window.frameElement]
  sheet.disabled = !elements.some((element) => element && getComputedStyle(element).colorScheme === 'light')
}

// Theme switches. Inline styles on the root are light.css's job, and some pages write them on every scroll
const themeObserver = new MutationObserver((records) => {
  if (records.some(({ target, attributeName }) => target === window.frameElement || attributeName !== 'style')) pinLight()
})
themeObserver.observe(document.documentElement, { attributes: true })
if (window.frameElement) themeObserver.observe(window.frameElement, { attributes: true, attributeFilter: ['style', 'class'] })
document.addEventListener('DOMContentLoaded', pinLight)
window.addEventListener('load', pinLight)

// document.open() (pages that decrypt or rebuild themselves) swaps the root and drops our metas
let root = document.documentElement
new MutationObserver(() => {
  if (!document.documentElement || document.documentElement === root) return
  root = document.documentElement
  themeObserver.observe(root, { attributes: true })
  update()
}).observe(document, { childList: true })

update()
chrome.storage.local.onChanged.addListener(update)
chrome.runtime.onMessage.addListener(() => {}) // tells background.js this tab updates itself
