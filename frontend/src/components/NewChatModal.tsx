import React, { useEffect, useState } from 'react';
import { Check, Search, Users, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useChat } from '../context/ChatContext';
import { api } from '../lib/api';
import type { Profile } from '../types';
import { Avatar } from './Avatar';

interface NewChatModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}

export const NewChatModal: React.FC<NewChatModalProps> = ({
  open,
  onClose,
  onCreated,
}) => {
  const { token } = useAuth();
  const { startDirectChat, startGroupChat } = useChat();

  const [isGroup, setIsGroup] = useState(false);
  const [groupTitle, setGroupTitle] = useState('');
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<Profile[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !token) return;
    let active = true;
    setLoading(true);
    const timer = window.setTimeout(() => {
      api
        .searchUsers(token, query)
        .then((res) => {
          if (active) setUsers(res);
        })
        .catch(() => {
          if (active) setUsers([]);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 200);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [open, token, query]);

  if (!open) return null;

  const toggleMember = (uid: string) => {
    setSelectedIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const handleSelectDirect = async (uid: string) => {
    setError(null);
    try {
      await startDirectChat(uid);
      onCreated();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start chat');
    }
  };

  const handleCreateGroup = async () => {
    setError(null);
    if (!groupTitle.trim()) {
      setError('Enter a group name.');
      return;
    }
    if (selectedIds.length === 0) {
      setError('Select at least one member.');
      return;
    }
    try {
      await startGroupChat(groupTitle.trim(), selectedIds);
      setGroupTitle('');
      setSelectedIds([]);
      setIsGroup(false);
      onCreated();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create group');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md border-2 border-[#ff1a14] bg-[#0c0000] p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#ff1a14]/40 pb-3">
          <h3 className="font-workbench dr-glow-red text-xl uppercase tracking-wider">
            {isGroup ? 'NEW GROUP →' : 'NEW CHAT →'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="border border-[#ff1a14]/60 p-1 text-[#ff1a14] hover:bg-[#ff1a14] hover:text-[#0a0000]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex border border-[#ff1a14]">
          <button
            type="button"
            onClick={() => setIsGroup(false)}
            className={`flex-1 py-2 font-mono-ui text-xs font-bold uppercase transition ${
              !isGroup ? 'bg-[#ff1a14] text-[#0a0000]' : 'text-[#ff1a14] hover:bg-[#1a0303]'
            }`}
          >
            Direct DM
          </button>
          <button
            type="button"
            onClick={() => setIsGroup(true)}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 border-l border-[#ff1a14] py-2 font-mono-ui text-xs font-bold uppercase transition ${
              isGroup ? 'bg-[#ff1a14] text-[#0a0000]' : 'text-[#ff1a14] hover:bg-[#1a0303]'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Group Chat
          </button>
        </div>

        {isGroup && (
          <input
            type="text"
            value={groupTitle}
            onChange={(e) => setGroupTitle(e.target.value)}
            placeholder="GROUP NAME…"
            className="mt-3 w-full border border-[#ff1a14]/70 bg-[#140202] px-3.5 py-2 font-mono-ui text-xs text-white placeholder-[#ff1a14]/45 outline-none focus:border-[#ff1a14]"
          />
        )}

        <div className="relative mt-3">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#ff1a14]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="SEARCH USERS…"
            className="w-full border border-[#ff1a14]/70 bg-[#140202] py-2 pl-9 pr-3 font-mono-ui text-xs text-white placeholder-[#ff1a14]/45 outline-none focus:border-[#ff1a14]"
          />
        </div>

        {error && (
          <p className="mt-2.5 font-mono-ui text-xs text-[#ffd0ce]">ERROR: {error}</p>
        )}

        <div className="mt-3 max-h-64 space-y-1 overflow-y-auto pr-1">
          {loading ? (
            <p className="py-8 text-center font-mono-ui text-xs uppercase text-[#ff6b66]">
              Searching…
            </p>
          ) : users.length === 0 ? (
            <p className="py-8 text-center font-mono-ui text-xs uppercase text-[#ff6b66]">
              No other users found.
            </p>
          ) : (
            users.map((u) => {
              const selected = selectedIds.includes(u.id);
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() =>
                    isGroup ? toggleMember(u.id) : handleSelectDirect(u.id)
                  }
                  className={`flex w-full items-center gap-3 border px-3 py-2 text-left transition ${
                    selected
                      ? 'border-[#ff1a14] bg-[#ff1a14] text-[#0a0000]'
                      : 'border-[#ff1a14]/25 bg-[#140202] text-white hover:border-[#ff1a14]'
                  }`}
                >
                  <Avatar
                    name={u.display_name}
                    src={u.avatar_url}
                    isOnline={u.is_online}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-mono-ui text-xs font-bold uppercase">
                      {u.display_name}
                    </p>
                    <p
                      className={`truncate font-mono-ui text-[10px] ${
                        selected ? 'text-[#0a0000]/80' : 'text-[#ff1a14]'
                      }`}
                    >
                      @{u.username}
                    </p>
                  </div>
                  {isGroup && selected && (
                    <span className="flex h-5 w-5 items-center justify-center bg-[#0a0000] text-[#ff1a14]">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>

        {isGroup && (
          <button
            type="button"
            onClick={handleCreateGroup}
            className="mt-4 w-full bg-[#ff1a14] py-2.5 font-mono-ui text-xs font-bold uppercase tracking-widest text-[#0a0000] transition hover:bg-[#ff3b35]"
          >
            Create Group ({selectedIds.length} selected) →
          </button>
        )}
      </div>
    </div>
  );
};
