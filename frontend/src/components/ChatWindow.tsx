import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, MessageSquare, Phone, Send } from 'lucide-react';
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
      <main className="hidden h-full flex-1 flex-col items-center justify-center bg-slate-950/80 p-8 text-center md:flex">
        <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-indigo-600/15 text-indigo-400 ring-1 ring-indigo-500/30">
          <MessageSquare className="h-8 w-8" />
        </div>
        <h2 className="mt-5 text-xl font-semibold text-white">Select a conversation</h2>
        <p className="mt-2 max-w-sm text-sm text-slate-400">
          Pick a chat from the sidebar or start a new direct message or group conversation to send messages and place audio calls.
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
    <main className="flex h-full flex-1 flex-col bg-slate-950/90">
      {/* Header */}
      <header className="flex items-center justify-between border-b border-white/10 bg-slate-900/80 px-4 py-3 backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onBackMobile}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white md:hidden"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <Avatar
            name={name}
            src={avatar}
            isOnline={isOnline}
            isGroup={activeConversation.is_group}
            size="md"
          />
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-white">{name}</h2>
            <p className="truncate text-xs text-slate-400">
              {activeTyping.length > 0
                ? 'typing…'
                : activeConversation.is_group
                ? `${activeConversation.members.length} members`
                : isOnline
                ? 'Online'
                : 'Offline'}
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
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Phone className="h-4 w-4" />
            <span className="hidden sm:inline">Audio Call</span>
          </button>
        )}
      </header>

      {/* Message Feed */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        {loadingMessages && messages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-slate-500">
            Loading messages…
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <p className="text-sm font-medium text-slate-300">No messages yet</p>
            <p className="mt-1 text-xs text-slate-500">
              Say hello to start the conversation!
            </p>
          </div>
        ) : (
          <div className="mx-auto flex max-w-3xl flex-col gap-2.5">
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
        className="border-t border-white/10 bg-slate-900/80 px-4 py-3 backdrop-blur-md"
      >
        <div className="mx-auto flex max-w-3xl items-end gap-2.5">
          <textarea
            rows={1}
            value={draft}
            onChange={(e) => handleDraftChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={`Message ${name}…`}
            className="max-h-32 flex-1 resize-none rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          />
          <button
            type="submit"
            disabled={!draft.trim() || sending}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Send className="h-4.5 w-4.5" />
          </button>
        </div>
      </form>
    </main>
  );
};
