import React, { useMemo, useState } from 'react';
import { LogOut, Plus, Search, Settings, Wifi, WifiOff, MessageSquare } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useChat } from '../context/ChatContext';
import type { Conversation, Profile } from '../types';
import { Avatar } from './Avatar';

interface SidebarProps {
  onOpenNewChat: () => void;
  onOpenProfile: () => void;
}

export function getConversationDisplay(conv: Conversation, myId: string | undefined) {
  if (conv.is_group) {
    return {
      name: conv.title || 'Group Chat',
      avatar: conv.avatar_url,
      isOnline: false,
      peer: null as Profile | null,
    };
  }
  const peer = conv.members.find((m) => m.id !== myId) || conv.members[0] || null;
  return {
    name: peer?.display_name || 'Unknown User',
    avatar: peer?.avatar_url || null,
    isOnline: Boolean(peer?.is_online),
    peer,
  };
}

function formatShortTime(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();
  if (isToday) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export const Sidebar: React.FC<SidebarProps> = ({ onOpenNewChat, onOpenProfile }) => {
  const { profile, signOut } = useAuth();
  const {
    conversations,
    activeConversationId,
    selectConversation,
    wsConnected,
    loadingConversations,
  } = useChat();
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((conv) => {
      const { name } = getConversationDisplay(conv, profile?.id);
      return name.toLowerCase().includes(q);
    });
  }, [conversations, search, profile?.id]);

  return (
    <aside className="flex h-full w-full flex-col border-r border-white/10 bg-slate-900/95 md:w-80 lg:w-96">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/20">
            <MessageSquare className="h-4.5 w-4.5" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-wide text-white">CHATJO</h1>
            <div className="flex items-center gap-1 text-[11px] text-slate-400">
              {wsConnected ? (
                <>
                  <Wifi className="h-3 w-3 text-emerald-400" />
                  <span className="text-emerald-400">Live</span>
                </>
              ) : (
                <>
                  <WifiOff className="h-3 w-3 text-amber-400" />
                  <span>Connecting…</span>
                </>
              )}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenNewChat}
          title="New conversation"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white transition hover:bg-indigo-500"
        >
          <Plus className="h-4.5 w-4.5" />
        </button>
      </div>

      {/* Search */}
      <div className="p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search conversations…"
            className="w-full rounded-xl border border-white/10 bg-slate-950/70 py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 outline-none focus:border-indigo-500"
          />
        </div>
      </div>

      {/* Conversations List */}
      <div className="flex-1 overflow-y-auto px-2 pb-2">
        {loadingConversations && conversations.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            Loading conversations…
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <p className="text-sm font-medium text-slate-300">No chats yet</p>
            <p className="mt-1 text-xs text-slate-500">
              Click the + button above to start a DM or create a group chat.
            </p>
          </div>
        ) : (
          <div className="space-y-1">
            {filtered.map((conv) => {
              const { name, avatar, isOnline } = getConversationDisplay(conv, profile?.id);
              const isActive = conv.id === activeConversationId;
              const lastMsg = conv.last_message;
              const preview = lastMsg
                ? lastMsg.deleted_at
                  ? 'Message deleted'
                  : lastMsg.content
                : 'No messages yet';

              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => selectConversation(conv.id)}
                  className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition ${
                    isActive
                      ? 'bg-indigo-600/20 ring-1 ring-indigo-500/40'
                      : 'hover:bg-white/5'
                  }`}
                >
                  <Avatar
                    name={name}
                    src={avatar}
                    isOnline={isOnline}
                    isGroup={conv.is_group}
                    size="md"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-white">
                        {name}
                      </span>
                      <span className="shrink-0 text-[11px] text-slate-500">
                        {formatShortTime(lastMsg?.created_at || conv.updated_at)}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-between gap-2">
                      <span className="truncate text-xs text-slate-400">{preview}</span>
                      {conv.unread_count > 0 && (
                        <span className="inline-flex h-5 min-w-[1.25rem] shrink-0 items-center justify-center rounded-full bg-indigo-500 px-1.5 text-[10px] font-bold text-white">
                          {conv.unread_count}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* User Footer */}
      {profile && (
        <div className="flex items-center justify-between gap-2 border-t border-white/10 bg-slate-950/60 px-3 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <Avatar
              name={profile.display_name}
              src={profile.avatar_url}
              isOnline={wsConnected}
              size="sm"
            />
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white">
                {profile.display_name}
              </p>
              <p className="truncate text-[11px] text-slate-400">@{profile.username}</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onOpenProfile}
              title="Edit profile"
              className="rounded-lg p-2 text-slate-400 transition hover:bg-white/5 hover:text-white"
            >
              <Settings className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={signOut}
              title="Sign out"
              className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-400"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </aside>
  );
};
