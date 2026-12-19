// Pip's live tips. Simple counting over the captions on this computer: nothing is sent anywhere
// during the class, and a tip never claims an answer was right or wrong.
;(function (root) {
  const OKAY = new Set(
    ('ok okay yes yeah yep yup hmm mm mhm uh huh right sure fine sir miss maam madam teacher got it clear understood noted ' +
      'thank thanks you i see alright cool good no doubt doubts ഓക്കെ അതെ ശരി മനസ്സിലായി സാർ').split(' '),
  )
  const words = (text) => text.toLowerCase().replace(/[’']/g, '').match(/[\p{L}\p{M}\p{N}]+/gu) ?? []
  const onlyOkay = (text) => words(text).every((w) => OKAY.has(w))
  const HOLLOW = /\b(ok(ay)?|clear|got it|understood|understand|any doubts?|right)\s*\?\s*$/i

  const GAP = 45 // seconds between tips
  const QUIET = 150 // seconds of only the teacher
  const REPLY_WORDS = 12

  /**
   * The next tip, or null. `memory` is kept by the caller between calls.
   * "You" is what Meet calls the person using this browser, who is taken to be the teacher.
   */
  function tip(lines, now, memory, teacher = 'You') {
    const last = lines.at(-1)
    if (!last || !lines.some((l) => l.speaker === teacher)) return null
    memory.start ??= lines[0].start
    const said = (kind, key, text, cheer = false) => {
      if (memory[kind] === key || now - (memory.at ?? -Infinity) < GAP) return null
      memory[kind] = key
      memory.at = now
      return { text, cheer }
    }
    const replies = lines.filter((l) => l.speaker !== teacher)
    const name = (l) => l.speaker.split(' ')[0]

    // A line may still be growing, so a reply counts once someone else has spoken or it has settled.
    const answer = replies.at(-1)
    if (answer && words(answer.text).length >= REPLY_WORDS && last !== answer) {
      const found = said('explained', answer.start, `${name(answer)} is explaining it, not just agreeing. More of that!`, true)
      if (found) return found
    }
    const three = replies.slice(-3)
    if (three.length === 3 && three.every((l) => onlyOkay(l.text))) {
      const found = said('okays', three[0].start, `Three “okay”s in a row. Ask ${name(three[2])} to say it back in their own words.`)
      if (found) return found
    }
    const spoke = replies.filter((l) => !onlyOkay(l.text)).at(-1)?.start ?? memory.start
    if (last.speaker === teacher && now - spoke > QUIET) {
      const found = said('quiet', Math.floor((now - spoke) / QUIET) + ':' + spoke, `${Math.round((now - spoke) / 60)} minutes of just you. Good moment for a question.`)
      if (found) return found
    }
    if (last.speaker === teacher && HOLLOW.test(last.text)) {
      return said('hollow', last.start, 'That gets an easy yes. Try “How would you explain it to a friend?”')
    }
    return null
  }

  root.Coach = { tip, onlyOkay }
})(globalThis)
