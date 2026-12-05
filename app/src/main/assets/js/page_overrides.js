(function () {
  function dbg(m) {
    try {
      var b = window.AndroidBridge;
      if (b && b.debugLog) b.debugLog(String(m));
    } catch (e) {}
  }
  /* 1. navigator.share -> system share sheet / clipboard */ try {
    if (!window._shareOverridden) {
      window._shareOverridden = true;
      navigator.share = function (data) {
        try {
          var b = window.AndroidBridge;
          var d = data || {};
          var files = d.files && d.files.length ? d.files : null;
          var bm = b
            ? (b.shareText ? 'S' : '') +
              (b.shareFile ? 'F' : '') +
              (b.copyToClipboard ? 'C' : '') +
              (b.debugLog ? 'D' : '')
            : 'none';
          dbg(
            'share called: files=' +
              (files ? files.length : 0) +
              ' text=' +
              (d.text ? 'yes' : 'no') +
              ' url=' +
              (d.url ? 'yes' : 'no') +
              ' bridge=' +
              bm,
          );
          if (!b) return Promise.reject(new Error('No share support'));
          if (files && files.length === 1 && b.shareFile) {
            dbg('dispatching shareFile');
            var f = files[0];
            var fr = new FileReader();
            fr.onloadend = function () {
              try {
                b.shareFile(
                  String(d.title || d.text || f.name || ''),
                  String(fr.result),
                  String(f.name || 'file'),
                  String(f.type || ''),
                );
              } catch (e) {}
            };
            fr.onerror = function () {
              try {
                dbg('share: file read failed');
              } catch (e) {}
              try {
                if (d.text) b.copyToClipboard(String(d.text));
              } catch (e) {}
            };
            fr.readAsDataURL(f);
            return Promise.resolve();
          }
          if (files && files.length > 1)
            return Promise.reject(new Error('Multiple files not supported'));
          if ((d.text || d.url) && b.shareText) {
            dbg('dispatching shareText');
            b.shareText(String(d.text || ''), String(d.url || ''));
            return Promise.resolve();
          }
          if (d.text && b.copyToClipboard) {
            b.copyToClipboard(String(d.text));
            return Promise.resolve();
          }
          return Promise.reject(new Error('Nothing to share'));
        } catch (e) {
          return Promise.reject(e);
        }
      };
      navigator.canShare = function (data) {
        try {
          var d = data || {};
          if (d.files && d.files.length) return d.files.length === 1;
          return !!(d.text || d.url || d.title);
        } catch (e) {
          return false;
        }
      };
      try {
        navigator.share.toString = function () {
          return 'function share() { [native code] }';
        };
      } catch (e) {}
      try {
        navigator.canShare.toString = function () {
          return 'function canShare() { [native code] }';
        };
      } catch (e) {}
    }
  } catch (e) {}
  /* 2. document.execCommand('copy') fallback */ try {
    if (!window._execOverridden) {
      window._execOverridden = true;
      var origExec = document.execCommand.bind(document);
      document.execCommand = function (cmd, showUI, value) {
        if (cmd === 'copy') {
          var sel = window.getSelection();
          if (sel && sel.toString()) {
            try {
              if (window.AndroidBridge) window.AndroidBridge.copyToClipboard(sel.toString());
            } catch (e) {}
            return true;
          }
        }
        return origExec(cmd, showUI, value);
      };
    }
  } catch (e) {}
  /* 3. blob lifetime keeper (capped: 16 blobs / 128MB) */ try {
    if (!window._blobKeep) {
      window._blobKeep = true;
      var origCreate = URL.createObjectURL;
      var origRevoke = URL.revokeObjectURL;
      var store = {};
      var order = [];
      var total = 0;
      function evict() {
        try {
          while (order.length > 16 || total > 134217728) {
            var u = order.shift();
            if (u === undefined) break;
            var blob = store[u];
            if (blob && blob.size) total -= blob.size;
            delete store[u];
            try {
              origRevoke.call(URL, u);
            } catch (e) {}
          }
        } catch (e) {}
      }
      URL.createObjectURL = function (blob) {
        var u = origCreate.call(URL, blob);
        try {
          store[u] = blob;
          order.push(u);
          if (blob && blob.size) total += blob.size;
          evict();
        } catch (e) {}
        webminiRelayUp(u, blob);
        webminiTrace('createObjectURL ' + (blob && blob.type) + ' ' + (blob && blob.size)); /* TEMP-TRACE */
        return u;
      };
      URL.revokeObjectURL = function (u) {
        setTimeout(function () {
          try {
            delete store[u];
            var i = order.indexOf(u);
            if (i >= 0) order.splice(i, 1);
            origRevoke.call(URL, u);
          } catch (e) {}
        }, 600000);
      };
      window.__webminiBlobs = store;
    }
  } catch (e) {}
  /* 4. blob download interception: prototype click + capture listener */ function webminiSendChunks(
    name,
    mime,
    b64,
  ) {
    try {
      var b = window.AndroidBridge;
      if (!b) return false;
      if (!b.onBlobChunk) {
        if (b.onBlobDownload) b.onBlobDownload(String(name), 'data:' + mime + ';base64,' + b64);
        return true;
      }
      var CH = 262144;
      var total = Math.ceil(b64.length / CH);
      if (total < 1) total = 1;
      for (var i = 0; i < total; i++) {
        b.onBlobChunk(
          String(name),
          String(mime),
          i,
          total,
          b64.substring(i * CH, Math.min((i + 1) * CH, b64.length)),
        );
      }
      return true;
    } catch (e) {
      return false;
    }
  }
  function webminiFindBlob(href) {
    try {
      var st = window.__webminiBlobs;
      if (st && st[href]) return st[href];
      var rl = window.__webminiRelay;
      if (rl && rl[href]) return rl[href];
      for (var i = 0; i < window.frames.length; i++) {
        try {
          var fs = window.frames[i].__webminiBlobs;
          if (fs && fs[href]) return fs[href];
        } catch (e) {}
      }
      try {
        var ps = window.parent.__webminiBlobs;
        if (ps && ps[href]) return ps[href];
      } catch (e) {}
      return null;
    } catch (e) {
      return null;
    }
  }
  function webminiSendDataUrl(name, dataUrl) {
    try {
      var b = window.AndroidBridge;
      if (!b) return false;
      var comma = dataUrl.indexOf(',');
      if (comma < 0) return false;
      var meta = dataUrl.substring(5, comma);
      var semi = meta.indexOf(';');
      var mime = semi > 0 ? meta.substring(0, semi) : 'application/octet-stream';
      return webminiSendChunks(name, mime, dataUrl.substring(comma + 1));
    } catch (e) {
      return false;
    }
  }
  /* 4a. Gemini: blobs made in sandboxed (null-origin) frames.
   * Gemini builds its exports and generated files inside sandboxed iframes, so
   * the blob URL is blob:null/<id> and only a frame with a null origin can
   * fetch it. Every frame therefore passes each new Blob object up to the top
   * frame (postMessage clones a Blob by reference, not by copying the bytes).
   * The top frame keeps the clones in window.__webminiRelay (capped like the
   * keeper store), so a download started from the top page, or from the native
   * download listener, can still read a blob it could never fetch. Without the
   * relay such a download ends in a failed fetch. */
  function webminiIsTop() {
    try {
      return window.top === window;
    } catch (e) {
      return false;
    }
  }
  function webminiRelayUp(u, blob) {
    try {
      if (webminiIsTop() || !blob || typeof blob.size !== 'number') return;
      window.parent.postMessage({ __webminiBlob: 1, url: String(u), blob: blob }, '*');
    } catch (e) {}
  }
  function webminiRelayPut(u, blob) {
    try {
      var rl = window.__webminiRelay;
      var ord = window.__webminiRelayOrder;
      if (!rl || !ord) return;
      if (rl[u]) return;
      rl[u] = blob;
      ord.push(u);
      window.__webminiRelayTotal = (window.__webminiRelayTotal || 0) + (blob.size || 0);
      while (ord.length > 16 || window.__webminiRelayTotal > 134217728) {
        var old = ord.shift();
        if (old === undefined) break;
        if (rl[old] && rl[old].size) window.__webminiRelayTotal -= rl[old].size;
        delete rl[old];
      }
    } catch (e) {}
  }
  /* Last resort for a blob nobody could read: fetch it from a sandboxed frame of our
   * own. All null origins may read each other's blob: URLs. cb gets a data URL or null.
   * A page whose policy blocks the frame's inline script never answers, so the wait is short. */
  function webminiSandboxFetch(url, cb, timeoutMs) {
    var finished = false;
    var frame = null;
    var timer = null;
    function done(v) {
      if (finished) return;
      finished = true;
      try {
        window.removeEventListener('message', onMsg);
      } catch (e) {}
      try {
        if (timer) clearTimeout(timer);
      } catch (e) {}
      try {
        if (frame && frame.parentNode) frame.parentNode.removeChild(frame);
      } catch (e) {}
      try {
        cb(v);
      } catch (e) {}
    }
    function onMsg(ev) {
      try {
        var d = ev.data;
        if (!d || d.__webminiSandboxRead !== 1 || !frame || ev.source !== frame.contentWindow) return;
        done(typeof d.dataUrl === 'string' && d.dataUrl.indexOf('data:') === 0 ? d.dataUrl : null);
      } catch (e) {
        done(null);
      }
    }
    try {
      window.addEventListener('message', onMsg);
      frame = document.createElement('iframe');
      frame.setAttribute('sandbox', 'allow-scripts');
      frame.style.display = 'none';
      var code =
        'function send(v){try{parent.postMessage({__webminiSandboxRead:1,dataUrl:v},"*");}catch(e){}}' +
        'try{fetch(' +
        JSON.stringify(String(url)) +
        ').then(function(r){return r.blob();}).then(function(b){' +
        'var fr=new FileReader();fr.onloadend=function(){send(String(fr.result||""));};' +
        'fr.onerror=function(){send("");};fr.readAsDataURL(b);}).catch(function(){send("");});}' +
        'catch(e){send("");}';
      frame.srcdoc = '<scr' + 'ipt>' + code.replace(/</g, '\\u003c') + '</scr' + 'ipt>';
      (document.body || document.documentElement).appendChild(frame);
      timer = setTimeout(function () {
        done(null);
      }, timeoutMs || 5000);
    } catch (e) {
      done(null);
    }
  }
  /* Reads a blob: URL into a data URL for the app: the keeper store and the relay
   * first, then a plain fetch, then the sandboxed frame. cb gets the data URL or null.
   * Used by the app's native download listener and the image menu. */
  function webminiReadBlob(url, cb) {
    var finished = false;
    function finish(v) {
      if (finished) return;
      finished = true;
      try {
        cb(v);
      } catch (e) {}
    }
    function read(b) {
      try {
        var fr = new FileReader();
        fr.onloadend = function () {
          finish(typeof fr.result === 'string' && fr.result ? fr.result : null);
        };
        fr.onerror = function () {
          finish(null);
        };
        fr.readAsDataURL(b);
      } catch (e) {
        finish(null);
      }
    }
    function viaSandbox() {
      webminiSandboxFetch(url, finish);
    }
    try {
      var kept = webminiFindBlob(url);
      if (kept) return read(kept);
      fetch(url)
        .then(function (r) {
          return r.blob();
        })
        .then(read)
        .catch(viaSandbox);
    } catch (e) {
      viaSandbox();
    }
  }
  try {
    if (!window.__webminiRelayInstalled) {
      window.__webminiRelayInstalled = true;
      window.__webminiReadBlob = webminiReadBlob;
      if (webminiIsTop()) {
        window.__webminiRelay = {};
        window.__webminiRelayOrder = [];
        window.__webminiRelayTotal = 0;
      }
      window.addEventListener('message', function (ev) {
        try {
          var d = ev && ev.data;
          if (!d || typeof d !== 'object') return;
          if (d.__webminiBlob === 1) {
            if (typeof d.url !== 'string' || d.url.indexOf('blob:') !== 0) return;
            if (!(d.blob instanceof Blob)) return;
            if (webminiIsTop()) webminiRelayPut(d.url, d.blob);
            else window.parent.postMessage(d, '*');
          } else if (d.__webminiDownload === 1) {
            /* A download from a frame without the bridge: the top frame sends it. */
            if (typeof d.name !== 'string' || !(d.blob instanceof Blob)) return;
            if (!webminiIsTop()) {
              window.parent.postMessage(d, '*');
              return;
            }
            var fr = new FileReader();
            fr.onloadend = function () {
              try {
                webminiSendDataUrl(d.name || 'download', String(fr.result));
              } catch (e) {}
            };
            fr.readAsDataURL(d.blob);
          } else if (d.__webminiPrint === 1) {
            /* window.print() from a frame without the bridge: the top frame asks the app. */
            if (!webminiIsTop()) {
              window.parent.postMessage(d, '*');
              return;
            }
            var pb = window.AndroidBridge;
            if (pb && pb.onPrintRequested) pb.onPrintRequested();
          } else if (d.__webminiTrace === 1) {
            /* TEMP-TRACE: an event from a frame; the top frame keeps the list. */
            if (webminiIsTop()) webminiTrace(d.text, d.kind);
          }
        } catch (e) {}
      });
    }
  } catch (e) {}
  function webminiFetchBlob(href, name, retry, retries) {
    try {
      dbg('blob download: ' + name);
      var blobObj = webminiFindBlob(href);
      if (!blobObj && href.indexOf('blob:null') === 0 && (retries || 0) < 4) {
        /* An opaque-origin blob from a sandboxed frame may still be on its way up. */
        setTimeout(function () {
          webminiFetchBlob(href, name, retry, (retries || 0) + 1);
        }, 250);
        return;
      }
      if (blobObj && !window.AndroidBridge && !webminiIsTop()) {
        dbg('blob download relayed to the top frame');
        try {
          window.parent.postMessage({ __webminiDownload: 1, name: String(name || 'download'), blob: blobObj }, '*');
          return;
        } catch (e) {}
      }
      if (blobObj) {
        dbg('blob from store: ' + (blobObj.size || '?') + ' bytes');
        var fr = new FileReader();
        fr.onloadend = function () {
          try {
            dbg('blob read ok');
            webminiSendDataUrl(name || 'download', String(fr.result));
          } catch (e) {}
        };
        fr.onerror = function () {
          dbg('blob read failed');
          if (retry) retry();
        };
        fr.readAsDataURL(blobObj);
        return;
      }
      dbg('blob store miss');
      try {
        var xhr = new XMLHttpRequest();
        xhr.open('GET', href, false);
        xhr.overrideMimeType('text/plain; charset=x-user-defined');
        xhr.send();
        var s = xhr.responseText || '';
        if ((xhr.status === 200 || xhr.status === 0) && s.length > 0) {
          var ct = xhr.getResponseHeader('Content-Type') || '';
          if (ct.indexOf(';') > 0) ct = ct.split(';')[0];
          if (!ct) ct = 'application/octet-stream';
          var parts = [];
          for (var i = 0; i < s.length; i += 0x2000) {
            var end = Math.min(i + 0x2000, s.length);
            var buf = new Array(end - i);
            for (var j = i; j < end; j++) buf[j - i] = s.charCodeAt(j) & 0xff;
            parts.push(String.fromCharCode.apply(null, buf));
          }
          var b64 = btoa(parts.join(''));
          dbg('blob sync ok: ' + s.length + ' bytes');
          webminiSendChunks(name || 'download', ct, b64);
          return;
        }
        dbg('blob sync status ' + xhr.status);
      } catch (e) {
        dbg('blob sync xhr failed');
      }
      fetch(href)
        .then(function (r) {
          return r.blob();
        })
        .then(function (b) {
          dbg('blob fetch ok: ' + b.size + ' bytes');
          var fr = new FileReader();
          fr.onloadend = function () {
            try {
              dbg('blob read ok');
              webminiSendDataUrl(name || 'download', String(fr.result));
            } catch (e) {}
          };
          fr.onerror = function () {
            dbg('blob read failed');
            if (retry) retry();
          };
          fr.readAsDataURL(b);
        })
        .catch(function (e) {
          dbg('blob fetch failed');
          webminiSandboxFetch(href, function (dataUrl) {
            if (dataUrl && webminiSendDataUrl(name || 'download', dataUrl)) {
              dbg('blob sandbox ok');
            } else if (retry) {
              retry();
            }
          });
        });
    } catch (e) {
      dbg('blob hook error');
      if (retry) retry();
    }
  }
  try {
    if (!window._dlHook) {
      window._dlHook = true;
      var origClick = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function () {
        try {
          var href = this.href || '';
          if (href.indexOf('blob:') === 0 && this.hasAttribute('download')) {
            var self = this,
              args = arguments;
            webminiFetchBlob(href, this.getAttribute('download') || 'download', function () {
              try {
                origClick.apply(self, args);
              } catch (e) {}
            });
            return;
          }
        } catch (e) {}
        return origClick.apply(this, arguments);
      };
      document.addEventListener(
        'click',
        function (ev) {
          try {
            var t = ev && ev.target && ev.target.closest ? ev.target.closest('a[download]') : null;
            if (t) {
              var href = t.href || '';
              if (href.indexOf('blob:') === 0) {
                var b3 = window.AndroidBridge;
                if (b3 && b3.onBlobChunk) {
                  try {
                    ev.preventDefault();
                    ev.stopPropagation();
                  } catch (e2) {}
                }
                webminiFetchBlob(href, t.getAttribute('download') || 'download', null);
              }
            }
          } catch (e) {}
        },
        true,
      );
    }
  } catch (e) {}
  /* TEMP-TRACE-BEGIN: records what the page does in the 10 s after "Download PDF" is tapped
   * and copies the list to the clipboard. Temporary: remove once the path is known. */
  var webminiTraceUntil = 0,
    webminiTraceStart = 0,
    webminiTraceLog = [],
    webminiTraceBudget = { fetch: 0, err: 0 };
  function webminiTrace(msg, kind) {
    try {
      if (!webminiIsTop()) {
        window.top.postMessage({ __webminiTrace: 1, text: 'F ' + String(msg), kind: kind || '' }, '*');
        return;
      }
      if (Date.now() > webminiTraceUntil) return;
      if (kind) {
        webminiTraceBudget[kind] = (webminiTraceBudget[kind] || 0) + 1;
        if (webminiTraceBudget[kind] > 6) return;
      }
      var tt = ((Date.now() - webminiTraceStart) / 1000).toFixed(1);
      webminiTraceLog.push('+' + tt + 's ' + String(msg).slice(0, 110));
    } catch (e) {}
  }
  window.__webminiTraceAdd = webminiTrace;
  function webminiUrlTag(u) {
    try {
      u = String(u);
      if (!/batchexecute|download|export|pdf|print|usercontent/i.test(u)) return '';
      var m = u.match(/rpcids=([^&]+)/);
      var p = u.replace(/^https?:\/\/[^\/]+/, '').split('?')[0];
      return p.slice(-45) + (m ? ' rpc=' + m[1] : '');
    } catch (e) {
      return '';
    }
  }
  try {
    if (!window.__webminiTraceInstalled) {
    window.__webminiTraceInstalled = true;
    document.addEventListener(
      'click',
      function (ev) {
        try {
          if (!webminiIsTop()) return;
          var path = ev.composedPath ? ev.composedPath() : [ev.target];
          var hit = null;
          for (var i = 0; i < path.length && !hit; i++) {
            var n = path[i];
            if (
              n &&
              n.getAttribute &&
              (n.getAttribute('data-test-id') === 'download-pdf-button' ||
                (n.tagName === 'GEM-MENU-ITEM' && n.getAttribute('value') === 'download-pdf'))
            ) {
              hit = n;
            }
          }
          if (!hit) return;
          webminiTraceStart = Date.now();
          webminiTraceUntil = webminiTraceStart + 10000;
          webminiTraceBudget = { fetch: 0, err: 0 };
          webminiTraceLog = [
            'tap seen on ' + hit.tagName.toLowerCase() + ' | bridge ' + (window.AndroidBridge ? 'yes' : 'NO') +
              ' | print ' + (window.__webminiPrintHooked ? 'hooked' : 'NOT hooked'),
          ];
          var tb = window.AndroidBridge;
          if (tb && tb.traceToast) tb.traceToast('tap seen, collecting for 10 s');
          setTimeout(function () {
            try {
              var rb = window.AndroidBridge;
              if (rb && rb.traceReport) rb.traceReport(webminiTraceLog.join('\n'));
            } catch (e) {}
          }, 10200);
        } catch (e) {}
      },
      true,
    );
    window.addEventListener('error', function (e) {
      webminiTrace('error: ' + (e && e.message), 'err');
    });
    window.addEventListener('unhandledrejection', function (e) {
      webminiTrace('rejection: ' + (e && e.reason && (e.reason.message || e.reason)), 'err');
    });
    }
  } catch (e) {}
  /* TEMP-TRACE-END */
  /* 4b. window.print(): the WebView ignores it. Gemini's "Download PDF" (conversation menu)
   * ends in window.print(), so it is routed to the app, which opens the system print
   * dialog ("Save as PDF"). A frame without the bridge asks the top frame by postMessage. */
  try {
    if (!window.__webminiPrintHooked) {
      window.__webminiPrintHooked = true;
      window.print = function () {
        var pb = window.AndroidBridge;
        webminiTrace('print() called, bridge ' + (pb ? 'yes' : 'no')); /* TEMP-TRACE */
        if (pb && pb.onPrintRequested) {
          try {
            pb.onPrintRequested();
            return;
          } catch (e) {}
        }
        try {
          window.parent.postMessage({ __webminiPrint: 1 }, '*');
        } catch (e) {}
      };
    }
  } catch (e) {}
  /* 4c. Gemini's "Download PDF" builds the document in an iframe that the page creates itself
   * (no src, appended right after the tap) and prints from that frame. The WebView ignores
   * print() and the frame never got this script (a script-made about:blank frame is not
   * matched by the document-start rule), so nothing happened. The top frame hooks the
   * iframe's contentWindow / contentDocument getters: the first time the page reaches into
   * a same-origin iframe, that frame's print() is replaced. The replacement sends the
   * frame's HTML to the app (chunked, like a download), which prints it from an off-screen
   * WebView. A frame that cannot be read falls back to printing the main page. */
  function webminiPrintFrame(w) {
    try {
      var doc = w.document;
      var root = doc && doc.documentElement;
      var html = root ? root.outerHTML : '';
      var css = '';
      try {
        var sheets = doc.adoptedStyleSheets || [];
        for (var i = 0; i < sheets.length; i++) {
          var rules = sheets[i].cssRules;
          for (var j = 0; j < rules.length; j++) css += rules[j].cssText + '\n';
        }
      } catch (e) {}
      if (css) {
        html = html.replace(/<\/head>/i, function () {
          return '<style>' + css + '</style></head>';
        });
      }
      var dt = '';
      try {
        if (doc.doctype) dt = new XMLSerializer().serializeToString(doc.doctype);
      } catch (e) {}
      webminiTrace('frame print() called, html ' + html.length + ' chars'); /* TEMP-TRACE */
      var pb = window.AndroidBridge;
      if (html.length < 50 || !pb) {
        if (pb && pb.onPrintRequested) pb.onPrintRequested();
        return;
      }
      var fr = new FileReader();
      fr.onloadend = function () {
        try {
          var ok = typeof fr.result === 'string' && webminiSendDataUrl('__webmini_print__.html', fr.result);
          webminiTrace('frame html sent: ' + ok); /* TEMP-TRACE */
          if (!ok && window.AndroidBridge && window.AndroidBridge.onPrintRequested) {
            window.AndroidBridge.onPrintRequested();
          }
        } catch (e) {}
      };
      fr.readAsDataURL(new Blob([dt + html], { type: 'text/html' }));
    } catch (e) {
      try {
        var b = window.AndroidBridge;
        if (b && b.onPrintRequested) b.onPrintRequested();
      } catch (e2) {}
    }
  }
  try {
    if (window.top === window && !window.__webminiFramePrintHooked && window.HTMLIFrameElement) {
      window.__webminiFramePrintHooked = true;
      var webminiHookFrame = function (w) {
        try {
          if (!w || w === window || w.__webminiFramePrintHooked) return;
          w.__webminiFramePrintHooked = true;
          w.print = function () {
            webminiPrintFrame(w);
          };
          webminiTrace('frame print hooked'); /* TEMP-TRACE */
        } catch (e) {
          /* a cross-origin frame cannot be touched */
        }
      };
      ['contentWindow', 'contentDocument'].forEach(function (prop) {
        var d = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, prop);
        if (!d || !d.get) return;
        Object.defineProperty(HTMLIFrameElement.prototype, prop, {
          configurable: true,
          enumerable: d.enumerable,
          get: function () {
            var v = d.get.call(this);
            try {
              webminiHookFrame(prop === 'contentWindow' ? v : v && v.defaultView);
            } catch (e) {}
            return v;
          },
        });
      });
    }
  } catch (e) {}
  /* 5. window.open — NO HOOK. An earlier debug-only hook here     * (dbg('window.open: '+url) before origOpen.apply) broke the     * user-gesture context that WebView needs for onCreateWindow     * to fire. The toast appeared but the popup was never     * created, so external links (X, Reddit, LinkedIn) never     * reached the user's default browser. Routing now happens     * entirely in the popup's shouldOverrideUrlLoading via     * openUrlInBrowser — same as the official release. */ /* 6. beacon: proves the script is running (main frame, once per load) */ try {
    if (window.top === window && !window.__webminiBeacon) {
      window.__webminiBeacon = true;
      dbg('overrides active (main frame)');
    }
  } catch (e) {}
  try {
    if (!window.__webminiLoad) {
      var L = { lastMut: Date.now(), lastStart: Date.now(), n: 0 };
      window.__webminiLoad = L;
      var origFetch = window.fetch;
      if (origFetch) {
        window.fetch = function () {
          L.lastStart = Date.now();
          try {
            var a0 = arguments[0];
            var ft = webminiUrlTag(a0 && a0.url ? a0.url : a0); /* TEMP-TRACE */
            if (ft) webminiTrace('fetch ' + ft, 'fetch');
          } catch (e) {}
          return origFetch.apply(window, arguments);
        };
      }
      var origOpen = XMLHttpRequest.prototype.open;
      XMLHttpRequest.prototype.open = function () {
        L.lastStart = Date.now();
        try {
          var xt = webminiUrlTag(arguments[1]); /* TEMP-TRACE */
          if (xt) webminiTrace('xhr ' + xt, 'fetch');
        } catch (e) {}
        return origOpen.apply(this, arguments);
      };
      var mo = new MutationObserver(function (muts) {
        L.n += muts.length;
        L.lastMut = Date.now();
        try {
          /* TEMP-TRACE: an iframe added right after the tap may be where the PDF is laid out. */
          if (webminiIsTop() && Date.now() < webminiTraceUntil) {
            for (var mi = 0; mi < muts.length; mi++) {
              var added = muts[mi].addedNodes;
              for (var aj = 0; aj < added.length; aj++) {
                var an = added[aj];
                if (an.nodeName === 'IFRAME') {
                  webminiTrace(
                    'iframe added src=[' + String(an.getAttribute('src') || '').slice(0, 40) + ']' +
                      (an.hasAttribute('srcdoc') ? ' srcdoc' : '') + (an.hasAttribute('sandbox') ? ' sandbox' : ''),
                  );
                } else if (an.querySelectorAll && an.querySelectorAll('iframe').length) {
                  webminiTrace('iframe inside an added node');
                }
              }
            }
          }
        } catch (e) {}
      });
      mo.observe(document, {
        childList: true,
        subtree: true,
        attributes: true,
        characterData: true,
      });
    }
  } catch (e) {}
})();
