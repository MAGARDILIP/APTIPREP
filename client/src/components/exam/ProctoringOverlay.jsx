import { useEffect, useRef, useCallback, useState } from 'react';
import useExamStore from '../../store/examStore';
import api from '../../utils/api';

export default function ProctoringOverlay() {
  const { exam, addViolation, violations, setCameraStream, cameraStream, attemptId, isSubmitted } = useExamStore();
  const proctoring = exam?.proctoring || {};
  const [warning, setWarning] = useState(null);
  const [fullscreenExited, setFullscreenExited] = useState(false);
  const warningTimeout = useRef(null);
  const snapshotInterval = useRef(null);
  const videoRef = useRef(null);

  // Draggable camera state
  const [camPos, setCamPos] = useState({ x: window.innerWidth - 148, y: 80 });
  const dragging = useRef(false);
  const dragOffset = useRef({ x: 0, y: 0 });

  const showWarning = useCallback((msg) => {
    setWarning(msg);
    clearTimeout(warningTimeout.current);
    warningTimeout.current = setTimeout(() => setWarning(null), 4000);
  }, []);

  // ── Fullscreen enforcement ──
  useEffect(() => {
    if (!proctoring.fullscreen) return;

    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        addViolation('fullscreen_exit', 'Exited fullscreen mode');
        setFullscreenExited(true);
      } else {
        setFullscreenExited(false);
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, [proctoring.fullscreen, addViolation]);

  // ── Return to fullscreen (requires user click gesture) ──
  const handleReturnToFullscreen = async () => {
    try {
      await document.documentElement.requestFullscreen();
      setFullscreenExited(false);
    } catch {
      showWarning('⚠️ Failed to enter fullscreen. Please try again.');
    }
  };

  // ── Tab switch detection ──
  useEffect(() => {
    if (!proctoring.tabSwitch) return;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        addViolation('tab_switch', 'Switched to another tab/window');
        showWarning('⚠️ Tab switch detected! Stay on this page.');
      }
    };

    const handleBlur = () => {
      addViolation('window_blur', 'Window lost focus');
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleBlur);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleBlur);
    };
  }, [proctoring.tabSwitch, addViolation, showWarning]);

  // ── Block keyboard shortcuts + log violations ──
  useEffect(() => {
    if (!proctoring.blockKeyboard) return;

    const handleKeyDown = (e) => {
      // Block copy, paste, cut, select all, print, save, view-source
      if (
        (e.ctrlKey || e.metaKey) &&
        ['c', 'v', 'x', 'a', 'p', 's', 'u'].includes(e.key.toLowerCase())
      ) {
        e.preventDefault();
        addViolation('keyboard_shortcut', `Blocked: ${e.ctrlKey ? 'Ctrl' : 'Cmd'}+${e.key.toUpperCase()}`);
        showWarning('⚠️ Keyboard shortcuts are disabled during the test.');
      }

      // Block DevTools shortcuts
      if (
        (e.ctrlKey && e.shiftKey && ['i', 'j', 'c'].includes(e.key.toLowerCase())) ||
        (e.ctrlKey && e.shiftKey && e.key === 'I')
      ) {
        e.preventDefault();
        addViolation('devtools_suspected', `Blocked: Ctrl+Shift+${e.key.toUpperCase()}`);
        showWarning('⚠️ Developer tools are disabled during the test.');
      }

      // Block F12, F5
      if (['F12', 'F5'].includes(e.key)) {
        e.preventDefault();
        if (e.key === 'F12') {
          addViolation('devtools_suspected', 'Blocked: F12');
        }
      }

      // Block PrintScreen (standalone, Win+PrtSc, Alt+PrtSc)
      if (e.key === 'PrintScreen') {
        e.preventDefault();
        addViolation('screenshot_attempt', `Screenshot attempt: ${e.metaKey ? 'Win+' : e.altKey ? 'Alt+' : ''}PrintScreen`);
        showWarning('⚠️ Screenshots are not allowed during the test.');
        // Clear clipboard as best-effort
        navigator.clipboard?.writeText?.('').catch(() => {});
        // Flash a black overlay briefly to corrupt the captured image
        const overlay = document.createElement('div');
        overlay.style.cssText = 'position:fixed;inset:0;background:#000;z-index:999999;pointer-events:none;';
        document.body.appendChild(overlay);
        setTimeout(() => overlay.remove(), 80);
      }

      // Block Windows Snipping Tool (Win+Shift+S)
      if (e.metaKey && e.shiftKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        addViolation('screenshot_attempt', 'Snipping tool shortcut blocked');
        showWarning('⚠️ Screenshots are not allowed during the test.');
      }
    };

    const handleContextMenu = (e) => {
      e.preventDefault();
      showWarning('⚠️ Right-click is disabled during the test.');
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('contextmenu', handleContextMenu);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('contextmenu', handleContextMenu);
    };
  }, [proctoring.blockKeyboard, addViolation, showWarning]);

  // ── DevTools open detection (heuristic: window size difference) ──
  useEffect(() => {
    if (!proctoring.blockKeyboard) return;

    const checkDevTools = () => {
      const widthDiff = window.outerWidth - window.innerWidth;
      const heightDiff = window.outerHeight - window.innerHeight;
      if (widthDiff > 200 || heightDiff > 200) {
        addViolation('devtools_suspected', `Window size anomaly: width diff ${widthDiff}px, height diff ${heightDiff}px`);
        showWarning('⚠️ Developer tools may be open. Please close them.');
      }
    };

    const interval = setInterval(checkDevTools, 5000);
    return () => clearInterval(interval);
  }, [proctoring.blockKeyboard, addViolation, showWarning]);

  // ── Webcam setup + periodic snapshots ──
  useEffect(() => {
    if (!proctoring.webcam || isSubmitted) return;

    let localStream = null; // track the stream this effect owns

    const setupCamera = async () => {
      // If the exam is submitted, do NOT start the camera
      if (isSubmitted) return;

      try {
        // Use existing stream from examStore if available AND the tracks are actually live
        const existingStream = useExamStore.getState().cameraStream;
        if (existingStream && existingStream.getTracks().some(t => t.readyState === 'live')) {
          localStream = existingStream;
        } else {
          localStream = await navigator.mediaDevices.getUserMedia({ video: true });
          setCameraStream(localStream);
        }

        if (videoRef.current) {
          videoRef.current.srcObject = localStream;
        }

        // ── Start periodic snapshot capture ──
        const intervalMs = (proctoring.snapshotInterval || 60) * 1000;
        snapshotInterval.current = setInterval(() => {
          captureSnapshot();
        }, intervalMs);

      } catch {
        addViolation('webcam_denied', 'Camera access denied');
        showWarning('⚠️ Camera access is required for proctoring.');
      }
    };

    setupCamera();

    return () => {
      clearInterval(snapshotInterval.current);
      // Aggressively stop camera on cleanup (unmount or submission)
      if (localStream) {
        localStream.getTracks().forEach(t => { try { t.stop(); } catch {} });
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };
  }, [proctoring.webcam, proctoring.snapshotInterval, addViolation, showWarning, setCameraStream, isSubmitted]);

  // ── Capture snapshot from video feed ──
  const captureSnapshot = useCallback(() => {
    if (!videoRef.current || !attemptId) return;

    try {
      const video = videoRef.current;
      if (video.readyState < 2) return; // Not ready yet

      const canvas = document.createElement('canvas');
      canvas.width = 160;
      canvas.height = 120;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, 160, 120);

      const imageData = canvas.toDataURL('image/jpeg', 0.5); // Low quality for smaller size

      // Send to server (fire-and-forget)
      api.put(`/attempts/${attemptId}/snapshot`, {
        imageData,
        faceStatus: 'unknown', // TODO: face-api.js integration
      }).catch(() => {});
    } catch {
      // Silent fail
    }
  }, [attemptId]);

  // ── Draggable camera handlers ──
  const handlePointerDown = (e) => {
    dragging.current = true;
    dragOffset.current = {
      x: e.clientX - camPos.x,
      y: e.clientY - camPos.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e) => {
    if (!dragging.current) return;
    setCamPos({
      x: Math.max(0, Math.min(window.innerWidth - 140, e.clientX - dragOffset.current.x)),
      y: Math.max(0, Math.min(window.innerHeight - 110, e.clientY - dragOffset.current.y)),
    });
  };

  const handlePointerUp = () => {
    dragging.current = false;
  };

  return (
    <>
      {/* Warning Banner */}
      {warning && (
        <div className="fixed top-14 left-0 right-0 z-50 flex justify-center pointer-events-none animate-fade-in">
          <div className="bg-red-600/90 backdrop-blur-sm text-white px-6 py-2.5 rounded-b-xl shadow-lg text-sm font-medium">
            {warning}
          </div>
        </div>
      )}

      {/* ── Fullscreen Exit Blocking Overlay ── */}
      {fullscreenExited && (
        <div className="fixed inset-0 z-[100] bg-slate-900/95 backdrop-blur-md flex items-center justify-center">
          <div className="max-w-md w-full mx-4 bg-slate-800 rounded-2xl border border-amber-500/30 p-8 text-center shadow-2xl">
            <div className="w-16 h-16 bg-amber-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <span className="text-3xl">🖥️</span>
            </div>
            <h2 className="text-xl font-bold text-white mb-2">Fullscreen Required</h2>
            <p className="text-sm text-slate-400 mb-6">
              You exited fullscreen mode. A violation has been recorded. Click below to return to fullscreen and continue.
            </p>
            <button
              onClick={handleReturnToFullscreen}
              className="px-6 py-3 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-semibold transition-colors"
            >
              Return to Fullscreen
            </button>
          </div>
        </div>
      )}

      {/* Webcam Feed — Draggable */}
      {proctoring.webcam && !isSubmitted && (
        <div
          className="fixed z-40 cursor-grab active:cursor-grabbing"
          style={{ left: camPos.x, top: camPos.y }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
        >
          <div className="w-32 h-24 rounded-lg overflow-hidden border-2 border-violet-500/50 shadow-xl bg-black relative select-none">
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className="w-full h-full object-cover scale-x-[-1] pointer-events-none"
            />
            <div className="absolute bottom-1 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-black/60 px-2 py-0.5 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
              <span className="text-[9px] text-white font-medium uppercase tracking-wider">Recording</span>
            </div>
            {/* Drag handle indicator */}
            <div className="absolute top-1 left-1/2 -translate-x-1/2 w-8 h-1 rounded-full bg-white/30" />
          </div>
        </div>
      )}

      {/* Violation Counter */}
      {violations.length > 0 && (
        <div className="fixed bottom-4 left-4 z-40">
          <div className="bg-red-500/20 backdrop-blur-sm border border-red-500/30 rounded-lg px-3 py-2 text-xs text-red-400">
            ⚠️ {violations.length} violation{violations.length > 1 ? 's' : ''} recorded
          </div>
        </div>
      )}
    </>
  );
}
