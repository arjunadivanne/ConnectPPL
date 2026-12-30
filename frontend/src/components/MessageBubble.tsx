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
          className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium ${
            isMissed
              ? 'border-rose-500/25 bg-rose-500/10 text-rose-300'
              : 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300'
          }`}
        >
          {isMissed ? (
            <PhoneMissed className="h-3.5 w-3.5" />
          ) : (
            <PhoneCall className="h-3.5 w-3.5" />
          )}
          <span>{message.content}</span>
          <span className="text-[10px] opacity-70">{formatTime(message.created_at)}</span>
        </div>
      </div>
    );
  }

  const isDeleted = Boolean(message.deleted_at);

  return (
    <div className={`group flex w-full ${isMine ? 'justify-end' : 'justify-start'}`}>
      <div className={`flex max-w-[75%] flex-col ${isMine ? 'items-end' : 'items-start'}`}>
        {showSenderName && !isMine && message.sender && (
          <span className="mb-1 ml-1 text-[11px] font-medium text-indigo-300">
            {message.sender.display_name}
          </span>
        )}
        <div className="flex items-center gap-2">
          {isMine && !isDeleted && (
            <button
              type="button"
              onClick={() => onDelete(message.id)}
              title="Delete message"
              className="rounded-lg p-1 text-slate-500 opacity-0 transition hover:bg-white/5 hover:text-rose-400 group-hover:opacity-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
          <div
            className={`rounded-2xl px-3.5 py-2 text-sm leading-relaxed shadow-sm ${
              isDeleted
                ? 'border border-white/10 bg-slate-800/40 italic text-slate-400'
                : isMine
                ? 'rounded-br-md bg-indigo-600 text-white'
                : 'rounded-bl-md border border-white/5 bg-slate-800 text-slate-100'
            }`}
          >
            <p className="whitespace-pre-wrap break-words">{message.content}</p>
          </div>
        </div>
        <span className="mt-1 px-1 text-[10px] text-slate-500">
          {formatTime(message.created_at)}
        </span>
      </div>
    </div>
  );
};
