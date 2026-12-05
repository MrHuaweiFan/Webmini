package com.webmini.app

import android.content.Context
import android.os.SystemClock
import android.print.PrintAttributes
import android.print.PrintManager
import android.util.Log
import android.webkit.WebView
import android.widget.Toast

/**
 * Opens Android's print dialog for the page of a WebView.
 *
 * The WebView ignores `window.print()`: Android's documentation says a page cannot
 * trigger printing from JavaScript. Gemini's "Download PDF" (the conversation menu)
 * lays the conversation out as a document and then calls `window.print()`, so without
 * this the button does nothing. `page_overrides.js` replaces `window.print()` with a
 * call to [WebAppBridge.onPrintRequested], which ends here. The print dialog offers
 * "Save as PDF" as a destination, the same flow Chrome shows.
 */
internal class PagePrint(private val activity: MainActivity) {

    private var lastPrintAt = -DEDUP_WINDOW_MS

    /** Starts a print job for the page [webView] shows. Call it on the UI thread. */
    fun print(webView: WebView) {
        // A page may call print() twice in a row; one dialog is enough.
        val now = SystemClock.elapsedRealtime()
        if (now - lastPrintAt < DEDUP_WINDOW_MS) return
        lastPrintAt = now
        try {
            val manager = activity.getSystemService(Context.PRINT_SERVICE) as? PrintManager
            if (manager == null) {
                toast("This device has no print service")
                return
            }
            val jobName = FileNames.sanitize(
                webView.title?.trim().orEmpty().ifEmpty { activity.getString(R.string.app_name) },
            )
            Log.i(TAG, "print requested: $jobName")
            manager.print(jobName, webView.createPrintDocumentAdapter(jobName), PrintAttributes.Builder().build())
        } catch (e: Exception) {
            Log.e(TAG, "print failed", e)
            toast("Can't open the print dialog: ${e.message}")
        }
    }

    private fun toast(message: String) {
        Toast.makeText(activity, message, Toast.LENGTH_LONG).show()
    }

    private companion object {
        const val TAG = SiteConfig.LOG_TAG
        const val DEDUP_WINDOW_MS = 2_000L
    }
}
