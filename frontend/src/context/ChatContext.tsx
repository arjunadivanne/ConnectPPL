import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { chatSocket } from '../lib/ws';
import type { Conversation, Message, WSEvent } from '../types';
import { useAuth } from './AuthContext';

interface ChatContextValue {
  conversations: Conversation[];
  activeConversationId: string | null;
  activeConversation: Conversation | null;
  messages: Message[];
  typingUsers: Record<string, string[]>; // conversation_id -> user_ids
  wsConnected: boolean;
  loadingConversations: boolean;
  loadingMessages: boolean;
  selectConversation: (id: string) => void;
  refreshConversations: () => Promise<void>;
  sendMessage: (content: string, replyToId?: string | null) => Promise<void>;
  deleteMessage: (messageId: string) => Promise<void>;
  startDirectChat: (peerUserId: string) => Promise<Conversation>;
  startGroupChat: (title: string, memberIds: string[]) => Promise<Conversation>;
  emitTyping: (isTyping: boolean) => void;
}

const ChatContext = createContext<ChatContextValue | null>(null);

export const ChatProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token, profile } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messagesByConv, setMessagesByConv] = useState<Record<string, Message[]>>({});
  const [typingUsers, setTypingUsers] = useState<Record<string, string[]>>({});
  const [wsConnected, setWsConnected] = useState(false);
  const [loadingConversations, setLoadingConversations] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const activeIdRef = useRef<string | null>(null);
  activeIdRef.current = activeConversationId;

  const myId = profile?.id ?? null;

  const refreshConversations = useCallback(async () => {
    if (!token) return;
    setLoadingConversations(true);
    try {
      const list = await api.listConversations(token);
      setConversations(list);
    } finally {
      setLoadingConversations(false);
    }
  }, [token]);

  useEffect(() => {
    if (!token) {
      chatSocket.disconnect();
      setConversations([]);
      setMessagesByConv({});
      setActiveConversationId(null);
      setWsConnected(false);
      return;
    }

    refreshConversations();
    chatSocket.connect(token);

    const unsubscribe = chatSocket.subscribe((event: WSEvent) => {
      switch (event.type) {
        case 'ws:connected':
        case 'ws:ready': {
          setWsConnected(true);
          const onlineIds = new Set((event.online_users as string[] | undefined) || []);
          if (onlineIds.size > 0) {
            setConversations((prev) =>
              prev.map((c) => ({
                ...c,
                members: c.members.map((m) => ({
                  ...m,
                  is_online: onlineIds.has(m.id) ? true : m.is_online,
                })),
              }))
            );
          }
          break;
        }
        case 'ws:disconnected':
          setWsConnected(false);
          break;

        case 'presence:update': {
          const userId = event.user_id as string;
          const isOnline = Boolean(event.is_online);
          setConversations((prev) =>
            prev.map((c) => ({
              ...c,
              members: c.members.map((m) =>
                m.id === userId ? { ...m, is_online: isOnline } : m
              ),
            }))
          );
          break;
        }

        case 'conversation:created': {
          const conv = event.conversation as Conversation;
          setConversations((prev) => {
            if (prev.some((c) => c.id === conv.id)) return prev;
            return [conv, ...prev];
          });
          break;
        }

        case 'message:new': {
          const msg = event.message as Message;
          const convId = msg.conversation_id;
          setMessagesByConv((prev) => {
            const existing = prev[convId] || [];
            if (existing.some((m) => m.id === msg.id)) return prev;
            return { ...prev, [convId]: [...existing, msg] };
          });
          setConversations((prev) => {
            const next = prev.map((c) => {
              if (c.id !== convId) return c;
              const isActive = activeIdRef.current === convId;
              const isMine = msg.sender_id === myId;
              return {
                ...c,
                last_message: msg,
                updated_at: msg.created_at,
                unread_count: !isActive && !isMine ? c.unread_count + 1 : 0,
              };
            });
            next.sort((a, b) => {
              const ta = a.last_message?.created_at || a.updated_at || '';
              const tb = b.last_message?.created_at || b.updated_at || '';
              return tb.localeCompare(ta);
            });
            return next;
          });
          if (activeIdRef.current === convId && msg.sender_id !== myId && token) {
            api.markConversationRead(token, convId).catch(() => {});
          }
          break;
        }

        case 'message:deleted': {
          const convId = event.conversation_id as string;
          const messageId = event.message_id as string;
          const deletedAt = event.deleted_at as string;
          setMessagesByConv((prev) => {
            const existing = prev[convId];
            if (!existing) return prev;
            return {
              ...prev,
              [convId]: existing.map((m) =>
                m.id === messageId
                  ? { ...m, deleted_at: deletedAt, content: 'This message was deleted' }
                  : m
              ),
            };
          });
          setConversations((prev) =>
            prev.map((c) =>
              c.id === convId && c.last_message?.id === messageId
                ? {
                    ...c,
                    last_message: {
                      ...c.last_message,
                      deleted_at: deletedAt,
                      content: 'This message was deleted',
                    },
                  }
                : c
            )
          );
          break;
        }

        case 'typing:start': {
          const convId = event.conversation_id as string;
          const userId = event.user_id as string;
          setTypingUsers((prev) => {
            const list = prev[convId] || [];
            if (list.includes(userId)) return prev;
            return { ...prev, [convId]: [...list, userId] };
          });
          break;
        }

        case 'typing:stop': {
          const convId = event.conversation_id as string;
          const userId = event.user_id as string;
          setTypingUsers((prev) => {
            const list = prev[convId] || [];
            if (!list.includes(userId)) return prev;
            return { ...prev, [convId]: list.filter((id) => id !== userId) };
          });
          break;
        }
      }
    });

    return () => {
      unsubscribe();
    };
  }, [token, myId, refreshConversations]);

  const selectConversation = useCallback(
    (id: string) => {
      setActiveConversationId(id);
      setConversations((prev) =>
        prev.map((c) => (c.id === id ? { ...c, unread_count: 0 } : c))
      );
      if (!token) return;
      api.markConversationRead(token, id).catch(() => {});

      setLoadingMessages(true);
      api
        .listMessages(token, id)
        .then((msgs) => {
          setMessagesByConv((prev) => ({ ...prev, [id]: msgs }));
        })
        .finally(() => setLoadingMessages(false));
    },
    [token]
  );

  const sendMessage = useCallback(
    async (content: string, replyToId?: string | null) => {
      if (!token || !activeConversationId) return;
      const msg = await api.sendMessage(token, activeConversationId, content, replyToId);
      setMessagesByConv((prev) => {
        const list = prev[activeConversationId] || [];
        if (list.some((m) => m.id === msg.id)) return prev;
        return { ...prev, [activeConversationId]: [...list, msg] };
      });
    },
    [token, activeConversationId]
  );

  const deleteMessage = useCallback(
    async (messageId: string) => {
      if (!token) return;
      await api.deleteMessage(token, messageId);
    },
    [token]
  );

  const startDirectChat = useCallback(
    async (peerUserId: string) => {
      if (!token) throw new Error('Not authenticated');
      const conv = await api.createDirectConversation(token, peerUserId);
      setConversations((prev) =>
        prev.some((c) => c.id === conv.id) ? prev : [conv, ...prev]
      );
      selectConversation(conv.id);
      return conv;
    },
    [token, selectConversation]
  );

  const startGroupChat = useCallback(
    async (title: string, memberIds: string[]) => {
      if (!token) throw new Error('Not authenticated');
      const conv = await api.createGroupConversation(token, title, memberIds);
      setConversations((prev) =>
        prev.some((c) => c.id === conv.id) ? prev : [conv, ...prev]
      );
      selectConversation(conv.id);
      return conv;
    },
    [token, selectConversation]
  );

  const emitTyping = useCallback(
    (isTyping: boolean) => {
      if (!activeConversationId) return;
      chatSocket.send({
        type: isTyping ? 'typing:start' : 'typing:stop',
        conversation_id: activeConversationId,
      });
    },
    [activeConversationId]
  );

  const activeConversation =
    conversations.find((c) => c.id === activeConversationId) || null;
  const messages = activeConversationId ? messagesByConv[activeConversationId] || [] : [];

  return (
    <ChatContext.Provider
      value={{
        conversations,
        activeConversationId,
        activeConversation,
        messages,
        typingUsers,
        wsConnected,
        loadingConversations,
        loadingMessages,
        selectConversation,
        refreshConversations,
        sendMessage,
        deleteMessage,
        startDirectChat,
        startGroupChat,
        emitTyping,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
};

export function useChat() {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error('useChat must be used inside ChatProvider');
  return ctx;
}
