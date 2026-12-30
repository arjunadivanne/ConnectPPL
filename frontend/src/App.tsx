import React, { useState } from 'react';
import { AuthPage } from './components/AuthPage';
import { CallOverlay } from './components/CallOverlay';
import { ChatWindow } from './components/ChatWindow';
import { LandingPage } from './components/LandingPage';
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
    <div className="flex h-screen w-full overflow-hidden bg-[#0c0000] text-[#ff1a14]">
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
  const [view, setView] = useState<'landing' | 'auth'>('landing');
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');

  if (loading) {
    return (
      <div className="flex h-screen w-full flex-col items-center justify-center gap-4 bg-[#0c0000] text-[#ff1a14]">
        <div className="font-sixtyfour text-2xl uppercase">CHATJO</div>
        <div className="font-mono-ui text-xs uppercase tracking-widest animate-dr-blink">
          Initializing darkroom…
        </div>
      </div>
    );
  }

  if (!token || !profile) {
    if (view === 'landing') {
      return (
        <LandingPage
          onEnterAuth={(mode) => {
            setAuthMode(mode);
            setView('auth');
          }}
        />
      );
    }
    return (
      <AuthPage
        initialMode={authMode}
        onBackToLanding={() => setView('landing')}
      />
    );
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
