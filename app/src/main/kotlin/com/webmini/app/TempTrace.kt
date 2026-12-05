package com.webmini.app

import org.json.JSONObject

/**
 * TEMP-TRACE: adds a native event (popup, download) to the page's "Download PDF" trace.
 * The trace itself lives in page_overrides.js and only records in the 10 s after a tap on
 * the item. Temporary: delete this file and the calls to it once the PDF path is known.
 * Call it on the UI thread. Pass no query strings: they can carry signed tokens.
 */
internal fun MainActivity.traceNative(text: String) {
    webViewOrNull?.evaluateJavascript(
        "window.__webminiTraceAdd&&window.__webminiTraceAdd(${JSONObject.quote("NATIVE $text")})",
        null,
    )
}
