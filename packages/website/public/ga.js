// Google Analytics for every page, without the bots that inflate its numbers.
//
// Those bots arrive with no referrer and touch nothing, so a visit with no referrer is counted
// only once someone moves, taps, types or scrolls. Events wait in dataLayer until then. Visits
// from a search or a link are counted at once, as Google Analytics normally does.
(function () {
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () {
    window.dataLayer.push(arguments);
  };
  window.gtag('js', new Date());
  window.gtag('config', 'G-2RPKS54P74');

  if (navigator.webdriver) return;

  var signs = ['pointermove', 'pointerdown', 'touchstart', 'wheel', 'keydown'];

  function load() {
    var script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=G-2RPKS54P74';
    document.head.appendChild(script);
  }

  function onSign(event) {
    if (!event.isTrusted) return;
    signs.forEach(function (type) {
      window.removeEventListener(type, onSign);
    });
    load();
  }

  if (document.referrer) {
    load();
  } else {
    signs.forEach(function (type) {
      window.addEventListener(type, onSign, { passive: true });
    });
  }
})();
