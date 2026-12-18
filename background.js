chrome.tabs.onCreated.addListener(tabToWindow)
chrome.tabs.onUpdated.addListener(showState)
chrome.action.onClicked.addListener(onClick)

async function tabToWindow({ id: tabId, windowId }) {
  const { tab2window } = await chrome.storage.local.get()
  if (!tab2window) return

  const tabs = await chrome.tabs.query({ windowId })
  if (tabs.length < 2) return

  await chrome.windows.create({ focused: true, tabId })
}

async function showState(tabId, { status }, { url }) {
  if (!status || !isWebsite(url)) return

  const { blockListUrls } = await chrome.storage.local.get({ blockListUrls: [] })
  const isLight = blockListUrls.includes(new URL(url).hostname)

  // the tab may be closed by now
  chrome.action.setIcon({ tabId, path: isLight ? 'sun.png' : 'moon.png' }).catch(() => {})
  chrome.action.setTitle({ tabId, title: chrome.i18n.getMessage(isLight ? 'off' : 'on') }).catch(() => {})
}

const isWebsite = (url) => /^(https?|file):/.test(url)

async function onClick({ id, url }) {
  if (!isWebsite(url)) return

  const host = (new URL(url)).hostname

  chrome.storage.local.get({ blockListUrls: [] }, ({ blockListUrls }) => {
    const index = blockListUrls.indexOf(host);
    (index === -1) ? blockListUrls.push(host) : blockListUrls.splice(index, 1)

    chrome.storage.local.set({ blockListUrls }, async () => {
      // local files have no hostname, so they share one '' entry
      const tabs = await chrome.tabs.query({ url: host ? `*://${host}/*` : 'file:///*' })
      tabs.forEach((tab) => showState(tab.id, { status: tab.status }, tab))
    })
    // Pages switch by themselves, except tabs opened before the extension was installed or updated
    chrome.tabs.sendMessage(id, 'toggled').catch(() => chrome.tabs.reload(id))
  });
}

chrome.runtime.onInstalled.addListener(openOptions)

function openOptions(details) {
  if (details?.reason === 'install') chrome.runtime.openOptionsPage()
}
