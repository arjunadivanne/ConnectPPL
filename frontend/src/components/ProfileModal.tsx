import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { Avatar } from './Avatar';

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({ open, onClose }) => {
  const { token, profile, setProfile } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (profile && open) {
      setDisplayName(profile.display_name);
      setUsername(profile.username);
      setBio(profile.bio || '');
      setError(null);
    }
  }, [profile, open]);

  if (!open || !profile) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await api.updateMe(token, {
        display_name: displayName.trim(),
        username: username.trim().toLowerCase(),
        bio: bio.trim(),
      });
      setProfile(updated);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md border-2 border-[#ff1a14] bg-[#0c0000] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#ff1a14]/40 pb-3">
          <h3 className="font-workbench dr-glow-red text-xl uppercase tracking-wider">
            EDIT PROFILE →
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="border border-[#ff1a14]/60 p-1 text-[#ff1a14] hover:bg-[#ff1a14] hover:text-[#0a0000]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 flex justify-center">
          <Avatar name={displayName || profile.display_name} src={profile.avatar_url} size="xl" />
        </div>

        <form onSubmit={handleSave} className="mt-5 space-y-4">
          {error && (
            <div className="border border-[#ff1a14] bg-[#ff1a14]/15 px-3 py-2 font-mono-ui text-xs text-[#ffd0ce]">
              ERROR: {error}
            </div>
          )}

          <div>
            <label className="mb-1 block font-mono-ui text-[11px] font-bold uppercase text-[#ff1a14]">
              Display Name
            </label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full border border-[#ff1a14]/70 bg-[#140202] px-3.5 py-2 font-mono-ui text-sm text-white outline-none focus:border-[#ff1a14]"
            />
          </div>

          <div>
            <label className="mb-1 block font-mono-ui text-[11px] font-bold uppercase text-[#ff1a14]">
              Username
            </label>
            <input
              type="text"
              required
              pattern="[a-zA-Z0-9_]{3,30}"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full border border-[#ff1a14]/70 bg-[#140202] px-3.5 py-2 font-mono-ui text-sm text-white outline-none focus:border-[#ff1a14]"
            />
          </div>

          <div>
            <label className="mb-1 block font-mono-ui text-[11px] font-bold uppercase text-[#ff1a14]">
              Bio
            </label>
            <textarea
              rows={2}
              maxLength={300}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="STATUS / BIO…"
              className="w-full resize-none border border-[#ff1a14]/70 bg-[#140202] px-3.5 py-2 font-mono-ui text-sm text-white placeholder-[#ff1a14]/45 outline-none focus:border-[#ff1a14]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="border border-[#ff1a14]/60 px-4 py-2 font-mono-ui text-xs font-bold uppercase text-[#ff1a14] hover:bg-[#1a0303]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="bg-[#ff1a14] px-5 py-2 font-mono-ui text-xs font-bold uppercase text-[#0a0000] transition hover:bg-[#ff3b35] disabled:opacity-50"
            >
              {saving ? 'SAVING…' : 'SAVE →'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
