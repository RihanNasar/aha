// Reading Meet's captions. Meet has no API for them, so this reads the page.
// It relies on the page's structure (a picture, then a name, then the words), not on
// Meet's class names, which change often. If capture stops working, look here first.
;(function (root) {
  const tidy = (text) => text.replace(/\s+/g, ' ').trim()

  /** Text of an element, leaving out buttons and icon names. */
  function textOf(el) {
    if (el.nodeType === 3) return el.nodeValue
    if (el.nodeType !== 1 || el.matches('button, [role="button"], i, style, script')) return ''
    return [...el.childNodes].map(textOf).join(' ')
  }

  function findRegion(doc) {
    const regions = [...doc.querySelectorAll('[role="region"][aria-label]')]
    return regions.find((r) => /caption|subtitle/i.test(r.getAttribute('aria-label'))) ?? null
  }

  /** The captions on screen now: [{ el, speaker, text }], oldest first. */
  function readEntries(region) {
    const entries = []
    for (const img of region.querySelectorAll('img')) {
      let el = img.parentElement
      while (el !== region && !tidy(textOf(el))) el = el.parentElement
      const speaker = tidy(textOf(el))
      let text = ''
      while (!text && el !== region) {
        el = el.parentElement
        if (el.querySelectorAll('img').length > 1) break
        text = tidy(textOf(el)).slice(speaker.length).trim()
      }
      if (speaker && text) entries.push({ el: img, speaker, text })
    }
    return entries
  }

  const key = (word) => word.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '')

  /** Meet rewrites a caption as it listens, and trims the start of long ones.
   *  Returns the combined text, or null when `next` is a different piece of speech. */
  function merge(old, next) {
    const a = old.split(' ')
    const b = next.split(' ')
    const ka = a.map(key)
    const kb = b.map(key)
    if (ka[0] === kb[0] && ka[1] === kb[1]) return next
    // The start was trimmed: find where `next` begins inside `old`, and keep what came before.
    const probe = Math.min(3, kb.length)
    if (probe === 3) {
      for (let i = ka.length - probe; i > 0; i--) {
        if (kb.slice(0, probe).every((w, j) => w === ka[i + j])) return [...a.slice(0, i), ...b].join(' ')
      }
    }
    // Early words are often corrected while the sentence is still forming.
    const shared = kb.filter((w) => ka.includes(w)).length
    if (b.length >= a.length && (a.length <= 4 || shared / a.length > 0.5)) return next
    return null
  }

  /** Adds what is on screen to `lines`. `seen` maps a caption element to its line. */
  function update(lines, seen, entries, now) {
    let changed = false
    for (const { el, speaker, text } of entries) {
      const line = seen.get(el)
      const joined = line && line.speaker === speaker ? merge(line.text, text) : null
      if (joined !== null) {
        if (joined !== line.text) {
          line.text = joined
          changed = true
        }
      } else {
        const fresh = { speaker, start: now, text }
        lines.push(fresh)
        seen.set(el, fresh)
        changed = true
      }
    }
    return changed
  }

  function stamp(seconds) {
    const s = Math.floor(seconds)
    const two = (n) => String(n).padStart(2, '0')
    const tail = `${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`
    return s >= 3600 ? `${Math.floor(s / 3600)}:${tail}` : tail
  }

  /** The tracker's paste format. `roles` maps each name to 'tutor', 'student' or 'skip'. */
  function toTranscript(lines, roles) {
    return lines
      .filter((l) => roles[l.speaker] === 'tutor' || roles[l.speaker] === 'student')
      .map((l) => `[${stamp(l.start)}] ${roles[l.speaker] === 'tutor' ? 'Tutor' : 'Student'}: ${l.text}`)
      .join('\n')
  }

  root.Captions = { findRegion, readEntries, merge, update, stamp, toTranscript }
})(globalThis)
