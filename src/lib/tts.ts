import { recordSpeech, recordTranscription } from "@/lib/aiUsage";

const OPENAI_API_BASE = "https://api.openai.com/v1";

function getOpenAiKey(): string {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("OPENAI_API_KEY is not configured");
  return key;
}

/**
 * Converts the agent's text reply into a spoken voice note. `response_format:
 * "opus"` specifically returns Ogg-wrapped Opus audio — the exact format
 * WhatsApp requires to render it as a real push-to-talk bubble (waveform +
 * playback bar) instead of a generic audio-file message.
 */
export async function synthesizeVoiceNote(text: string): Promise<Buffer> {
  const response = await fetch(`${OPENAI_API_BASE}/audio/speech`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${getOpenAiKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "tts-1",
      voice: "alloy",
      input: text,
      response_format: "opus",
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`OpenAI TTS error (${response.status}): ${body}`);
  }

  const audio = Buffer.from(await response.arrayBuffer());
  await recordSpeech(text.length);
  return audio;
}

/**
 * Transcribes an inbound WhatsApp voice note to text. Meta never sends a
 * caption for audio messages, so without this the AI agent has no idea what
 * the customer actually said — it would just see an empty message.
 */
export async function transcribeVoiceNote(params: { bytes: Buffer; mimeType: string; language?: string }): Promise<string | null> {
  const mime = params.mimeType.toLowerCase();
  const extension = mime.includes("ogg")
    ? "ogg"
    : mime.includes("webm")
      ? "webm"
      : mime.includes("mp4") || mime.includes("m4a") || mime.includes("aac")
        ? "m4a"
        : mime.includes("wav")
          ? "wav"
          : mime.includes("mpeg") || mime.includes("mp3")
            ? "mp3"
            : "bin";
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(params.bytes)], { type: params.mimeType }), `voice-note.${extension}`);
  form.append("model", "whisper-1");
  // Naming the language stops Whisper from guessing wrong on short or noisy clips.
  if (params.language) form.append("language", params.language);
  // verbose_json adds the audio duration, which is what whisper bills by.
  form.append("response_format", "verbose_json");

  const response = await fetch(`${OPENAI_API_BASE}/audio/transcriptions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${getOpenAiKey()}` },
    body: form,
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`OpenAI transcription error (${response.status}): ${body}`);
  }

  const data = (await response.json()) as { text?: string; duration?: number };
  if (typeof data.duration === "number") await recordTranscription(data.duration);
  return data.text?.trim() || null;
}
