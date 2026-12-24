'use strict';
// Speech recognition behind one small interface, so the page does not care who listens.
// start({partial, done, error}): done receives a list of possible transcripts.
window.Speech = (() => {
  const Web = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null, guard;
  return {
    available: () => !!Web,
    start(on) {
      let alts = [], failed = null;
      rec = new Web();
      rec.lang = 'en-GB'; rec.interimResults = true; rec.maxAlternatives = 5; rec.continuous = false;
      rec.onresult = e => {
        alts = [];
        for (const r of e.results) for (const a of r) alts.push(a.transcript);
        on.partial(e.results[0][0].transcript);
      };
      rec.onerror = e => { failed = e.error; };
      rec.onend = () => { clearTimeout(guard); rec = null; failed && failed !== 'no-speech' && !alts.length ? on.error(failed) : on.done(alts); };
      rec.start();
    },
    stop() {
      if (!rec) return;
      const r = rec; r.stop();
      clearTimeout(guard); guard = setTimeout(() => { if (rec === r) { r.onerror({ error: 'no-answer' }); r.onend(); } }, 2500); // some phones never answer
    },
    abort() { clearTimeout(guard); if (rec) { rec.onend = rec.onresult = rec.onerror = null; rec.abort(); rec = null; } }
  };
})();
