/* Optional, and OFF for Gemini (SiteConfig.FOCUS_GUARD_ENABLED = false): the original
   * Webmini never needed it. Kept adapted to Gemini's page so it can be switched on if
   * the site starts raising the keyboard by itself in an open chat. */
(function () {
  if (window.__webminiFocusGuard) return;
  window.__webminiFocusGuard = true;
  try {
    if (window.top !== window) return;
  } catch (e) {
    return;
  }
  function hostOk() {
    try {
      var h = (location.hostname || '').toLowerCase();
      return h === 'gemini.google.com' || h.endsWith('.gemini.google.com');
    } catch (e) {
      return false;
    }
  }
  if (!hostOk()) return;
  function isExistingChat() {
    try {
      var p = location.pathname || '';
      /* /app is the start page (a new chat); /app/<id> is an open chat. */
      return /^\/(app|gem\/[^/]+)\/[^/]+/.test(p);
    } catch (e) {
      return false;
    }
  }
  function isComposer(el) {
    if (!el || !el.matches) return false;
    try {
      if (el.closest && el.closest('rich-textarea')) return true;
      if (el.matches('div[contenteditable="true"][role="textbox"]')) return true;
      if (el.tagName === 'TEXTAREA') return true;
      return false;
    } catch (e) {
      return false;
    }
  }
  function shareActive() {
    try {
      return Date.now() < (window.__webminiShareActiveUntil || 0);
    } catch (e) {
      return false;
    }
  }
  function shouldSuppress(el) {
    try {
      return isExistingChat() && !shareActive() && isComposer(el);
    } catch (e) {
      return false;
    }
  }
  try {
    var origFocus = HTMLElement.prototype.focus;
    HTMLElement.prototype.focus = function () {
      try {
        if (shouldSuppress(this)) return;
      } catch (e) {}
      return origFocus.apply(this, arguments);
    };
  } catch (e) {}
  document.addEventListener(
    'focusin',
    function (e) {
      try {
        if (shareActive() || !isExistingChat()) return;
        var t = e.target;
        if (!isComposer(t)) return;
        if (e.isTrusted) return;
        try {
          t.blur();
        } catch (_) {}
      } catch (_) {}
    },
    true,
  );
  document.addEventListener('visibilitychange', function () {
    try {
      if (document.visibilityState === 'hidden') {
        if (shareActive() || !isExistingChat()) return;
        var ae = document.activeElement;
        if (ae && isComposer(ae)) {
          try {
            ae.blur();
          } catch (_) {}
        }
        return;
      }
      if (document.visibilityState !== 'visible') return;
      if (shareActive() || !isExistingChat()) return;
      var ae2 = document.activeElement;
      if (ae2 && isComposer(ae2)) {
        try {
          ae2.blur();
        } catch (_) {}
      }
    } catch (_) {}
  });
  try {
    var stripAutofocus = function () {
      try {
        var sels = [
          'rich-textarea [autofocus]',
          'div[contenteditable="true"][role="textbox"][autofocus]',
          'textarea[autofocus]',
        ];
        for (var i = 0; i < sels.length; i++) {
          var els = document.querySelectorAll(sels[i]);
          for (var j = 0; j < els.length; j++) {
            try {
              els[j].removeAttribute('autofocus');
            } catch (_) {}
          }
        }
      } catch (e) {}
    };
    setInterval(stripAutofocus, 500);
  } catch (e) {}
})();
