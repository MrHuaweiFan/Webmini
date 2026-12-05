# WEBSITE_SPECIFICS.md

Everything in Webmini that exists because of `gemini.google.com`, or because of how Webmini looks.
Two questions are answered here: what Gemini needs that a plain WebView does not, and how the
Webmini 2.0 code is arranged around it. Generic WebView code is documented by its comments and is
not repeated. Where this file and the code disagree, the code is right.

Webmini 2.0 is the Gemini port of the WebGPT 6.30 framework (all Kotlin, one site layer). It
replaces the Java code that Webmini 1.x inherited from WebGPT 6.23. Items marked **unverified** were
ported from the old Webmini or from WebGPT's ChatGPT behavior and have not yet been confirmed on a
device against the live Gemini page.

The app has three layers. The **shell** is the generic WebView app: `MainActivity`, the popup,
download, share and bridge classes and the `webview/` package (the WebView switcher, see
`WEBVIEW_SWITCHER.md`). The **site layer** is `SiteConfig.kt` and the three scripts in
`app/src/main/assets/js/`. The **brand layer** is the Android resources and the manifest.

## Where the Gemini-specific code lives

| If this changes on gemini.google.com or in the brand | Edit |
|---|---|
| URL, user agent, headers, host lists, sign-in hosts, camera and microphone hosts, update repository, behavior flags | `SiteConfig.kt` |
| The sign-in finished rule and the host decisions that use the lists | `NavigationPolicy.kt` |
| The composer element | `SiteConfig.COMPOSER_SELECTORS` (fills the probe and drop scripts built in `ShareHandler.kt`); `composer()` inside `page_ready_watcher.js`; `isComposer()` inside `focus_guard.js` |
| Page-ready markers | `page_ready_watcher.js` (composer visible) and `COMPOSER_READY_JS` in `ShareHandler.kt` |
| Share, copy and blob behavior inside the site's iframes | `page_overrides.js`: generic mechanics, but shaped by what Gemini does |
| Colors, texts, logos, labels, status and navigation bar colors | the resources listed in Webmini presentation |

Only `SiteConfig.kt` and the scripts in `assets/js/` name the site's hosts and selectors. The names
`Webmini` and `gemini` also appear in resources, in the page-global names `__webmini*` (the contract
between the app and its scripts) and in the preference file name.

## Site constants

| Constant | Value | Why |
|---|---|---|
| `HOME_HOST` / `HOME_URL` | `gemini.google.com` / `https://gemini.google.com/app` | First load, offline retry, the reload after a sign-in popup, and the start of a shared text. `/app` is the start of a new chat. |
| `USER_AGENT` | Chrome 131 on a Pixel 8 (`Mozilla/5.0 (Linux; Android 14; Pixel 8) ... Chrome/131.0.0.0 Mobile Safari/537.36`) | The default WebView string contains `wv`, which Google treats as an embedded browser. Popups copy the main WebView's user agent. |
| `EXTRA_HEADERS` | `X-Requested-With` with an empty value, on every main-frame load (`loadSiteUrl`) | Suppresses the default header, which carries the app's package name. |
| `MAIN_THIRD_PARTY_COOKIES` | `true` | Gemini embeds frames and media from other Google registrable domains (`googleusercontent.com`, `gstatic.com`) that read the signed-in session. The original Webmini had them on. WebGPT turns them off for chatgpt.com, which is why the flag exists. |
| Referer | `HOME_URL` | Sent by the native fetches that carry the WebView's cookies: image share, image download, file download. |
| `IMAGE_FILE_PREFIX` | `gemini_image_` | Name prefix of images saved into Download. |
| `RELEASES_REPO` | `MrHuaweiFan/Webmini` | The Settings update check reads its releases. |
| `LOG_TAG` | `WebminiApp` | Every log line of the app. |
| JavaScript names | `__webminiPrintHooked`, `__webminiFramePrintHooked`, `__webminiPrint`, `__webminiBlobs`, `__webminiRelay`, `__webminiReadBlob`, `__webminiBlob`, `__webminiDownload`, `__webminiSandboxRead`, `_webminiReadyWatch`; bridge object `AndroidBridge` | The contract between the app and its scripts. |

## Navigation and host policy

| List | Value | Used for |
|---|---|---|
| `ALLOWED_HOSTS` | `google.com`, `gstatic.com`, `googleusercontent.com` | Every domain that may load inside the app, with its subdomains. Iframes, the bridge gate and popup trust use this full list. It is the original Webmini allowlist. The main frame and popups use the narrower `MAIN_FRAME_HOSTS`. |
| `MAIN_FRAME_HOSTS` | `gemini.google.com`, `accounts.google.com`, `contribution.usercontent.google.com`, `lh3.googleusercontent.com` | Hosts that load in the main frame and in popups from anywhere: Gemini, its sign-in page, the export download popup and the image CDN. Every other page opens in the system browser. While a sign-in page is showing, the rest of `ALLOWED_HOSTS` loads too. Webmini 1.x loaded every google.com page in the app; 2.0 follows WebGPT and keeps this list short. |
| `SIGN_IN_CHAIN_HOSTS` | `accounts.google.com` | Marks a popup or a navigation context as signing in. |
| `LOGIN_HOP_HOSTS` | `accounts.youtube.com` | Google's session-sync hop after 2-step verification. Allowed while signing in, but still foreign to the bridge gate, the camera and microphone check and popup trust revocation. |
| `SITE_HOSTS` | `gemini.google.com` | The only origins that may be granted the camera and microphone. |
| Country hop | `accounts.google.<suffix>` | After the sync hop Google sets the session cookie on the country domain. The suffix is checked against Google's own domain list (`NavigationPolicy.GOOGLE_COUNTRY_SUFFIXES`), as an exact match, never a pattern. |

Policy by case (`NavigationPolicy`):

| Case | Decision |
|---|---|
| `http`/`https` URL, host in `MAIN_FRAME_HOSTS` or a login hop | load in the app |
| `https` URL on `www.google.com` or `google.com` under `/sorry/` (the anti-abuse challenge) | load in the app, from any page |
| `http`/`https` URL, host in `ALLOWED_HOSTS`, while the page showing is a sign-in page | load in the app |
| `http`/`https` URL, any other host (main frame or popup), including other google.com pages | system browser |
| Iframe, host in `ALLOWED_HOSTS` or a login hop | load |
| Iframe URL without a host (`blob:`, `data:`) | load. Gemini's sandboxed export and code-execution frames are such frames. |
| `mailto:`, `tel:`, `sms:`, `geo:`, `intent:`, `market:` | handed to the matching app |
| `file:`, `content:` | blocked, which keeps local files out of reach of the page |
| `blob:`, `data:`, `about:`, `javascript:` in the main frame | load in place |

**Sign-in finished** (`isLoginFinishedUrl`): a popup page on `gemini.google.com` whose URL has no
`/auth/`. The popup closes and the main WebView reloads `HOME_URL`.

**The bridge gate** (`WebAppBridge.hostAllowed`): `AndroidBridge` is exposed to all frames, but
every call checks the host of the top-level page against `NavigationPolicy.isAllowedHost`. A Google
sign-in page that is not in the allowlist, or a login hop host, cannot call it.

**Narrow main-frame list.** Webmini 1.x loaded every google.com page inside the app, so a link
in a chat to Search, Drive, Docs, Maps or a redirect link opened in the WebView and led on to any
website. The owner asked for the WebGPT behavior (2026-12-04), so only the four hosts above load
in place. If a Gemini feature now opens in the browser by mistake, add the host it uses to
`MAIN_FRAME_HOSTS`; do not widen it back to `google.com`. `lh3.googleusercontent.com` is there
for generated-image download links and has not been verified on a device.

**Google's anti-abuse challenge (`CHALLENGE_HOSTS`, `CHALLENGE_PATH_PREFIX`).** When Google
distrusts the traffic it redirects the page, from a server redirect, to
`https://www.google.com/sorry/index?continue=<page>` (a CAPTCHA). The first version of the narrow
list sent that page to the system browser: the owner solved it there, was sent on to Gemini in the
browser, and the app never received the cookie that lifts the block, so the next launch hit the
same page again (reported 2026-12-05 on a phone and a tablet). Only `https` URLs on `www.google.com`
or `google.com` whose path starts with `/sorry/` load in the app now, from any page, because the
redirect starts on a Gemini page, not on a sign-in page. The CAPTCHA's own frames and the
`CaptchaRedirect` form are covered by the iframe allowlist and the same path. The page the CAPTCHA
returns to (`gemini.google.com/app?google_abuse=...`) is a normal Gemini URL. Whether Google keeps
showing the challenge to the app afterwards is not known; if it does, look at the user agent and
the request headers (`SiteConfig`), not at the host list.

## The page contract

What the app expects from the Gemini page. When the page changes, these are what break first.

| Element | Selector or rule | Used by |
|---|---|---|
| Composer | `rich-textarea .ql-editor[contenteditable="true"]`, then `div[contenteditable="true"][role="textbox"]`, `div[contenteditable="true"]`, `textarea[placeholder]` | `SiteConfig.COMPOSER_SELECTORS`; share probe and drop scripts |
| Page ready | the composer is visible (non-zero size) for 300 ms; the watcher gives up and fires after 8 s | `page_ready_watcher.js` calls `AndroidBridge.pageReady()` |
| Page-ready markers besides the composer | none (`READY_MARKER_SELECTORS` is empty) | `COMPOSER_READY_JS`: with no markers the composer itself must be visible |
| Chat paths | `/app/<id>` and `/gem/<id>/<id>` are open chats; `/app` is a new chat. Only `focus_guard.js` uses this, and the guard is off. The paths are unverified. | `focus_guard.js` (`isExistingChat`) |
| File input | the page's own hidden `input[type=file]`, opened by the "+" menu, then "Upload files" | `FileChooser.kt` answers the chooser with the cached shared file |
| Sandboxed frames | `blob:null/...` iframes (see Downloads) | `page_overrides.js` |

Selector rules: the order is most specific first. Nothing relies on a class name that looks
generated. The Quill classes (`ql-editor`) and the `rich-textarea` element name are stable
Gemini markup and have not changed since the first Webmini.

**When a marker breaks.** If Gemini changes its composer markup, the loading screen waits for the
8 s cap instead of fading out early, and a text share loses its focus step. Nothing else breaks.
Fix `composer()` in `page_ready_watcher.js` and `SiteConfig.COMPOSER_SELECTORS`.

## Injected scripts

Scripts are registered by `PageScripts.kt` with `WebViewCompat.addDocumentStartJavaScript`, origin
rule `*`, so they run in every frame at document creation, including sandboxed `blob:null`
frames. `addJavascriptInterface` exposes `AndroidBridge` to all frames as well.

| Script | Where it runs | What it does |
|---|---|---|
| `page_overrides.js` | every frame | Parts 1 to 6, below |
| `page_ready_watcher.js` | the top frame on `gemini.google.com` only | Fires `pageReady` once the composer is visible, so the loading screen fades out on a painted page |
| `focus_guard.js` | the top frame | Keeps the site from focusing the composer by itself. **Not installed**: `SiteConfig.FOCUS_GUARD_ENABLED` is `false`. Gemini did not need it and the original Webmini had no such hook. The script is kept, not deleted, adapted to Gemini (`rich-textarea`), so this shell stays the same as WebGPT's (fixes move between the two) and the flag can be turned on. Turn it on only if the keyboard opens by itself when an existing Gemini chat loads, and verify the chat paths first. |

`page_overrides.js`:

1. **`navigator.share` and `canShare`.** Routes the site's own Share button to the app's share
   sheet. Files are read with `FileReader` and handed to the bridge as data URLs. The replacements
   report `[native code]` from `toString`.
2. **`document.execCommand('copy')`.** Mirrors copied text to the Android clipboard through the
   bridge, because the WebView does not always allow clipboard writes from a page script.
3. **Blob keeper.** Wraps `URL.createObjectURL` and `revokeObjectURL`. Every blob the page creates
   is kept in `window.__webminiBlobs` (at most 16 blobs or 128 MB) and its revoke is delayed 600 s,
   so a download that starts late still finds its data. This is the part ported from WebGPT.
4. **Download interception.** A capture-phase click listener and `HTMLAnchorElement.prototype.click`
   catch `<a download>` and `blob:` links and send them through the bridge in chunks
   (`webminiSendChunks`), or as one data URL for small files.
5. **Blob relay across frames (new in 2.0).** See Flows, Downloads.
6. **Sandbox fetch fallback (new in 2.0).** See Flows, Downloads.

## Flows adapted to Gemini

### Sign-in and popups

Gemini signs in through Google. Google often refuses sign-in inside an Android WebView ("This
browser or app may not be secure"). Email and password sign-in works. The user agent and the empty
`X-Requested-With` are what keep most accounts working, and switching the WebView (Settings) helps
in the rest.

Popups open in a `PopupManager` dialog WebView that shares the main cookie jar and copies the
main user agent. A popup is trusted while it is on the sign-in chain. When it lands on
`gemini.google.com` outside `/auth/` the popup closes and the main WebView reloads `HOME_URL`.
Popups also get a `DownloadListener` (new in 2.0, see Downloads).

### Sharing into the app

Share targets (`ShareRelayActivity`): "Send to Webmini" (`ACTION_SEND`) and "Ask Webmini"
(`ACTION_PROCESS_TEXT`), unchanged from Webmini 1.x.

| Shared item | What happens | Flag |
|---|---|---|
| Text | The text is put on the clipboard and a fresh chat (`HOME_URL`) loads. The user pastes. | `SHARE_TEXT_STARTS_NEW_CHAT = true`. This keeps shared text out of whatever chat was open. WebGPT instead waits for the composer in the current chat. |
| File or image | The file is cached and a toast says "Tap + then Files to attach: name". The next file chooser the page opens (after **+** then **Files**) is answered with the cached file. | `SHARE_AUTO_ATTACH = false`. WebGPT drops the file into the composer with no tap because chatgpt.com keeps an `<input type=file>` in the page that the app can fill. Gemini has none: the saved page has no file input at all, its picker is created only after **+** then **Files**, and only a drop zone (`.xap-uploader-dropzone`) exists. A synthetic drop on it is unproven and, if the page ignored it, the file would be lost, so the manual two-tap flow is the supported one (confirmed on a device 2026-12-05). |

### Downloads and exports

Gemini exports (Docs, Sheets, code files) and generated files come in two shapes.

- **Direct URL.** A link on `contribution.usercontent.google.com/download`, usually opened as a
  popup. The popup now has a `DownloadListener` that hands the request to the download pipeline
  and then closes the popup (`Downloads.attachTo(popup) { remove(popup) }`). Without it the empty
  popup stayed open.
- **`blob:` URL from a sandboxed frame.** The export runs in an iframe with a null origin
  (`blob:null/...`). The top frame cannot fetch that URL, and the WebView's `DownloadListener`
  only receives the URL string. This is what the old Webmini solved with `__blobRefs`, base64
  at creation time and a postMessage relay.

Webmini 2.0 keeps the idea on top of WebGPT 6.30's keeper and bridge, but passes **Blob objects**
instead of base64 text. `postMessage` structured-clones a `Blob` by reference, so the bytes are not
copied or encoded until they are needed.

1. A frame that creates a blob keeps it (part 3) and posts `{__webminiBlob, url, blob}` to its
   parent. Each parent forwards it up (`webminiRelayUp`). The top frame stores the clone in
   `window.__webminiRelay`, with the same caps as the keeper (16 blobs, 128 MB).
2. `webminiFindBlob` looks in the local keeper, then in `__webminiRelay`, then in child and
   parent frames.
3. When a download starts for a `blob:null` URL the page waits briefly and retries, because the
   frame's blob may arrive a moment after the click. A frame that has no bridge posts a
   `{__webminiDownload, name, blob}` message upward so a frame that has one sends it.
4. `window.__webminiReadBlob(url, cb)` is the one entry point for native code. `Downloads.kt`
   (`blobFetchScript`) and the long-press image menu (`ImageActions.kt`, `blobShareScript`) call
   it when it exists and fall back to a plain `fetch` otherwise.
5. If `fetch` fails, the page injects a hidden sandboxed iframe (`srcdoc`) that reads the URL
   inside the sandbox and posts a data URL back (`webminiSandboxFetch`). It times out after 5 s,
   so a page whose CSP blocks the inline script cannot hold a download for long.

`Downloads.downloadBlobUrl` takes `announceStart` and `onFinished`. `onFinished` runs on the
result, on a failure and on the timeout, which is what lets a download popup close itself.

**Unverified:** whether Gemini's WebView exposes `AndroidBridge` inside sandboxed frames. The code
handles both cases (relay to the top frame, or send directly). The sandbox fallback may be blocked
by the page's CSP, in which case the relay path is the one that works.

**"Download PDF" prints from a hidden iframe.** The item sits in the conversation menu
(`gem-menu-item value="download-pdf"`, `data-test-id="download-pdf-button"`, next to "Export to
Docs"). It is not a download and no blob is involved. Right after the tap Gemini creates an iframe
with no `src` (so `about:blank`), lays the conversation out in it and calls `print()` on that frame.
The WebView ignores `print()` (Android's documentation: a page cannot trigger printing from
JavaScript), which is why the button did nothing. Two earlier ideas were wrong: an AI-written
sketch that treated it as a blob link, and replacing `window.print()` of the main page (Gemini
never calls it). A device trace found the iframe; the saved HTML holds no scripts, so the frame
call is inferred from the trace and confirmed by the fix working.

How it works (verified on a device 2026-12-05):

- `page_overrides.js` section 4c runs in the top frame. It wraps the getters
  `HTMLIFrameElement.prototype.contentWindow` and `.contentDocument`; the first time the page
  reaches into a same-origin iframe, that frame's `print()` is replaced. A script-made
  `about:blank` frame is not matched by the document-start rule, so it never ran our script.
  Cross-origin frames throw and are left alone.
- The replacement serializes the frame (doctype, `outerHTML`, adopted stylesheets as one
  `<style>`) and sends it through the chunked `onBlobChunk` call under the file name
  `__webmini_print__.html` (`PagePrint.HTML_TRANSFER_NAME`). `WebAppBridge.onBlobChunk` does not
  save that name as a download: it decodes it and calls `PagePrint.printHtml`.
- `PagePrint.printHtml` loads the HTML into an off-screen WebView (JavaScript off, no file access,
  base URL = the chat page) and starts a system print job from it. The job name is the chat title.
  The off-screen view is destroyed when the job ends. The user picks "Save as PDF" in Android's
  print screen; it does not save into Download by itself. Writing the PDF straight into Download
  needs a helper class in the `android.print` package, which was not worth the risk.
- `window.print()` of the main page (section 4b) still opens the print dialog for the main page
  through `PagePrint.print`, for any other page that calls it. Gemini does not use it.
- Fallbacks: a frame that cannot be read, or an empty one, prints the main page instead.
  Large conversations travel in 256 KB chunks like exports, under the same size cap.

### Loading, keyboard and viewport

The loading screen shows the Webmini logo and fades out on `pageReady`. The page-progress bar is
off by default and can be turned on in Settings. `onConfigurationChanged` re-applies colors when
the device rotates or switches theme, because the manifest `configChanges` stops the activity from
being recreated (see Presentation). No Gemini-specific viewport or keyboard workaround is needed.

### Camera and microphone

Voice (Gemini Live) and photo capture run on `gemini.google.com`. `WebPermissions` grants the
camera and microphone only to `SITE_HOSTS`, and only after the Android permission is granted, when
the site asks. Embedded user-content frames (Canvas apps, generated pages) and Google's sign-in
pages are denied. Webmini 1.x granted any origin that was on the allowlist; this is stricter.

## What failed, and why the code is as it is

### Behaviors of the site that shaped the code

| Behavior | Consequence in the code |
|---|---|
| Export and code-execution content runs in sandboxed frames with a null origin | Blob keeper, blob relay, sandbox fetch (page_overrides.js); iframes without a host always load |
| The export download is a popup to `contribution.usercontent.google.com/download` | The popup has its own `DownloadListener` and closes itself |
| Google treats the default WebView user agent as an embedded browser | `USER_AGENT` and the empty `X-Requested-With` |
| Sign-in uses `accounts.google.com`, then `accounts.youtube.com`, then `accounts.google.<country>` | `SIGN_IN_CHAIN_HOSTS`, `LOGIN_HOP_HOSTS`, the country suffix list |
| Gemini embeds media and frames from other Google domains that need the session | Third-party cookies stay on |
| The composer is a Quill editor inside `rich-textarea` | `COMPOSER_SELECTORS`, `composer()` in the watcher |

### Do not simplify

- Do not turn the blob relay back into base64 at creation time. It was the main cost of the old
  Webmini on large exports. The Blob clone is by reference.
- Do not remove the 5 s timeout of the sandbox fetch.
- Do not drop the `DownloadListener` from popups. The export popup would stay open.
- Do not let the bridge gate use the frame's own URL. A sandboxed frame has none that matches.
- Do not move a login hop host into `ALLOWED_HOSTS`. It would be trusted by the bridge, the
  camera and microphone check and popup revocation.

### Experiments that failed

- Reading the sandboxed blob with `fetch` from the top frame. A `blob:null` URL is not readable
  from another origin.
- Relaying large exports as base64 text through `postMessage`. Slow and memory-heavy on a phone.

## Webmini presentation

| What | Value |
|---|---|
| Name | Webmini |
| Package | `com.webmini.app` (unchanged, so updates install over 1.x) |
| Version | 2.0 (`versionCode` 26) |
| Icon | the Gemini zodiac glyph with a yellow, red, blue and green gradient on white. The glyph is a public-domain astrology symbol, not the Gemini sparkle. |
| Notice | independent, unofficial client; not affiliated with Google. It does not use the Gemini trademark or sparkle logo. |

### Status and navigation bar colors

The bars follow the device and the orientation. All of it hangs on one color token,
`status_bar_bg`, which `MainActivity` reads for the window, the WebView background, the loading
screen and both system bars.

| Device | Light theme | Dark theme | Resource folder |
|---|---|---|---|
| Phone, portrait or landscape | `#FAF9F9` | `#000000` | `values`, `values-night` |
| Tablet (smallest width 600 dp or more), portrait | `#FAF9F9` | `#000000` | `values`, `values-night` |
| Tablet, landscape | `#FAF9F9` | `#0F0F0F` | `values-sw600dp-land-night` |

The light color was `#FCFCFC` in the first 2.0 build and became `#FAF9F9` on 2026-12-04 at the
owner's request. It applies to the phone and to the tablet in both orientations, because the light
theme has one value for all of them. The window background, the WebView background and the splash
screen use the same color, so no seam shows between the bars and the page.

The manifest `configChanges` lists orientation, screen size, smallest screen size and UI mode, so
the activity is not recreated on rotation. `MainActivity.onConfigurationChanged` re-reads the token
and re-applies the system bar colors, the loading overlay and the WebView background.

### Loading screen and progress bar

The overlay uses `status_bar_bg` and the Webmini logo (`logo_black.png` and `logo_white.png`, picked
by theme). The optional progress bar uses `loading_progress_indicator` (`#2F628C`) and
`loading_progress_track` (`#CEE5FF`) in light mode, with dark values in `values-night`.

### Texts

Names and welcome text are in `strings.xml`. The welcome dialog tells new users about the hidden
Settings (Android Settings, Apps, Webmini, gear icon) and the long-press image menu.

## Known limits and privacy

- Google may block sign-in in an Android WebView. Email sign-in works; another WebView may help.
- Voice input can refuse to start in some WebViews even with permission. Thorium WebView is the
  known workaround.
- The Gemini selectors and the sandboxed-frame download path are **unverified** on the live page
  in 2.0.
- Backup is off (`allowBackup=false`), as in WebGPT. The permissions for location, Wi-Fi and network state changes,
  vibrate and wake lock were dropped because nothing used them.
- Desktop mode (the 1.x Settings toggle) was removed, as WebGPT did in 6.25.
- The app sends no analytics. The only app-initiated request outside the site is the optional
  update check against the GitHub releases API, which the user starts in Settings.
