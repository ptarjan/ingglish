// Behaviour shared by the static word, rhyme and index pages.
(function () {
  function track(name, params) {
    if (window.gtag) window.gtag('event', name, params);
  }

  document.addEventListener('click', function (e) {
    var button = e.target.closest('[data-say]');
    if (!button || !window.speechSynthesis) return;
    var speech = new SpeechSynthesisUtterance(button.dataset.say);
    speech.lang = 'en-US';
    speechSynthesis.cancel();
    speechSynthesis.speak(speech);
    track('speak');
  });

  document.addEventListener('submit', function (e) {
    var form = e.target;
    e.preventDefault();
    var text = form.elements.t.value.trim();
    if (!text) return;
    track(form.dataset.event, { word: form.dataset.word });
    // One word has a page of its own; anything longer goes to the translator. The text rides in
    // the fragment because robots.txt blocks the query form.
    var isLookup = form.classList.contains('find') && !/\s/.test(text);
    location.href = isLookup
      ? '/word/' + encodeURIComponent(text.toLowerCase()) + '/'
      : '/text/#text=' + encodeURIComponent(text);
  });

  // The translator needs this dictionary; fetch it while the visitor is still typing.
  var warmed = false;
  document.addEventListener('focusin', function (e) {
    if (warmed || !e.target.closest('form')) return;
    warmed = true;
    fetch('/ipa-dicts/en.json').catch(function () {});
  });
})();
