document.documentElement.lang = chrome.i18n.getUILanguage()
for (const element of document.querySelectorAll('[data-i18n]')) {
  element.textContent = chrome.i18n.getMessage(element.dataset.i18n)
}

const save = ({ target: { checked, value, name, type } }) => {
  chrome.storage.local.set({ [name]: ['checkbox'].includes(type) ? checked : value })
}

const openLink = () => {
  chrome.tabs.create({ url: 'chrome://flags/#enable-force-dark' })
}

const preview = ({ target: { value } }) => {
  document.documentElement.style.setProperty('--contrast', value)
}

chrome.storage.local.get({ tab2window: false, contrast: 1.4 }, ({ tab2window, contrast }) => {
  window.tab2window.checked = tab2window
  window.contrast.value = contrast
  preview({ target: window.contrast })
})

window.tab2window.addEventListener('change', save)
window.contrast.addEventListener('change', save)
window.contrast.addEventListener('input', preview)
window.settingsLink.addEventListener('click', openLink)

window.setup.hidden = getComputedStyle(window.probe).backgroundColor !== 'rgb(255, 255, 255)'
