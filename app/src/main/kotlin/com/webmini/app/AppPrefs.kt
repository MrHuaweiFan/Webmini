package com.webmini.app

import android.content.Context
import android.content.SharedPreferences

/** The app's single SharedPreferences file. */
internal val Context.appPrefs: SharedPreferences
    get() = getSharedPreferences(App.PREFS_NAME, Context.MODE_PRIVATE)

// Page text size (Settings -> Interface), in percent. The slider uses this same range and step.
internal const val TEXT_ZOOM_MIN = 50
internal const val TEXT_ZOOM_MAX = 150
internal const val TEXT_ZOOM_STEP = 5
internal const val TEXT_ZOOM_DEFAULT = 100

/** Saved page text size in percent, always inside the slider's range and on its step grid. */
internal val Context.textZoomPercent: Int
    get() {
        val saved = appPrefs.getInt(App.PREF_TEXT_ZOOM, TEXT_ZOOM_DEFAULT)
            .coerceIn(TEXT_ZOOM_MIN, TEXT_ZOOM_MAX)
        val steps = (saved - TEXT_ZOOM_MIN + TEXT_ZOOM_STEP / 2) / TEXT_ZOOM_STEP
        return TEXT_ZOOM_MIN + steps * TEXT_ZOOM_STEP
    }
