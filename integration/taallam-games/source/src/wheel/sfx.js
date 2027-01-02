// Synthesized soft effects only (WebAudio). No speech is generated here. Spoken audio is played through play(path) when real recordings exist.
export class Sfx {
  constructor() { this.on = true; this.ctx = null; this.voice = null; this.voicePath = null; /* FAIL CLOSED: no spoken file plays until wheel.js installs the real blocked-audio check after the list loaded */ this.blocked = () => true; window.addEventListener('pagehide', () => this.stopVoice()); }
  _c() { if (!this.ctx) { const A = window.AudioContext || window.webkitAudioContext; if (A) this.ctx = new A(); } return this.ctx; }
  tone(f, d = .12, type = 'sine', v = .08, when = 0) { if (!this.on) return; const c = this._c(); if (!c) return; const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; const t = c.currentTime + when; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + d + .02); }
  tick() { this.tone(900, .04, 'square', .03); }
  ok() { this.tone(660, .12, 'sine', .08); this.tone(880, .16, 'sine', .08, .09); }
  soft() { this.tone(330, .18, 'sine', .05); }
  cheer() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, .22, 'triangle', .07, i * .1)); }
  // One voice at a time. A new play() or playSeq() cancels the previous one, including the rest of a sequence. Returns false when audio is off. A missing file is skipped silently.
  play(path, onend, keep) { if (!keep) this.tok = (this.tok || 0) + 1; if (!this.on) return false; if (this.blocked && this.blocked(path)) return false; try { if (this.voice) { this.voice.pause(); this.voice = null; this.voicePath = null; } const a = new Audio(path); let fin = false; const end = () => { if (fin) return; fin = true; if (this.voice === a) { this.voice = null; this.voicePath = null; } onend && onend(); }; a.onerror = end; a.onended = end; this.voice = a; this.voicePath = path; a.play().then(() => { try { this.onVoice && this.onVoice(a); } catch (e) { } }, end); return true; } catch (e) { return false; } }
  stopVoice() { this.tok = (this.tok || 0) + 1; const a = this.voice; this.voice = null; this.voicePath = null; if (a) { a.onended = null; a.onerror = null; a.pause(); } }
  // clips in order (e.g. prompt prefix + letter name)
  playSeq(paths, onend) { const tok = this.tok = (this.tok || 0) + 1; const go = i => { if (tok !== this.tok) return; if (i >= paths.length) { onend && onend(); return; } if (!this.play(paths[i], () => go(i + 1), true)) go(i + 1); }; go(0); return paths.length > 0; }
}
