// 앱 안에서는 휴대폰의 음성 엔진(TTS)으로 읽어요.
// 웹 브라우저용 speechSynthesis와 같은 모양으로 감싸서, 앱 코드가 그대로 동작하게 해요.
(function () {
  var C = window.Capacitor;
  if (!C || !C.isNativePlatform || !C.isNativePlatform() || !C.registerPlugin) return;
  var TTS = C.registerPlugin('TextToSpeech');
  var list = [], listeners = [], current = null, stopTimer = null;

  function loadVoices() {
    TTS.getSupportedVoices().then(function (r) {
      list = (r && r.voices || []).map(function (v, i) {
        return { name: v.name || v.voiceURI || ('voice ' + i), lang: v.lang || '', localService: v.localService !== false, voiceURI: v.voiceURI, _i: i };
      });
      listeners.forEach(function (f) { try { f(); } catch (e) {} });
    }).catch(function () {});
  }

  function Utterance(text) { this.text = text; this.lang = 'ko-KR'; this.rate = 1; this.pitch = 1; this.volume = 1; this.voice = null; }

  var ss = {
    speaking: false, paused: false, pending: false,
    getVoices: function () { return list; },
    speak: function (u) {
      if (stopTimer) { clearTimeout(stopTimer); stopTimer = null; }
      current = u; ss.speaking = true;
      var opts = { text: u.text, lang: u.lang || 'ko-KR', rate: u.rate || 1, pitch: u.pitch || 1, volume: u.volume == null ? 1 : u.volume, category: 'playback', queueStrategy: 0 };
      if (u.voice && typeof u.voice._i === 'number') opts.voice = u.voice._i;
      setTimeout(function () { if (current === u && u.onstart) u.onstart({}); }, 30);
      TTS.speak(opts).then(function () {
        if (current === u) { current = null; ss.speaking = false; if (u.onend) u.onend({}); }
      }).catch(function (e) {
        if (current === u) { current = null; ss.speaking = false; if (u.onerror) u.onerror({ error: 'synthesis-failed', message: String(e && e.message || e) }); }
      });
    },
    cancel: function () {
      if (current) { var u = current; current = null; ss.speaking = false; if (u.onerror) u.onerror({ error: 'interrupted' }); }
      // 바로 다음에 speak가 오면 멈추지 않아요. 새 문장이 이전 문장을 대신해요.
      if (stopTimer) clearTimeout(stopTimer);
      stopTimer = setTimeout(function () { stopTimer = null; TTS.stop().catch(function () {}); }, 0);
    },
    pause: function () {}, resume: function () {},
    addEventListener: function (name, f) { if (name === 'voiceschanged') listeners.push(f); }
  };

  try { Object.defineProperty(window, 'speechSynthesis', { value: ss, configurable: true, writable: true }); } catch (e) { window.speechSynthesis = ss; }
  try { Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: Utterance, configurable: true, writable: true }); } catch (e) { window.SpeechSynthesisUtterance = Utterance; }
  loadVoices();
})();
