export interface Profile {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  bio: string;
  is_online: boolean;
  last_seen_at: string | null;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string | null;
  content: string;
  message_type: 'text' | 'call_log' | 'system';
  reply_to_id: string | null;
  deleted_at: string | null;
  created_at: string;
  sender?: Profile | null;
}

export interface Conversation {
  id: string;
  is_group: boolean;
  title: string | null;
  avatar_url: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  members: Profile[];
  last_message: Message | null;
  unread_count: number;
}

export interface CallLog {
  id: string;
  conversation_id: string;
  caller_id: string;
  callee_id: string;
  status: 'ringing' | 'active' | 'ended' | 'missed' | 'rejected' | 'busy';
  started_at: string;
  answered_at: string | null;
  ended_at: string | null;
  duration_seconds: number | null;
  caller?: Profile | null;
  callee?: Profile | null;
}

export type CallPhase =
  | 'idle'
  | 'outgoing'
  | 'incoming'
  | 'connecting'
  | 'active';

export interface WSEvent {
  type: string;
  [key: string]: unknown;
}
