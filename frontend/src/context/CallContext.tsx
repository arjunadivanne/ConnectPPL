import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useRingtone } from '../hooks/useRingtone';
import { AudioCallPeer } from '../lib/webrtc';
import { chatSocket } from '../lib/ws';
import type { CallPhase, Profile, WSEvent } from '../types';

interface CallContextValue {
  phase: CallPhase;
  callId: string | null;
  peer: Profile | null;
  muted: boolean;
  elapsedSeconds: number;
  statusMessage: string | null;
  startAudioCall: (conversationId: string, peerProfile: Profile) => void;
  acceptCall: () => Promise<void>;
  rejectCall: () => void;
  hangUp: () => void;
  toggleMute: () => void;
  clearStatus: () => void;
}

const CallContext = createContext<CallContextValue | null>(null);

export const CallProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [phase, setPhase] = useState<CallPhase>('idle');
  const [callId, setCallId] = useState<string | null>(null);
  const [peer, setPeer] = useState<Profile | null>(null);
  const [muted, setMuted] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const peerConnRef = useRef<AudioCallPeer | null>(null);
  const callIdRef = useRef<string | null>(null);
  const timerRef = useRef<number | null>(null);

  callIdRef.current = callId;

  useRingtone(
    phase === 'incoming' ? 'incoming' : phase === 'outgoing' ? 'outgoing' : 'none'
  );

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const resetCallState = useCallback(
    (toast?: string) => {
      stopTimer();
      peerConnRef.current?.close();
      peerConnRef.current = null;
      setPhase('idle');
      setCallId(null);
      setPeer(null);
      setMuted(false);
      setElapsedSeconds(0);
      if (toast) {
        setStatusMessage(toast);
        window.setTimeout(() => {
          setStatusMessage((curr) => (curr === toast ? null : curr));
        }, 4000);
      }
    },
    [stopTimer]
  );

  const startTimer = useCallback(() => {
    stopTimer();
    setElapsedSeconds(0);
    timerRef.current = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
  }, [stopTimer]);

  const ensurePeerConnection = useCallback(
    (activeCallId: string) => {
      if (peerConnRef.current) return peerConnRef.current;
      const pc = new AudioCallPeer(
        (candidate) => {
          chatSocket.send({
            type: 'webrtc:ice-candidate',
            call_id: activeCallId,
            candidate,
          });
        },
        (connState) => {
          if (connState === 'connected') {
            setPhase('active');
            startTimer();
          } else if (connState === 'failed') {
            resetCallState('Audio connection failed');
          }
        }
      );
      pc.attachAudioElement(audioRef.current);
      peerConnRef.current = pc;
      return pc;
    },
    [resetCallState, startTimer]
  );

  useEffect(() => {
    const unsubscribe = chatSocket.subscribe(async (event: WSEvent) => {
      switch (event.type) {
        case 'call:ringing': {
          setCallId(event.call_id as string);
          setPeer((event.peer as Profile) || null);
          setPhase('outgoing');
          break;
        }

        case 'call:incoming': {
          setCallId(event.call_id as string);
          setPeer((event.peer as Profile) || null);
          setPhase('incoming');
          break;
        }

        case 'call:accepted': {
          const acceptedId = event.call_id as string;
          setCallId(acceptedId);
          setPhase('connecting');
          try {
            const pc = ensurePeerConnection(acceptedId);
            const offer = await pc.createOffer();
            chatSocket.send({
              type: 'webrtc:offer',
              call_id: acceptedId,
              sdp: offer,
            });
          } catch {
            chatSocket.send({ type: 'call:hangup', call_id: acceptedId });
            resetCallState('Microphone permission denied');
          }
          break;
        }

        case 'webrtc:offer': {
          const offerCallId = event.call_id as string;
          const sdp = event.sdp as RTCSessionDescriptionInit;
          if (!sdp) break;
          setPhase('connecting');
          try {
            const pc = ensurePeerConnection(offerCallId);
            const answer = await pc.handleOfferAndCreateAnswer(sdp);
            chatSocket.send({
              type: 'webrtc:answer',
              call_id: offerCallId,
              sdp: answer,
            });
          } catch {
            chatSocket.send({ type: 'call:hangup', call_id: offerCallId });
            resetCallState('Could not access microphone');
          }
          break;
        }

        case 'webrtc:answer': {
          const sdp = event.sdp as RTCSessionDescriptionInit;
          if (!sdp || !peerConnRef.current) break;
          await peerConnRef.current.handleAnswer(sdp);
          break;
        }

        case 'webrtc:ice-candidate': {
          const candidate = event.candidate as RTCIceCandidateInit;
          if (!candidate || !peerConnRef.current) break;
          await peerConnRef.current.addIceCandidate(candidate);
          break;
        }

        case 'call:ended': {
          const status = event.status as string;
          const label =
            status === 'rejected'
              ? 'Call declined'
              : status === 'missed'
              ? 'Call missed'
              : status === 'busy'
              ? 'User is busy'
              : 'Call ended';
          resetCallState(label);
          break;
        }

        case 'call:busy':
          resetCallState('User is currently on another call');
          break;

        case 'call:unavailable':
          resetCallState('User is offline right now');
          break;

        case 'call:error':
          resetCallState((event.message as string) || 'Call error');
          break;
      }
    });

    return () => {
      unsubscribe();
      stopTimer();
    };
  }, [ensurePeerConnection, resetCallState, stopTimer]);

  const startAudioCall = useCallback(
    (conversationId: string, peerProfile: Profile) => {
      if (phase !== 'idle') return;
      setPeer(peerProfile);
      setPhase('outgoing');
      const sent = chatSocket.send({
        type: 'call:invite',
        conversation_id: conversationId,
        callee_id: peerProfile.id,
      });
      if (!sent) {
        resetCallState('Not connected to signaling server');
      }
    },
    [phase, resetCallState]
  );

  const acceptCall = useCallback(async () => {
    const id = callIdRef.current;
    if (!id) return;
    setPhase('connecting');
    try {
      const pc = ensurePeerConnection(id);
      await pc.init();
      chatSocket.send({ type: 'call:accept', call_id: id });
    } catch {
      chatSocket.send({ type: 'call:reject', call_id: id });
      resetCallState('Microphone permission is required for audio calls');
    }
  }, [ensurePeerConnection, resetCallState]);

  const rejectCall = useCallback(() => {
    const id = callIdRef.current;
    if (id) {
      chatSocket.send({ type: 'call:reject', call_id: id });
    }
    resetCallState();
  }, [resetCallState]);

  const hangUp = useCallback(() => {
    const id = callIdRef.current;
    if (id) {
      chatSocket.send({
        type: phase === 'outgoing' ? 'call:cancel' : 'call:hangup',
        call_id: id,
      });
    }
    resetCallState();
  }, [phase, resetCallState]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      peerConnRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const clearStatus = useCallback(() => setStatusMessage(null), []);

  return (
    <CallContext.Provider
      value={{
        phase,
        callId,
        peer,
        muted,
        elapsedSeconds,
        statusMessage,
        startAudioCall,
        acceptCall,
        rejectCall,
        hangUp,
        toggleMute,
        clearStatus,
      }}
    >
      {children}
      {/* Hidden audio element for remote WebRTC audio track playback */}
      <audio ref={audioRef} autoPlay playsInline className="hidden" />
    </CallContext.Provider>
  );
};

export function useCall() {
  const ctx = useContext(CallContext);
  if (!ctx) throw new Error('useCall must be used inside CallProvider');
  return ctx;
}
