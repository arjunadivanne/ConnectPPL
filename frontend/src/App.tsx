import React, { useState } from 'react';
import { AuthPage } from './components/AuthPage';
import { CallOverlay } from './components/CallOverlay';
import { ChatWindow } from './components/ChatWindow';
import { NewChatModal } from './components/NewChatModal';
import { ProfileModal } from './components/ProfileModal';
import { Sidebar } from './components/Sidebar';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CallProvider } from './context/CallContext';
import { ChatProvider, useChat } from './context/ChatContext';

const ChatWorkspace: React.FC = () => {
  const { activeConversationId } = useChat();
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileShowChat, setMobileShowChat] = useState(false);

  const showChatPanel = mobileShowChat && Boolean(activeConversationId);

  return (
    <div className="flex h-full w-full overflow-hidden bg-slate-950">
      <div className={`${showChatPanel ? 'hidden md:flex' : 'flex'} h-full w-full md:w-auto`}>
        <Sidebar
          onOpenNewChat={() => setNewChatOpen(true)}
          onOpenProfile={() => setProfileOpen(true)}
        />
      </div>

      <div className={`${showChatPanel ? 'flex' : 'hidden md:flex'} h-full flex-1`}>
        <ChatWindow onBackMobile={() => setMobileShowChat(false)} />
      </div>

      <NewChatModal
        open={newChatOpen}
        onClose={() => setNewChatOpen(false)}
        onCreated={() => setMobileShowChat(true)}
      />
      <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} />
      <CallOverlay />
    </div>
  );
};

const AppGate: React.FC = () => {
  const { token, profile, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-slate-950 text-sm text-slate-400">
        Loading CHATJO…
      </div>
    );
  }

  if (!token || !profile) {
    return <AuthPage />;
  }

  return (
    <ChatProvider>
      <CallProvider>
        <ChatWorkspace />
      </CallProvider>
    </ChatProvider>
  );
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <AppGate />
    </AuthProvider>
  );
};

export default App;
