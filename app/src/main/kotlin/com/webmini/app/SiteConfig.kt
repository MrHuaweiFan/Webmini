package com.webmini.app

import android.webkit.WebView
import org.json.JSONArray

/**
 * Everything that ties the app to one website: here, Google Gemini
 * (gemini.google.com). The generic shell (navigation policy, popups, downloads,
 * share pipeline, WebView manager) reads its site facts from this file, and the
 * injected scripts in assets/js keep their own copies of the few selectors and
 * hosts they need. See WEBSITE_SPECIFICS.md for the reasoning behind every value.
 */
object SiteConfig {

    /** The site's own host. Offline text, "sign-in finished" rule and the site host list build on it. */
    const val HOME_HOST = "gemini.google.com"

    /** Gemini's start page: a new chat. Also the Referer of native image and file requests. */
    const val HOME_URL = "https://$HOME_HOST/app"

    /** Tag of every log line the app writes. */
    const val LOG_TAG = "WebminiApp"

    /** Name prefix of images saved into Download. */
    const val IMAGE_FILE_PREFIX = "gemini_image_"

    /** GitHub repository whose releases the Settings update check reads. */
    const val RELEASES_REPO = "MrHuaweiFan/Webmini"
    const val UPDATER_USER_AGENT = "Webmini-Android-Updater/2.0"

    /**
     * Desktop-class Chrome token on a Pixel 8. The default WebView user agent
     * contains "wv", which makes Google treat the app as an embedded browser.
     */
    const val USER_AGENT =
        "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 " +
            "(KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"

    /**
     * Sent with every top-level load. An empty X-Requested-With stops the
     * WebView from announcing the app package to Google.
     */
    val EXTRA_HEADERS: Map<String, String> = mapOf("X-Requested-With" to "")

    /**
     * Third-party cookies on the main WebView. Gemini needs them: the page
     * embeds Google frames and media from other Google registrable domains
     * (googleusercontent.com, gstatic.com) that read the signed-in session.
     * The original Webmini had them on, so they stay on. (WebGPT turns them
     * off for chatgpt.com, where they would only serve embedded trackers.)
     */
    const val MAIN_THIRD_PARTY_COOKIES = true

    /**
     * Domains that load inside the app (each one plus all of its subdomains).
     * Everything else opens in the system browser.
     *
     * Gemini lives on google.com, so this is the original Webmini allowlist
     * unchanged. It covers sign-in (accounts.google.com), Gemini itself, the
     * contribution.usercontent.google.com download host, static assets and
     * generated media (gstatic.com, googleusercontent.com).
     */
    val ALLOWED_HOSTS: List<String> = listOf(
        "google.com",
        "gstatic.com",
        "googleusercontent.com",
    )

    /**
     * The site's own hosts (each with its subdomains). Only these may be granted
     * the camera and microphone: voice chat and photo capture run on
     * gemini.google.com. Embedded user-content frames (Canvas apps and other
     * generated pages) and Google's sign-in pages stay denied.
     */
    val SITE_HOSTS: List<String> = listOf(HOME_HOST)

    /** Pages that mark a popup, or a navigation context, as "signing in". */
    val SIGN_IN_CHAIN_HOSTS: List<String> = listOf("accounts.google.com")

    /**
     * Hosts that load in the app from anywhere in the main frame and in popups:
     * Gemini itself, the sign-in page it redirects to, and the two hosts its
     * downloads use. Every other page, including the rest of google.com (search,
     * Drive, Docs, Maps, redirect links), opens in the system browser. While a
     * sign-in page is showing, the rest of [ALLOWED_HOSTS] loads too, so the
     * sign-in chain can reach its own pages.
     *
     * contribution.usercontent.google.com is the export download popup.
     * lh3.googleusercontent.com is the image CDN that generated-image download
     * links point at; it stays so that a navigation to one still reaches the
     * download pipeline (not verified on a device).
     */
    val MAIN_FRAME_HOSTS: List<String> =
        SITE_HOSTS + SIGN_IN_CHAIN_HOSTS + listOf(
            "contribution.usercontent.google.com",
            "lh3.googleusercontent.com",
        )

    /**
     * Google's anti-abuse challenge: when Google distrusts the traffic it redirects
     * the page to https://www.google.com/sorry/index?continue=... (a CAPTCHA). It must
     * load in the app: the cookie that lifts the block is set in the WebView that solved
     * it, so solving it in the system browser sends the app straight back to the same
     * page. Only this path loads in the app; the rest of google.com still opens in the
     * browser.
     */
    val CHALLENGE_HOSTS: List<String> = listOf("www.google.com", "google.com")
    const val CHALLENGE_PATH_PREFIX: String = "/sorry/"

    /**
     * Extra https hosts that may load during sign-in although they are not in
     * [ALLOWED_HOSTS]. accounts.youtube.com is Google's session-sync hop, which
     * appears in the sign-in chain after 2-step verification.
     *
     * Kept apart from [ALLOWED_HOSTS] on purpose: the bridge gate, the camera and
     * microphone origin check and popup trust revocation must still treat these
     * hosts as foreign.
     */
    val LOGIN_HOP_HOSTS: List<String> = listOf("accounts.youtube.com")

    /**
     * Where the prompt box can be, first match wins. Used by every script the app
     * builds in Kotlin. The injected page scripts keep their own, stricter copies
     * (see WEBSITE_SPECIFICS.md, "The page contract").
     *
     * Gemini's prompt box is a Quill editor inside the `rich-textarea` element.
     */
    val COMPOSER_SELECTORS: List<String> = listOf(
        "rich-textarea .ql-editor[contenteditable=\"true\"]",
        "div[contenteditable=\"true\"][role=\"textbox\"]",
        "div[contenteditable=\"true\"]",
        "textarea[placeholder]",
    )

    /**
     * Elements whose visibility says the start page has rendered, besides the
     * composer. Empty for Gemini: a visible composer is the signal (the app
     * shell, composer and greeting render together, and the original Webmini
     * dismissed its loading screen even earlier, right after page finish).
     */
    val READY_MARKER_SELECTORS: List<String> = emptyList()

    /**
     * Text shared into the app starts from a fresh chat: the home page is loaded
     * first, then the text is on the clipboard for pasting. This is how the
     * original Webmini behaved, and it keeps a shared snippet out of whatever
     * chat was open.
     */
    const val SHARE_TEXT_STARTS_NEW_CHAT = true

    /**
     * A shared file is dropped into the composer automatically (WebGPT does this on
     * chatgpt.com, with no tap). Off for Gemini on purpose: WebGPT fills the page's
     * `<input type=file>`, and Gemini's page has none. Its file picker is created only
     * after "+" and then "Files" are tapped, so there is nothing to fill; only a drop
     * zone exists, and a synthetic drop on it is unproven. The shared file is cached
     * and handed to the file chooser that "+" then "Files" opens, so attaching takes
     * those two taps, as in the original Webmini. The toast says so.
     */
    const val SHARE_AUTO_ATTACH = false

    /**
     * Installs focus_guard.js, which stops the site from focusing the composer
     * (and raising the keyboard) by itself in an existing chat. A ChatGPT
     * quirk; Gemini does not need it and the original Webmini had no such hook.
     * The script and its hooks are kept, not deleted, so this shell stays the same
     * as WebGPT's and fixes can move between the two. Turn it on only if the
     * keyboard starts opening by itself when an existing Gemini chat loads, and
     * check the chat paths in focus_guard.js first (they are unverified).
     */
    const val FOCUS_GUARD_ENABLED = false

    /** A JavaScript expression that evaluates to the composer element, or null. */
    fun composerLookupJs(): String =
        COMPOSER_SELECTORS.joinToString(" || ", "(", ")") { "document.querySelector('$it')" }

    /** [READY_MARKER_SELECTORS] as a JavaScript array literal. */
    fun readyMarkersJs(): String = JSONArray(READY_MARKER_SELECTORS).toString()
}

/** Loads [url] with [SiteConfig.EXTRA_HEADERS]. */
internal fun WebView.loadSiteUrl(url: String) = loadUrl(url, SiteConfig.EXTRA_HEADERS)
