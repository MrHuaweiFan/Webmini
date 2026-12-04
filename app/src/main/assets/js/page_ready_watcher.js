(function () {
  try {
    if (window.top !== window) return;
    /* Gemini only. The app's other pages (Google sign-in) never report ready. */
    var hst = (location.hostname || '').toLowerCase();
    if (hst !== 'gemini.google.com' && !/\.gemini\.google\.com$/.test(hst)) return;
    if (window._webminiReadyWatch) return;
    window._webminiReadyWatch = true;
    var sent = false,
      started = Date.now(),
      composerSince = 0;
    function fire() {
      if (sent) return;
      sent = true;
      try {
        if (window.AndroidBridge && window.AndroidBridge.pageReady) window.AndroidBridge.pageReady();
      } catch (e) {}
    }
    function vis(el) {
      try {
        var r = el && el.getClientRects();
        /* rendered AND non-zero size: a hidden or collapsed element still has a node. */
        return !!(r && r.length && r[0].height > 0 && r[0].width > 0);
      } catch (e) {
        return false;
      }
    }
    function composer() {
      /* Gemini's prompt box is a Quill editor inside <rich-textarea>. */
      return (
        document.querySelector('rich-textarea .ql-editor[contenteditable="true"]') ||
        document.querySelector('div[contenteditable="true"][role="textbox"]') ||
        document.querySelector('rich-textarea')
      );
    }
    function tick() {
      if (sent) return true;
      var now = Date.now();
      if (now - started > 8000) {
        fire();
        return true;
      }
      try {
        if (vis(composer())) {
          /* The app shell, composer and greeting render together. A short grace
             lets the first frame with the page's own theme paint before the
             loading screen fades out. */
          if (!composerSince) composerSince = now;
          if (now - composerSince >= 300) {
            fire();
            return true;
          }
        } else {
          composerSince = 0;
        }
      } catch (e) {}
      return false;
    }
    var iv = setInterval(function () {
      if (tick()) clearInterval(iv);
    }, 100);
  } catch (e) {}
})();
