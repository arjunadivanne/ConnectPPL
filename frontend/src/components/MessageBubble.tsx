import React from 'react';
import { PhoneCall, PhoneMissed, Trash2 } from 'lucide-react';
import type { Message } from '../types';

interface MessageBubbleProps {
  message: Message;
  isMine: boolean;
  showSenderName: boolean;
  onDelete: (id: string) => void;
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({
  message,
  isMine,
  showSenderName,
  onDelete,
}) => {
  if (message.message_type === 'call_log') {
    const isMissed =
      message.content.toLowerCase().includes('missed') ||
      message.content.toLowerCase().includes('declined') ||
      message.content.toLowerCase().includes('busy');
    return (
      <div className="my-2 flex justify-center">
        <div
          className={`inline-flex items-center gap-2 border px-3.5 py-1.5 font-mono-ui text-[11px] font-bold uppercase tracking-wider ${
            isMissed
              ? 'border-[#ff1a14] bg-[#ff1a14]/15 text-[#ff1a14]'
              : 'border-white/50 bg-[#140202] text-white'
          }`}
        >
          {isMissed ? (
            <PhoneMissed className="h-3.5 w-3.5" />
          ) : (
            <PhoneCall className="h-3.5 w-3.5 text-[#ff1a14]" />
          )}
          <span>{message.content}</span>
          <span className="opacity-65">{formatTime(message.created_at)}</span>
        </div>
      </div>
    );
  }

  const isDeleted = Boolean(message.deleted_at);

  return (
    <div className={`group flex w-full ${isMine ? 'justify-end' : 'justify-start'}`}>
      <div className={`flex max-w-[78%] flex-col ${isMine ? 'items-end' : 'items-start'}`}>
        {showSenderName && !isMine && message.sender && (
          <span className="mb-1 font-mono-ui text-[10px] font-bold uppercase text-[#ff1a14]">
            {message.sender.display_name}
          </span>
        )}
        <div className="flex items-center gap-2">
          {isMine && !isDeleted && (
            <button
              type="button"
              onClick={() => onDelete(message.id)}
              title="Delete message"
              className="p-1 text-[#ff1a14]/60 opacity-0 transition hover:text-[#ff1a14] group-hover:opacity-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
          <div
            className={`px-4 py-2.5 text-sm leading-relaxed ${
              isDeleted
                ? 'border border-[#ff1a14]/35 bg-[#140202] font-mono-ui text-xs italic text-[#ff6b66]'
                : isMine
                ? 'bg-[#ff1a14] font-medium text-[#0a0000]'
                : 'border border-[#ff1a14]/70 bg-[#140202] text-[#fff1f0]'
            }`}
          >
            <p className="whitespace-pre-wrap break-words">{message.content}</p>
          </div>
        </div>
        <span className="mt-1 font-mono-ui text-[10px] text-[#ff6b66]/70">
          {formatTime(message.created_at)}
        </span>
      </div>
    </div>
  );
};
