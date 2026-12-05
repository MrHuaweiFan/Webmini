package com.webmini.app.assistant

import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.os.RemoteException
import android.service.voice.VoiceInteractionService
import android.service.voice.VoiceInteractionSession
import android.service.voice.VoiceInteractionSessionService
import android.speech.RecognitionService
import android.speech.SpeechRecognizer
import android.util.Log

/**
 * Makes Webmini selectable as the device's digital assistant (Settings > Apps > Default apps
 * > Digital assistant app). When the assistant gesture or button is used, Webmini opens.
 * There is no voice UI, no screen capture and no audio of its own: the session does not read
 * the screen contents (`onHandleAssist` / `onHandleScreenshot` are not overridden) and the
 * recognition service below never listens.
 *
 * The idea comes from pull request #1 by preciziei (written in Java); this is the Kotlin
 * version for the current code base.
 */
class WebminiVoiceInteractionService : VoiceInteractionService()

/** Creates the [WebminiSession] the system asks for when the assistant is invoked. */
class WebminiSessionService : VoiceInteractionSessionService() {
    override fun onNewSession(args: Bundle?): VoiceInteractionSession = WebminiSession(this)
}

/**
 * One assistant invocation. It starts [AssistantLaunchActivity], which opens the app, and hides
 * itself.
 *
 * The launch goes through `startAssistantActivity`, which the system always allows (a plain
 * start from a service can be blocked as a background start), and through a trampoline instead
 * of straight to MainActivity: that call puts the activity in the system's separate assistant
 * task, which would give a second MainActivity (a second WebView) next to the normal Webmini
 * task. The trampoline then starts MainActivity from a resumed activity, as ShareRelayActivity
 * does, so the normal task is reused or created.
 */
class WebminiSession(service: WebminiSessionService) : VoiceInteractionSession(service) {

    override fun onShow(args: Bundle?, showFlags: Int) {
        super.onShow(args, showFlags)
        try {
            val launch = Intent(context, AssistantLaunchActivity::class.java)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                startAssistantActivity(launch)
            } else {
                context.startActivity(launch)
            }
        } catch (t: Throwable) {
            Log.e(TAG, "assistant launch failed", t)
        }
        hide()
    }

    private companion object {
        const val TAG = "WebminiAssistant"
    }
}

/**
 * Android only lets an app be the digital assistant if it also declares a recognition service
 * in the same package. Webmini does not record or transcribe audio, so any request to listen
 * ends at once with an error.
 */
class WebminiRecognitionService : RecognitionService() {

    override fun onStartListening(recognizerIntent: Intent?, listener: Callback?) {
        try {
            listener?.error(SpeechRecognizer.ERROR_CLIENT)
        } catch (_: RemoteException) {
            // The caller is gone; nothing to report to.
        }
    }

    override fun onCancel(listener: Callback?) = Unit

    override fun onStopListening(listener: Callback?) = Unit
}
