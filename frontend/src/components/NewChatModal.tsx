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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-slate-900 p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-white">
            {isGroup ? 'New Group Chat' : 'New Conversation'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 flex gap-2 rounded-xl bg-slate-950/80 p-1">
          <button
            type="button"
            onClick={() => setIsGroup(false)}
            className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition ${
              !isGroup ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Direct Message
          </button>
          <button
            type="button"
            onClick={() => setIsGroup(true)}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
              isGroup ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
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
            placeholder="Group name (e.g., Weekend Crew)"
            className="mt-3 w-full rounded-xl border border-white/10 bg-slate-950/70 px-3.5 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-indigo-500"
          />
        )}

        <div className="relative mt-3">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search people by name or username…"
            className="w-full rounded-xl border border-white/10 bg-slate-950/70 py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 outline-none focus:border-indigo-500"
          />
        </div>

        {error && (
          <p className="mt-2.5 text-xs text-rose-400">{error}</p>
        )}

        <div className="mt-3 max-h-64 space-y-1 overflow-y-auto pr-1">
          {loading ? (
            <p className="py-8 text-center text-xs text-slate-500">Searching…</p>
          ) : users.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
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
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition ${
                    selected ? 'bg-indigo-600/20 ring-1 ring-indigo-500/40' : 'hover:bg-white/5'
                  }`}
                >
                  <Avatar
                    name={u.display_name}
                    src={u.avatar_url}
                    isOnline={u.is_online}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-white">
                      {u.display_name}
                    </p>
                    <p className="truncate text-xs text-slate-400">@{u.username}</p>
                  </div>
                  {isGroup && selected && (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-500 text-white">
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
            className="mt-4 w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
          >
            Create Group ({selectedIds.length} selected)
          </button>
        )}
      </div>
    </div>
  );
};
