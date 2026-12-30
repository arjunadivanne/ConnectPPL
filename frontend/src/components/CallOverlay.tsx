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
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-3 border-2 border-[#ff1a14] bg-[#0c0000] px-4 py-3 font-mono-ui text-xs font-bold uppercase text-[#ff1a14] shadow-2xl">
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={clearStatus}
            className="hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Incoming Call Modal */}
      {phase === 'incoming' && peer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
          <div className="flex w-full max-w-xs flex-col items-center border-2 border-[#ff1a14] bg-[#0c0000] p-8 text-center shadow-2xl">
            <div className="relative flex items-center justify-center">
              <span className="animate-pulse-ring absolute h-24 w-24 border-2 border-[#ff1a14]" />
              <Avatar name={peer.display_name} src={peer.avatar_url} size="xl" />
            </div>
            <h3 className="mt-6 font-mono-ui text-lg font-bold uppercase text-white">
              {peer.display_name}
            </h3>
            <p className="mt-1 font-mono-ui text-xs uppercase tracking-widest text-[#ff1a14] animate-dr-blink">
              INCOMING AUDIO CALL…
            </p>

            <div className="mt-8 flex items-center gap-6">
              <button
                type="button"
                onClick={rejectCall}
                title="Decline"
                className="flex h-14 w-14 items-center justify-center border-2 border-[#ff1a14] bg-[#140202] text-[#ff1a14] transition hover:bg-[#ff1a14] hover:text-[#0a0000]"
              >
                <PhoneOff className="h-6 w-6" />
              </button>
              <button
                type="button"
                onClick={acceptCall}
                title="Accept"
                className="flex h-14 w-14 items-center justify-center bg-[#ff1a14] text-[#0a0000] transition hover:bg-[#ff3b35]"
              >
                <Phone className="h-6 w-6" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Outgoing / Connecting / Active Call Bar */}
      {(phase === 'outgoing' || phase === 'connecting' || phase === 'active') && peer && (
        <div className="fixed bottom-5 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-between gap-4 border-2 border-[#ff1a14] bg-[#0c0000] px-4 py-3 shadow-2xl">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar name={peer.display_name} src={peer.avatar_url} size="md" />
            <div className="min-w-0">
              <p className="truncate font-mono-ui text-xs font-bold uppercase text-white">
                {peer.display_name}
              </p>
              <p className="font-mono-ui text-[11px] uppercase tracking-wider text-[#ff1a14]">
                {phase === 'outgoing'
                  ? 'CALLING…'
                  : phase === 'connecting'
                  ? 'CONNECTING AUDIO…'
                  : `LIVE • ${formatElapsed(elapsedSeconds)}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleMute}
              title={muted ? 'Unmute microphone' : 'Mute microphone'}
              className={`flex h-10 w-10 items-center justify-center border border-[#ff1a14] transition ${
                muted
                  ? 'bg-[#ff1a14] text-[#0a0000]'
                  : 'bg-[#140202] text-[#ff1a14] hover:bg-[#1f0404]'
              }`}
            >
              {muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={hangUp}
              title="Hang up"
              className="flex h-10 w-10 items-center justify-center bg-[#ff1a14] text-[#0a0000] transition hover:bg-[#ff3b35]"
            >
              <PhoneOff className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </>
  );
};
