import React, { useMemo, useState } from 'react';
import { LogOut, Plus, Search, Settings, Wifi, WifiOff } from 'lucide-react';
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
    <aside className="flex h-full w-full flex-col border-r-2 border-[#ff1a14] bg-[#0c0000] md:w-80 lg:w-96">
      {/* Safelight Red Header */}
      <div className="flex items-center justify-between border-b-2 border-[#0a0000] bg-[#ff1a14] px-4 py-3.5 text-[#0a0000]">
        <div>
          <h1 className="font-sixtyfour text-sm uppercase tracking-wider text-[#0a0000]">
            CHATJO
          </h1>
          <div className="mt-1 flex items-center gap-1.5 font-mono-ui text-[10px] font-bold uppercase tracking-wider">
            {wsConnected ? (
              <>
                <Wifi className="h-3 w-3" />
                <span>LIVE SIGNAL</span>
              </>
            ) : (
              <>
                <WifiOff className="h-3 w-3" />
                <span className="animate-dr-blink">LINKING…</span>
              </>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenNewChat}
          title="New conversation"
          className="inline-flex h-9 w-9 items-center justify-center bg-[#0a0000] text-[#ff1a14] transition hover:bg-[#240303]"
        >
          <Plus className="h-5 w-5" />
        </button>
      </div>

      {/* Search */}
      <div className="border-b border-[#ff1a14]/35 p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#ff1a14]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="SEARCH CHANNELS…"
            className="w-full border border-[#ff1a14]/60 bg-[#140202] py-2 pl-9 pr-3 font-mono-ui text-xs text-white placeholder-[#ff1a14]/45 outline-none focus:border-[#ff1a14]"
          />
        </div>
      </div>

      {/* Conversations List */}
      <div className="flex-1 overflow-y-auto">
        {loadingConversations && conversations.length === 0 ? (
          <div className="py-12 text-center font-mono-ui text-xs uppercase text-[#ff1a14]/60">
            Loading threads…
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <div className="mb-3 h-3 w-8 bg-[#ff1a14]" />
            <p className="font-mono-ui text-xs font-bold uppercase text-[#ff1a14]">
              No chats yet
            </p>
            <p className="mt-2 font-mono-ui text-[11px] text-[#ff6b66]">
              Press [+] above to start a DM or group channel.
            </p>
          </div>
        ) : (
          <div>
            {filtered.map((conv) => {
              const { name, avatar, isOnline } = getConversationDisplay(conv, profile?.id);
              const isActive = conv.id === activeConversationId;
              const lastMsg = conv.last_message;
              const preview = lastMsg
                ? lastMsg.deleted_at
                  ? '[MESSAGE DELETED]'
                  : lastMsg.content
                : 'NO MESSAGES YET';

              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => selectConversation(conv.id)}
                  className={`flex w-full items-center gap-3 border-b border-[#ff1a14]/25 px-3.5 py-3 text-left transition ${
                    isActive
                      ? 'bg-[#ff1a14] text-[#0a0000]'
                      : 'text-[#ff1a14] hover:bg-[#1a0303]'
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
                      <span
                        className={`truncate font-mono-ui text-xs font-bold uppercase ${
                          isActive ? 'text-[#0a0000]' : 'text-white'
                        }`}
                      >
                        {name}
                      </span>
                      <span
                        className={`shrink-0 font-mono-ui text-[10px] ${
                          isActive ? 'text-[#0a0000]/80' : 'text-[#ff6b66]'
                        }`}
                      >
                        {formatShortTime(lastMsg?.created_at || conv.updated_at)}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span
                        className={`truncate font-mono-ui text-[11px] ${
                          isActive ? 'text-[#0a0000]/85' : 'text-[#ff6b66]/80'
                        }`}
                      >
                        {preview}
                      </span>
                      {conv.unread_count > 0 && (
                        <span
                          className={`inline-flex h-5 min-w-[1.25rem] shrink-0 items-center justify-center px-1.5 font-mono-ui text-[10px] font-bold ${
                            isActive
                              ? 'bg-[#0a0000] text-[#ff1a14]'
                              : 'bg-[#ff1a14] text-[#0a0000]'
                          }`}
                        >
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
        <div className="flex items-center justify-between gap-2 border-t-2 border-[#ff1a14] bg-[#140202] px-3 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <Avatar
              name={profile.display_name}
              src={profile.avatar_url}
              isOnline={wsConnected}
              size="sm"
            />
            <div className="min-w-0">
              <p className="truncate font-mono-ui text-xs font-bold uppercase text-white">
                {profile.display_name}
              </p>
              <p className="truncate font-mono-ui text-[10px] text-[#ff1a14]">
                @{profile.username}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onOpenProfile}
              title="Edit profile"
              className="border border-[#ff1a14]/50 p-1.5 text-[#ff1a14] transition hover:bg-[#ff1a14] hover:text-[#0a0000]"
            >
              <Settings className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={signOut}
              title="Sign out"
              className="border border-[#ff1a14]/50 p-1.5 text-[#ff1a14] transition hover:bg-[#ff1a14] hover:text-[#0a0000]"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </aside>
  );
};
