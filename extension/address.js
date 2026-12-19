// Where Aha! runs: this computer, or the public address typed into the popup.
const Address = {
  home: 'http://localhost:8000',
  async get() {
    return (await chrome.storage.local.get('address')).address || Address.home
  },
  /** "aha.example.com/people" becomes "https://aha.example.com". Empty means this computer; null is no address. */
  clean(text) {
    const typed = text.trim()
    if (!typed) return Address.home
    const local = /^(https?:\/\/)?(localhost|127\.0\.0\.1)(:|\/|$)/.test(typed)
    try {
      const url = new URL(/^https?:\/\//.test(typed) ? typed : `${local ? 'http' : 'https'}://${typed}`)
      if (local) return Address.home
      return url.protocol === 'https:' && url.hostname.includes('.') ? url.origin : null
    } catch {
      return null
    }
  },
}
if (typeof module !== 'undefined') module.exports = Address
