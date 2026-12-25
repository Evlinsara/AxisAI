
import React, { useEffect, useRef, useState } from "react";
import {
  Mic,
  MicOff,
  X,
  AudioLines,
  Send,
  AlertCircle,
} from "lucide-react";



const normalizeVoiceCommand = (text) => {
  let result = text.toLowerCase().trim();

  const numberWords = {
    one: "1",
    won: "1",
    two: "2",
    to: "2",
    too: "2",
    three: "3",
    four: "4",
    for: "4",
    five: "5",
    six: "6",
    seven: "7",
    eight: "8",
    nine: "9",
    ten: "10",
    eleven: "11",
    twelve: "12",
    thirteen: "13",
    fourteen: "14",
    fifteen: "15",
    sixteen: "16",
    seventeen: "17",
    eighteen: "18",
    nineteen: "19",
    twenty: "20"
  };

  // Convert "Celsius for" or "Celsius four" to C4
  result = result.replace(
    /\b(?:celsius|see|sea)\s+(one|won|two|to|too|three|four|for|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|\d+)\b/gi,
    (_, number) => `C${numberWords[number.toLowerCase()] || number}`
  );

  // Convert other spoken cell references, such as "D ten" to D10
  result = result.replace(
    /\b(?:cell\s+)?([a-z]{1,2})\s+(one|won|two|to|too|three|four|for|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|\d+)\b/gi,
    (_, column, number) =>
      `${column.toUpperCase()}${numberWords[number.toLowerCase()] || number}`
  );

  return result;
};


function VoiceControl({ onCommand, onClose }) {
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState("");
  const recognitionRef = useRef(null);

  const startListening = () => {
    setError("");
    setTranscript("");

    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setError(
        "Speech recognition is not supported in this browser. Please use Google Chrome."
      );
      return;
    }

    const recognition = new SpeechRecognition();

    recognition.lang = "en-US";
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setListening(true);
    };

    recognition.onresult = (event) => {
      let text = "";

      for (
        let i = event.resultIndex;
        i < event.results.length;
        i++
      ) {
        text += event.results[i][0].transcript;
      }

      setTranscript(text);
    };

    recognition.onerror = (event) => {
      setError(
        event.error === "not-allowed"
          ? "Microphone access was denied. Please allow microphone access."
          : `Speech recognition error: ${event.error}`
      );

      setListening(false);
    };

    recognition.onend = () => {
      setListening(false);
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
    } catch (err) {
      setError("Unable to start microphone. Please try again.");
      setListening(false);
    }
  };

  const stopListening = () => {
    recognitionRef.current?.stop();
    setListening(false);
  };

  const executeCommand = () => {
  if (!transcript.trim()) return;

  const normalizedCommand =
    normalizeVoiceCommand(transcript);

  onCommand(normalizedCommand);
  setTranscript("");
};

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
    };
  }, []);

  return (
    <div className="voice-control-panel">
      <div className="voice-control-header">
        <div className="voice-control-title">
          <div className="voice-icon">
            <AudioLines size={20} />
          </div>

          <div>
            <h3>Voice Assistant</h3>
            <span>Control your spreadsheet with voice</span>
          </div>
        </div>

        <button
          className="voice-close-button"
          onClick={onClose}
          title="Close voice assistant"
        >
          <X size={18} />
        </button>
      </div>

      <div className="voice-control-content">
        <div className={`voice-microphone ${listening ? "listening" : ""}`}>
          {listening && <span className="voice-pulse" />}

          <Mic size={32} />
        </div>

        <h3>
          {listening
            ? "Listening..."
            : "Ready to listen"}
        </h3>

        <p>
          {listening
            ? "Speak your spreadsheet command clearly."
            : "Press the microphone and tell me what to do."}
        </p>

        <button
          className="voice-start-button"
          onClick={listening ? stopListening : startListening}
        >
          {listening ? (
            <>
              <MicOff size={17} />
              Stop listening
            </>
          ) : (
            <>
              <Mic size={17} />
              Start speaking
            </>
          )}
        </button>

        <div className="voice-transcript">
          <label>Recognized speech</label>

          <div className="voice-transcript-text">
            {transcript || "Your spoken command will appear here..."}
          </div>
        </div>

        {error && (
          <div className="voice-error">
            <AlertCircle size={16} />
            {error}
          </div>
        )}

        <button
          className="voice-execute-button"
          onClick={executeCommand}
          disabled={!transcript.trim() || listening}
        >
          <Send size={16} />
          Execute command
        </button>
      </div>

      <div className="voice-examples">
        <strong>Try saying:</strong>
        <span>"Go to cell D10"</span>
        <span>"Enter 500 in cell C4"</span>
        <span>"Calculate the sum of column B"</span>
      </div>
    </div>
  );
}

export default VoiceControl;
