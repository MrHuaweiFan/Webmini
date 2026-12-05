package com.webmini.app.assistant

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.util.Log
import com.webmini.app.MainActivity
import com.webmini.app.ShareRelayActivity

/**
 * Transparent trampoline started by [WebminiSession] when the assistant is invoked. It waits
 * until it is RESUMED (our process is the foreground app with a window), then starts
 * MainActivity with FLAG_ACTIVITY_NEW_TASK and finishes. A start from a resumed activity
 * brings Webmini's own task to the front, or boots it, on every Android version and OEM; the
 * same reason ShareRelayActivity exists (see its documentation).
 *
 * Manifest: transparent theme (nothing flashes), noHistory, excludeFromRecents,
 * taskAffinity="" (it can never own a task that outlives the hop), not exported (only our own
 * session starts it).
 */
class AssistantLaunchActivity : Activity() {

    private var forwarded = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Re-created after a process death mid-hop: do not start the app a second time.
        if (savedInstanceState != null) forwarded = true
    }

    override fun onResume() {
        super.onResume()
        if (!forwarded) {
            forwarded = true
            try {
                startActivity(
                    Intent(this, MainActivity::class.java)
                        .setAction(Intent.ACTION_MAIN)
                        .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                        // MainActivity must not mistake this launch for a share started in a
                        // foreign task and hand it to the share relay.
                        .putExtra(ShareRelayActivity.EXTRA_RELAUNCHED, true)
                )
            } catch (t: Throwable) {
                Log.e(TAG, "assistant launch failed", t)
            }
        }
        finish()
    }

    private companion object {
        const val TAG = "WebminiAssistant"
    }
}
