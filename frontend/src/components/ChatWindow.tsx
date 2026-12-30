import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Phone, Send } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCall } from '../context/CallContext';
import { useChat } from '../context/ChatContext';
import { Avatar } from './Avatar';
import { MessageBubble } from './MessageBubble';
import { getConversationDisplay } from './Sidebar';

interface ChatWindowProps {
  onBackMobile: () => void;
}

export const ChatWindow: React.FC<ChatWindowProps> = ({ onBackMobile }) => {
  const { profile } = useAuth();
  const {
    activeConversation,
    messages,
    typingUsers,
    loadingMessages,
    sendMessage,
    deleteMessage,
    emitTyping,
  } = useChat();
  const { startAudioCall, phase: callPhase } = useCall();

  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const isTypingRef = useRef(false);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activeConversation?.id]);

  useEffect(() => {
    return () => {
      if (typingTimerRef.current !== null) {
        window.clearTimeout(typingTimerRef.current);
      }
      if (isTypingRef.current) {
        emitTyping(false);
      }
    };
  }, [activeConversation?.id, emitTyping]);

  if (!activeConversation) {
    return (
      <main className="hidden h-full flex-1 flex-col items-center justify-center bg-[#0c0000] p-8 text-center md:flex">
        <div className="mb-5 h-5 w-12 bg-[#ff1a14]" />
        <h2 className="font-workbench dr-glow-red text-3xl uppercase tracking-wider">
          SELECT CHANNEL →
        </h2>
        <p className="mt-3 max-w-sm font-mono-ui text-xs leading-relaxed text-[#ff6b66]">
          Choose a conversation from the left rail or click [+] to open a direct message or group channel.
        </p>
      </main>
    );
  }

  const { name, avatar, isOnline, peer } = getConversationDisplay(
    activeConversation,
    profile?.id
  );
  const activeTyping = (typingUsers[activeConversation.id] || []).filter(
    (uid) => uid !== profile?.id
  );

  const handleDraftChange = (value: string) => {
    setDraft(value);
    if (!isTypingRef.current && value.trim()) {
      isTypingRef.current = true;
      emitTyping(true);
    }
    if (typingTimerRef.current !== null) {
      window.clearTimeout(typingTimerRef.current);
    }
    typingTimerRef.current = window.setTimeout(() => {
      if (isTypingRef.current) {
        isTypingRef.current = false;
        emitTyping(false);
      }
    }, 1500);
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const content = draft.trim();
    if (!content || sending) return;
    setSending(true);
    setDraft('');
    if (isTypingRef.current) {
      isTypingRef.current = false;
      emitTyping(false);
    }
    try {
      await sendMessage(content);
    } catch {
      setDraft(content);
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <main className="flex h-full flex-1 flex-col bg-[#0c0000]">
      {/* Header */}
      <header className="flex items-center justify-between border-b-2 border-[#ff1a14] bg-[#140202] px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onBackMobile}
            className="border border-[#ff1a14] p-1.5 text-[#ff1a14] hover:bg-[#ff1a14] hover:text-[#0a0000] md:hidden"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <Avatar
            name={name}
            src={avatar}
            isOnline={isOnline}
            isGroup={activeConversation.is_group}
            size="md"
          />
          <div className="min-w-0">
            <h2 className="truncate font-mono-ui text-sm font-bold uppercase text-white">
              {name}
            </h2>
            <p className="truncate font-mono-ui text-[10px] uppercase tracking-wider text-[#ff1a14]">
              {activeTyping.length > 0
                ? 'TYPING…'
                : activeConversation.is_group
                ? `${activeConversation.members.length} MEMBERS`
                : isOnline
                ? 'ONLINE'
                : 'OFFLINE'}
            </p>
          </div>
        </div>

        {/* Audio Call Button (1:1 DMs) */}
        {!activeConversation.is_group && peer && (
          <button
            type="button"
            disabled={callPhase !== 'idle'}
            onClick={() => startAudioCall(activeConversation.id, peer)}
            title="Start audio call"
            className="inline-flex items-center gap-2 bg-[#ff1a14] px-4 py-2 font-mono-ui text-xs font-bold uppercase tracking-wider text-[#0a0000] transition hover:bg-[#ff3b35] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Phone className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">AUDIO CALL</span>
          </button>
        )}
      </header>

      {/* Message Feed */}
      <div className="flex-1 overflow-y-auto px-4 py-5">
        {loadingMessages && messages.length === 0 ? (
          <div className="flex h-full items-center justify-center font-mono-ui text-xs uppercase text-[#ff6b66]">
            Loading messages…
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="mb-3 h-3 w-8 bg-[#ff1a14]" />
            <p className="font-mono-ui text-xs font-bold uppercase text-[#ff1a14]">
              Empty channel
            </p>
            <p className="mt-1 font-mono-ui text-[11px] text-[#ff6b66]">
              Send the first transmission below.
            </p>
          </div>
        ) : (
          <div className="mx-auto flex max-w-3xl flex-col gap-3">
            {messages.map((msg) => (
              <MessageBubble
                key={msg.id}
                message={msg}
                isMine={msg.sender_id === profile?.id}
                showSenderName={activeConversation.is_group}
                onDelete={deleteMessage}
              />
            ))}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSend}
        className="border-t-2 border-[#ff1a14] bg-[#140202] px-4 py-3"
      >
        <div className="mx-auto flex max-w-3xl items-end gap-2.5">
          <textarea
            rows={1}
            value={draft}
            onChange={(e) => handleDraftChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={`TRANSMIT TO ${name.toUpperCase()}…`}
            className="max-h-32 flex-1 resize-none border border-[#ff1a14]/70 bg-[#0c0000] px-4 py-2.5 font-mono-ui text-sm text-white placeholder-[#ff1a14]/45 outline-none focus:border-[#ff1a14]"
          />
          <button
            type="submit"
            disabled={!draft.trim() || sending}
            className="inline-flex h-10 w-12 shrink-0 items-center justify-center bg-[#ff1a14] text-[#0a0000] transition hover:bg-[#ff3b35] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </form>
    </main>
  );
};
