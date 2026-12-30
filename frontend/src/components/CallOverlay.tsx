import React from 'react';
import { Mic, MicOff, Phone, PhoneOff, X } from 'lucide-react';
import { useCall } from '../context/CallContext';
import { Avatar } from './Avatar';

function formatElapsed(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const CallOverlay: React.FC = () => {
  const {
    phase,
    peer,
    muted,
    elapsedSeconds,
    statusMessage,
    acceptCall,
    rejectCall,
    hangUp,
    toggleMute,
    clearStatus,
  } = useCall();

  return (
    <>
      {/* Status Toast */}
      {statusMessage && phase === 'idle' && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-2xl border border-white/10 bg-slate-900/95 px-4 py-3 text-sm text-white shadow-2xl backdrop-blur">
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={clearStatus}
            className="text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Incoming Call Modal */}
      {phase === 'incoming' && peer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md">
          <div className="flex w-full max-w-xs flex-col items-center rounded-3xl border border-white/10 bg-slate-900 p-8 text-center shadow-2xl">
            <div className="relative flex items-center justify-center">
              <span className="animate-pulse-ring absolute h-24 w-24 rounded-full bg-emerald-500/40" />
              <Avatar name={peer.display_name} src={peer.avatar_url} size="xl" />
            </div>
            <h3 className="mt-6 text-xl font-bold text-white">{peer.display_name}</h3>
            <p className="mt-1 text-sm text-emerald-400">Incoming audio call…</p>

            <div className="mt-8 flex items-center gap-6">
              <button
                type="button"
                onClick={rejectCall}
                title="Decline"
                className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-600 text-white shadow-lg shadow-rose-600/30 transition hover:bg-rose-500"
              >
                <PhoneOff className="h-6 w-6" />
              </button>
              <button
                type="button"
                onClick={acceptCall}
                title="Accept"
                className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg shadow-emerald-600/30 transition hover:bg-emerald-500"
              >
                <Phone className="h-6 w-6" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Outgoing / Connecting / Active Floating Call Pill */}
      {(phase === 'outgoing' || phase === 'connecting' || phase === 'active') && peer && (
        <div className="fixed bottom-5 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-between gap-4 rounded-2xl border border-emerald-500/30 bg-slate-900/95 px-4 py-3 shadow-2xl backdrop-blur-xl">
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative">
              {phase === 'active' && (
                <span className="animate-pulse-ring absolute inset-0 rounded-full bg-emerald-500/30" />
              )}
              <Avatar name={peer.display_name} src={peer.avatar_url} size="md" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">
                {peer.display_name}
              </p>
              <p className="text-xs text-emerald-400">
                {phase === 'outgoing'
                  ? 'Calling…'
                  : phase === 'connecting'
                  ? 'Connecting audio…'
                  : formatElapsed(elapsedSeconds)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleMute}
              title={muted ? 'Unmute microphone' : 'Mute microphone'}
              className={`flex h-10 w-10 items-center justify-center rounded-full transition ${
                muted
                  ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {muted ? <MicOff className="h-4.5 w-4.5" /> : <Mic className="h-4.5 w-4.5" />}
            </button>
            <button
              type="button"
              onClick={hangUp}
              title="Hang up"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-600 text-white transition hover:bg-rose-500"
            >
              <PhoneOff className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>
      )}
    </>
  );
};
