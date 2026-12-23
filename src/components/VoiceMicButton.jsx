import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, Mic, Square } from 'lucide-react';

// Ensure only one microphone records at a time across all fields.
let activeStopCallback = null;

const MAX_RECORDING_SECONDS = 120;

const PREFERRED_MIME_TYPES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
  'audio/ogg;codecs=opus',
  'audio/ogg',
];

function pickSupportedMimeType() {
  if (typeof window === 'undefined' || typeof window.MediaRecorder === 'undefined') {
    return '';
  }
  if (typeof window.MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  for (const mime of PREFERRED_MIME_TYPES) {
    try {
      if (window.MediaRecorder.isTypeSupported(mime)) {
        return mime;
      }
    } catch {
      // Continue trying fallback MIME types
    }
  }
  return '';
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Nu am putut procesa înregistrarea audio.'));
      }
    };
    reader.onerror = () => reject(new Error('Nu am putut citi fișierul audio.'));
    reader.readAsDataURL(blob);
  });
}

function formatTimer(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function normalizeClientMime(rawMime) {
  const base = (rawMime || '').split(';')[0].trim().toLowerCase();
  if (!base) return 'audio/mp4';
  if (base === 'audio/x-m4a' || base === 'audio/m4a' || base === 'video/mp4') {
    return 'audio/mp4';
  }
  if (base === 'video/webm') {
    return 'audio/webm';
  }
  if (base === 'audio/x-wav') {
    return 'audio/wav';
  }
  if (base === 'audio/mp3') {
    return 'audio/mpeg';
  }
  return base;
}

export default function VoiceMicButton({
  onTranscript,
  fieldLabel = 'câmp',
  className = '',
  onStatusChange,
}) {
  const [phase, setPhase] = useState('idle'); // 'idle' | 'recording' | 'transcribing'
  const [elapsedSec, setElapsedSec] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');

  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const startedAtRef = useRef(0);
  const timerRef = useRef(null);
  const errorTimerRef = useRef(null);
  const mountedRef = useRef(true);
  const phaseRef = useRef('idle');

  const updatePhase = (nextPhase) => {
    phaseRef.current = nextPhase;
    if (mountedRef.current) {
      setPhase(nextPhase);
    }
    if (typeof onStatusChange === 'function') {
      onStatusChange(nextPhase);
    }
  };

  const showError = (msg) => {
    if (!mountedRef.current) return;
    setErrorMessage(msg);
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    errorTimerRef.current = setTimeout(() => {
      if (mountedRef.current) setErrorMessage('');
    }, 5000);
  };

  const cleanupStreamAndTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {
          // Ignore track stop errors
        }
      }
      streamRef.current = null;
    }
  };

  const stopRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        cleanupStreamAndTimer();
        updatePhase('idle');
      }
    } else {
      cleanupStreamAndTimer();
      updatePhase('idle');
    }
    if (activeStopCallback === stopRecordingRef.current) {
      activeStopCallback = null;
    }
  };

  const stopRecordingRef = useRef(stopRecording);
  stopRecordingRef.current = stopRecording;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
      if (activeStopCallback === stopRecordingRef.current) {
        activeStopCallback = null;
      }
      const recorder = mediaRecorderRef.current;
      if (recorder && recorder.state !== 'inactive') {
        try {
          recorder.onstop = null;
          recorder.stop();
        } catch {
          // Ignore cleanup errors
        }
      }
      cleanupStreamAndTimer();
    };
  }, []);

  const transcribeBlob = async (blob, resolvedMime) => {
    updatePhase('transcribing');
    try {
      const dataUrl = await blobToBase64(blob);
      const response = await fetch('/api/transcribe-audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: dataUrl,
          mimeType: normalizeClientMime(resolvedMime),
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || 'Nu am putut transcrie înregistrarea audio.');
      }

      const text = typeof data.transcript === 'string' ? data.transcript.trim() : '';
      if (!text) {
        showError('Nu am detectat vorbire clară. Încearcă din nou.');
      } else if (typeof onTranscript === 'function') {
        onTranscript(text);
      }
    } catch (err) {
      showError(
        err instanceof Error
          ? err.message
          : 'Eroare la transcrierea audio. Verifică conexiunea.'
      );
    } finally {
      updatePhase('idle');
      if (mountedRef.current) setElapsedSec(0);
    }
  };

  const startRecording = async () => {
    setErrorMessage('');
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function' ||
      typeof window.MediaRecorder === 'undefined'
    ) {
      showError(
        'Acest browser nu suportă înregistrarea audio. Actualizează Safari/Chrome pe mobil.'
      );
      return;
    }

    // Stop any other active recorder before opening a new stream.
    if (activeStopCallback && activeStopCallback !== stopRecordingRef.current) {
      activeStopCallback();
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      if (!mountedRef.current) {
        for (const track of stream.getTracks()) track.stop();
        return;
      }

      streamRef.current = stream;
      chunksRef.current = [];

      const preferredMime = pickSupportedMimeType();
      const recorder = preferredMime
        ? new window.MediaRecorder(stream, { mimeType: preferredMime })
        : new window.MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        cleanupStreamAndTimer();
        if (activeStopCallback === stopRecordingRef.current) {
          activeStopCallback = null;
        }
        updatePhase('idle');
        showError('Înregistrarea audio a fost întreruptă.');
      };

      recorder.onstop = () => {
        const durationMs = Date.now() - startedAtRef.current;
        const mimeType = recorder.mimeType || preferredMime || 'audio/mp4';
        const recordedChunks = chunksRef.current;
        chunksRef.current = [];
        cleanupStreamAndTimer();

        if (activeStopCallback === stopRecordingRef.current) {
          activeStopCallback = null;
        }

        if (!mountedRef.current) return;

        const blob = new Blob(recordedChunks, { type: mimeType });
        if (durationMs < 350 || blob.size < 400) {
          setElapsedSec(0);
          updatePhase('idle');
          showError('Înregistrare prea scurtă. Vorbește și apasă din nou.');
          return;
        }

        transcribeBlob(blob, mimeType);
      };

      startedAtRef.current = Date.now();
      setElapsedSec(0);
      activeStopCallback = stopRecordingRef.current;
      updatePhase('recording');

      // iOS Safari MP4 containers are most reliable without aggressive timeslicing.
      if (preferredMime.includes('mp4')) {
        recorder.start();
      } else {
        recorder.start(500);
      }

      timerRef.current = setInterval(() => {
        const nextElapsed = Math.floor((Date.now() - startedAtRef.current) / 1000);
        if (mountedRef.current) setElapsedSec(nextElapsed);
        if (nextElapsed >= MAX_RECORDING_SECONDS) {
          stopRecordingRef.current();
        }
      }, 250);
    } catch (err) {
      cleanupStreamAndTimer();
      updatePhase('idle');
      const name = err && typeof err === 'object' ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        showError('Accesul la microfon a fost refuzat. Permite microfonul din setări.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        showError('Nu a fost găsit niciun microfon pe acest dispozitiv.');
      } else {
        showError('Nu am putut porni microfonul. Încearcă din nou.');
      }
    }
  };

  const handleToggle = () => {
    if (phaseRef.current === 'transcribing') return;
    if (phaseRef.current === 'recording') {
      stopRecording();
    } else {
      startRecording();
    }
  };

  return (
    <div className={`flex flex-col items-end gap-1.5 ${className}`}>
      <div className="flex items-center gap-1.5">
        <AnimatePresence>
          {phase === 'recording' && (
            <motion.span
              key="listening-indicator"
              initial={{ opacity: 0, x: 6, scale: 0.94 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 6, scale: 0.94 }}
              transition={{ duration: 0.18 }}
              role="status"
              aria-live="polite"
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/12 px-2 py-1 text-[11px] font-semibold text-rose-600 shadow-sm backdrop-blur-md whitespace-nowrap dark:border-rose-500/40 dark:bg-rose-500/20 dark:text-rose-300"
            >
              <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-500 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-rose-500" />
              </span>
              <span>Ascultare...</span>
              <span className="font-mono text-[10px] tabular-nums opacity-85">
                {formatTimer(elapsedSec)}
              </span>
            </motion.span>
          )}

          {phase === 'transcribing' && (
            <motion.span
              key="transcribing-indicator"
              initial={{ opacity: 0, x: 6, scale: 0.94 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 6, scale: 0.94 }}
              transition={{ duration: 0.18 }}
              role="status"
              aria-live="polite"
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/30 bg-blue-500/12 px-2 py-1 text-[11px] font-semibold text-blue-700 shadow-sm backdrop-blur-md whitespace-nowrap dark:border-blue-400/35 dark:bg-blue-500/20 dark:text-blue-300"
            >
              <span>Transcriere...</span>
            </motion.span>
          )}
        </AnimatePresence>

        <button
          type="button"
          onClick={handleToggle}
          disabled={phase === 'transcribing'}
          aria-pressed={phase === 'recording'}
          aria-label={
            phase === 'recording'
              ? `Oprește dictarea pentru ${fieldLabel}`
              : phase === 'transcribing'
              ? `Se transcrie audio pentru ${fieldLabel}`
              : `Dictare vocală pentru ${fieldLabel}`
          }
          title={
            phase === 'recording'
              ? 'Apasă pentru oprire și transcriere'
              : 'Dictează vocal'
          }
          className={`inline-flex h-11 min-h-[44px] w-11 min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-xl border transition-all duration-200 focus:outline-none focus:ring-2 md:h-9 md:min-h-[36px] md:w-9 md:min-w-[36px] ${
            phase === 'recording'
              ? 'border-rose-500 bg-rose-500 text-white shadow-lg shadow-rose-500/30 focus:ring-rose-500/30'
              : phase === 'transcribing'
              ? 'cursor-wait border-blue-500/35 bg-blue-500/12 text-blue-600 dark:border-blue-400/35 dark:bg-blue-500/20 dark:text-blue-300'
              : 'border-slate-200/90 bg-white/85 text-slate-600 shadow-sm hover:-translate-y-0.5 hover:border-blue-500/40 hover:bg-blue-50/90 hover:text-blue-600 focus:ring-blue-500/20 dark:border-slate-700/80 dark:bg-slate-900/80 dark:text-slate-300 dark:hover:border-blue-400/50 dark:hover:bg-blue-500/15 dark:hover:text-blue-300'
          }`}
        >
          {phase === 'recording' ? (
            <Square className="h-4 w-4 fill-current" aria-hidden="true" />
          ) : phase === 'transcribing' ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Mic className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

      <AnimatePresence>
        {errorMessage && (
          <motion.p
            initial={{ opacity: 0, y: -2 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -2 }}
            role="alert"
            className="max-w-[230px] rounded-lg border border-rose-500/30 bg-white/95 px-2.5 py-1 text-right text-[11px] font-medium text-rose-600 shadow-md backdrop-blur-md dark:border-rose-500/35 dark:bg-slate-900/95 dark:text-rose-300"
          >
            {errorMessage}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
