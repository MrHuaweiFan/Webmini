package com.webmini.app

import android.content.Context
import android.os.Bundle
import android.os.CancellationSignal
import android.os.Handler
import android.os.Looper
import android.os.ParcelFileDescriptor
import android.os.SystemClock
import android.print.PageRange
import android.print.PrintAttributes
import android.print.PrintDocumentAdapter
import android.print.PrintManager
import android.util.Log
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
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
 *
 * Gemini actually prints from a hidden iframe it creates, not from the main page, so the
 * script sends that frame's HTML here ([printHtml]) and it is printed from an off-screen
 * WebView with JavaScript off.
 */
internal class PagePrint(private val activity: MainActivity) {

    private var lastPrintAt = -DEDUP_WINDOW_MS
    private val mainHandler = Handler(Looper.getMainLooper())

    /** The off-screen WebView of the current [printHtml] job, kept alive until the job ends. */
    private var offscreen: WebView? = null

    /** Starts a print job for the page [webView] shows. Call it on the UI thread. */
    fun print(webView: WebView) {
        if (!acceptJob()) return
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

    /**
     * Prints a standalone HTML document (the clone of the frame the page tried to print).
     * [html] is the document as UTF-8 text; [source] is the WebView it came from, whose URL
     * becomes the base for relative links and whose title names the job. UI thread only.
     */
    fun printHtml(html: String, source: WebView) {
        if (!acceptJob()) return
        try {
            val jobName = FileNames.sanitize(
                source.title?.trim().orEmpty().ifEmpty { activity.getString(R.string.app_name) },
            )
            val base = source.url?.takeIf { it.startsWith("https://") } ?: "https://${SiteConfig.HOME_HOST}/"
            Log.i(TAG, "print html requested: $jobName (${html.length} chars)")
            activity.traceNative("print html ${html.length} chars") // TEMP-TRACE
            releaseOffscreen()
            val view = WebView(activity)
            offscreen = view
            // The page is a static clone: no scripts, no file access, no way out of it.
            view.settings.javaScriptEnabled = false
            view.settings.allowFileAccess = false
            view.settings.allowContentAccess = false
            var started = false
            val start = Runnable {
                if (started) return@Runnable
                started = true
                startJob(view, jobName)
            }
            view.webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(v: WebView, request: WebResourceRequest): Boolean = true

                override fun onPageFinished(v: WebView, url: String?) {
                    start.run()
                }
            }
            // If a stylesheet or image hangs, print what has loaded rather than nothing.
            mainHandler.postDelayed(start, OFFSCREEN_LOAD_TIMEOUT_MS)
            view.loadDataWithBaseURL(base, html, "text/html", "UTF-8", null)
        } catch (e: Exception) {
            Log.e(TAG, "print html failed", e)
            toast("Can't open the print dialog: ${e.message}")
            releaseOffscreen()
        }
    }

    private fun startJob(view: WebView, jobName: String) {
        try {
            if (offscreen !== view) return // replaced or released while loading
            val manager = activity.getSystemService(Context.PRINT_SERVICE) as? PrintManager
            if (manager == null) {
                toast("This device has no print service")
                releaseOffscreen()
                return
            }
            activity.traceNative("print job started") // TEMP-TRACE
            val delegate = view.createPrintDocumentAdapter(jobName)
            manager.print(jobName, object : PrintDocumentAdapter() {
                override fun onStart() = delegate.onStart()

                override fun onLayout(
                    oldAttributes: PrintAttributes?,
                    newAttributes: PrintAttributes?,
                    cancellationSignal: CancellationSignal?,
                    callback: LayoutResultCallback?,
                    extras: Bundle?,
                ) = delegate.onLayout(oldAttributes, newAttributes, cancellationSignal, callback, extras)

                override fun onWrite(
                    pages: Array<out PageRange>?,
                    destination: ParcelFileDescriptor?,
                    cancellationSignal: CancellationSignal?,
                    callback: WriteResultCallback?,
                ) = delegate.onWrite(pages, destination, cancellationSignal, callback)

                override fun onFinish() {
                    delegate.onFinish()
                    // The job is over (saved, or cancelled): the off-screen view can go.
                    if (offscreen === view) releaseOffscreen()
                }
            }, PrintAttributes.Builder().build())
        } catch (e: Exception) {
            Log.e(TAG, "print job failed", e)
            toast("Can't open the print dialog: ${e.message}")
            releaseOffscreen()
        }
    }

    /** Destroys the off-screen WebView on the next loop pass (never inside one of its callbacks). */
    private fun releaseOffscreen() {
        val view = offscreen ?: return
        offscreen = null
        mainHandler.post {
            try {
                view.destroy()
            } catch (t: Throwable) {
                Log.e(TAG, "off-screen print view destroy failed", t)
            }
        }
    }

    /** A page may call print() twice in a row; one dialog is enough. */
    private fun acceptJob(): Boolean {
        val now = SystemClock.elapsedRealtime()
        if (now - lastPrintAt < DEDUP_WINDOW_MS) return false
        lastPrintAt = now
        return true
    }

    private fun toast(message: String) {
        Toast.makeText(activity, message, Toast.LENGTH_LONG).show()
    }

    companion object {
        private const val TAG = SiteConfig.LOG_TAG
        private const val DEDUP_WINDOW_MS = 2_000L
        private const val OFFSCREEN_LOAD_TIMEOUT_MS = 12_000L

        /** Name under which the script sends a frame's HTML through the blob-chunk bridge call. */
        const val HTML_TRANSFER_NAME = "__webmini_print__.html"
    }
}
