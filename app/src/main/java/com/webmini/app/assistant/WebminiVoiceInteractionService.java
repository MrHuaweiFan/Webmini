package com.webmini.app.assistant;

import android.service.voice.VoiceInteractionService;

/**
 * Presence of this service is what puts Webmini in the system
 * digital-assistant list. The session opens MainActivity; there is no
 * voice UI of its own.
 */
public class WebminiVoiceInteractionService extends VoiceInteractionService {
}
