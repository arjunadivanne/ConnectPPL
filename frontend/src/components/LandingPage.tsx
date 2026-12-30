import React, { useEffect, useRef } from 'react';

interface LandingPageProps {
  onEnterAuth: (mode: 'signin' | 'signup') => void;
}

/** Animated darkroom black-box signal canvas inspired by the reference glitch block */
const SignalCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let frameId = 0;
    const bars: { x: number; y: number; w: number; h: number; vx: number }[] = [];
    const width = 760;
    const height = 340;
    canvas.width = width;
    canvas.height = height;

    for (let i = 0; i < 18; i += 1) {
      bars.push({
        x: Math.random() * width,
        y: Math.random() * height,
        w: i < 4 ? 14 + Math.random() * 26 : 4 + Math.random() * 12,
        h: i < 4 ? 4 + Math.random() * 8 : 2 + Math.random() * 5,
        vx: (Math.random() - 0.5) * 0.4,
      });
    }

    const render = () => {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, width, height);

      // Subtle darkroom scanlines
      ctx.fillStyle = 'rgba(255, 26, 20, 0.04)';
      for (let y = 0; y < height; y += 6) {
        ctx.fillRect(0, y, width, 1);
      }

      // Scattered sharp red pixel blocks & edge markers
      ctx.fillStyle = '#ff1a14';
      bars.forEach((b) => {
        b.x += b.vx;
        if (b.x > width) b.x = -b.w;
        if (b.x < -b.w) b.x = width;
        ctx.fillRect(Math.round(b.x), Math.round(b.y), Math.round(b.w), Math.round(b.h));
      });

      // Right-edge registration marks
      ctx.fillRect(width - 28, 36, 22, 10);
      ctx.fillRect(width - 26, 152, 20, 4);
      ctx.fillRect(width - 26, 162, 20, 4);

      frameId = window.requestAnimationFrame(render);
    };

    render();
    return () => window.cancelAnimationFrame(frameId);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="h-64 w-full max-w-3xl bg-black sm:h-80"
      aria-label="Darkroom signal visualizer"
    />
  );
};

export const LandingPage: React.FC<LandingPageProps> = ({ onEnterAuth }) => {
  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#0c0000] text-[#ff1a14]">
      {/* ===== BAND 1: SAFELIGHT RED HERO ===== */}
      <section className="relative overflow-hidden bg-[#ff1a14] px-6 py-8 text-[#0a0000] sm:px-14 md:py-12">
        {/* Top bar */}
        <header className="mx-auto flex max-w-6xl items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="inline-block h-4 w-8 bg-[#0a0000]" />
            <span className="font-mono-ui text-xs font-bold uppercase tracking-[0.2em]">
              CHATJO v1.0
            </span>
          </div>
          <nav className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onEnterAuth('signin')}
              className="border-2 border-[#0a0000] px-4 py-1.5 font-mono-ui text-xs font-bold uppercase tracking-wider text-[#0a0000] transition hover:bg-[#0a0000] hover:text-[#ff1a14]"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => onEnterAuth('signup')}
              className="bg-[#0a0000] px-4 py-2 font-mono-ui text-xs font-bold uppercase tracking-wider text-[#ff1a14] transition hover:bg-[#240303]"
            >
              Create Account →
            </button>
          </nav>
        </header>

        {/* Left & Right architectural edge ticks (matching reference) */}
        <div className="pointer-events-none hidden md:block">
          <span className="absolute left-0 top-24 h-2 w-10 bg-[#0a0000]" />
          <span className="absolute left-0 top-64 h-4 w-12 bg-[#0a0000]" />
          <span className="absolute right-0 top-24 h-2 w-10 bg-[#0a0000]" />
          <span className="absolute right-0 top-64 h-4 w-12 bg-[#0a0000]" />
        </div>

        {/* Giant Scanline-Sliced Hero Wordmark */}
        <div className="mx-auto max-w-6xl pb-6 pt-12 sm:pt-16">
          <div className="mb-4 h-7 w-12 bg-[#0a0000]" />
          <h1 className="font-sixtyfour dr-scanline-title select-none text-[clamp(3rem,10vw,8.5rem)] leading-[0.95] uppercase">
            CHAT
            <br />
            ROOM
          </h1>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-6">
            <div className="h-7 w-12 bg-[#0a0000]" />
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onEnterAuth('signup')}
                className="group bg-[#0a0000] px-7 py-3.5 font-mono-ui text-sm font-bold uppercase tracking-widest text-[#ff1a14] transition hover:bg-[#220202]"
              >
                Enter Darkroom <span className="inline-block transition group-hover:translate-x-1">→</span>
              </button>
              <button
                type="button"
                onClick={() => onEnterAuth('signin')}
                className="border-2 border-[#0a0000] px-6 py-3 font-mono-ui text-sm font-bold uppercase tracking-widest text-[#0a0000] transition hover:bg-[#0a0000] hover:text-[#ff1a14]"
              >
                Log In
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ===== BAND 2: OBSIDIAN BLACK MANIFESTO & FEATURE INDEX ===== */}
      <section className="relative bg-[#0c0000] px-6 py-16 text-[#ff1a14] sm:px-14 md:py-24">
        <div className="mx-auto max-w-5xl">
          <div className="mb-6 h-6 w-12 bg-[#ff1a14]" />
          <p className="max-w-3xl text-lg font-semibold uppercase leading-snug tracking-wide text-[#ff1a14] sm:text-2xl">
            CHATJO investigates how direct peer-to-peer audio and real-time messaging
            merge into one zero-noise communication darkroom.
          </p>

          <div className="my-10 h-6 w-12 bg-[#ff1a14]" />

          <div className="space-y-7">
            <button
              type="button"
              onClick={() => onEnterAuth('signup')}
              className="group flex items-center gap-4 text-left transition hover:translate-x-2"
            >
              <span className="font-workbench dr-glow-red text-3xl uppercase tracking-wider sm:text-5xl md:text-6xl">
                REAL-TIME CHAT →
              </span>
            </button>

            <button
              type="button"
              onClick={() => onEnterAuth('signup')}
              className="group flex items-center gap-4 text-left transition hover:translate-x-2"
            >
              <span className="font-workbench dr-glow-red text-3xl uppercase tracking-wider sm:text-5xl md:text-6xl">
                AUDIO CALLS →
              </span>
            </button>

            <button
              type="button"
              onClick={() => onEnterAuth('signup')}
              className="group flex items-center gap-4 text-left transition hover:translate-x-2"
            >
              <span className="font-workbench dr-glow-red text-3xl uppercase tracking-wider sm:text-5xl md:text-6xl">
                GROUP CHANNELS →
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* ===== BAND 3: SAFELIGHT RED EDITORIAL + SIGNAL BLOCK ===== */}
      <section className="relative overflow-hidden bg-[#ff1a14] px-6 py-16 text-[#0a0000] sm:px-14 md:py-24">
        <div className="pointer-events-none hidden md:block">
          <span className="absolute left-0 top-1/2 h-6 w-12 -translate-y-1/2 bg-[#0a0000]" />
          <span className="absolute right-0 top-1/2 h-6 w-12 -translate-y-1/2 bg-[#0a0000]" />
          <span className="absolute right-0 top-20 h-2 w-10 bg-[#0a0000]" />
        </div>

        <div className="mx-auto max-w-5xl">
          <div className="mb-8 h-3.5 w-12 bg-[#0a0000]" />
          <p className="max-w-3xl text-base font-medium leading-relaxed text-[#0a0000] sm:text-xl md:text-2xl">
            Communication has become instant, direct, and increasingly programmable.
            Powered by <strong>React</strong>, <strong>FastAPI WebSockets</strong>,{' '}
            <strong>WebRTC</strong> peer-to-peer audio, and{' '}
            <strong>Supabase Postgres</strong>, CHATJO delivers low-latency text
            threads and encrypted voice calls with typing indicators, live presence,
            and automatic call logs — without clutter or noise.
          </p>

          <div className="mt-8 space-y-2">
            <div className="h-3 w-12 bg-[#0a0000]" />
            <div className="h-1.5 w-12 bg-[#0a0000]" />
          </div>

          <div className="mt-8">
            <SignalCanvas />
            <p className="mt-3 font-mono-ui text-xs italic text-[#0a0000]">
              Live WebRTC Signal Field —{' '}
              <button
                type="button"
                onClick={() => onEnterAuth('signup')}
                className="underline decoration-2 underline-offset-4 hover:opacity-70"
              >
                Open your account to start calling
              </button>
            </p>
          </div>

          <div className="mt-10 flex items-center justify-between">
            <span className="h-2.5 w-12 bg-[#0a0000]" />
            <button
              type="button"
              onClick={() => onEnterAuth('signup')}
              className="bg-[#0a0000] px-6 py-3 font-mono-ui text-xs font-bold uppercase tracking-widest text-[#ff1a14] transition hover:bg-[#220202]"
            >
              Launch CHATJO →
            </button>
          </div>
        </div>
      </section>

      {/* ===== BAND 4: OBSIDIAN FOOTER ===== */}
      <footer className="bg-[#0c0000] px-6 py-14 text-[#ff1a14] sm:px-14">
        <div className="mx-auto max-w-5xl">
          <div className="font-sixtyfour text-2xl uppercase tracking-wider text-[#ff1a14] sm:text-3xl">
            CHATJO
          </div>
          <div className="mt-4 space-y-1 font-mono-ui text-xs text-[#ff1a14]/90 sm:text-sm">
            <p>Stack: React, TypeScript, FastAPI WebSockets, WebRTC, Supabase Postgres</p>
            <p>Typefaces Used: Sixtyfour, Workbench, Space Grotesk, JetBrains Mono</p>
          </div>
          <p className="mt-6 font-mono-ui text-xs uppercase tracking-widest text-[#ff1a14]/75">
            © 2026 CHATJO
          </p>
        </div>
      </footer>
    </div>
  );
};
