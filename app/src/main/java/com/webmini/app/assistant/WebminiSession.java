package com.webmini.app.assistant;

import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.service.voice.VoiceInteractionSession;

import com.webmini.app.MainActivity;

/**
 * Assistant invocation opens MainActivity. A fresh process loads the AI Mode
 * URL from MainActivity; an already-running task is brought forward.
 */
public class WebminiSession extends VoiceInteractionSession {

    public WebminiSession(WebminiSessionService service) {
        super(service);
    }

    @Override
    public void onShow(Bundle args, int showFlags) {
        super.onShow(args, showFlags);
        Intent launch = new Intent(getContext(), MainActivity.class);
        launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK
                | Intent.FLAG_ACTIVITY_CLEAR_TOP
                | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            startAssistantActivity(launch);
        } else {
            getContext().startActivity(launch);
        }
        hide();
    }
}
