import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useKeycloak } from '@react-keycloak/web';

/* ─────────────────────────────────────────────
   Animated canvas: node network (Le Chaos → L'Ordre)
───────────────────────────────────────────── */
const NetworkCanvas = () => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    let animationId;
    let phase = 0; // 0→1 chaos to order transition

    const resize = () => {
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    // Generate nodes
    const NODE_COUNT = 28;
    const nodes = Array.from({ length: NODE_COUNT }, (_, i) => ({
      id: i,
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.6,
      vy: (Math.random() - 0.5) * 0.6,
      radius: Math.random() * 3 + 2,
      pulse: Math.random() * Math.PI * 2,
      priority: Math.random() > 0.7 ? 'high' : 'normal',
    }));

    // Define "order" target: star topology from center
    const centerX = () => canvas.width / 2;
    const centerY = () => canvas.height / 2;
    const orderTargets = nodes.map((_, i) => {
      if (i === 0) return { x: 0, y: 0 }; // depot = center offset
      const angle = ((i - 1) / (NODE_COUNT - 1)) * Math.PI * 2;
      const r = 120 + (i % 3) * 50;
      return { x: Math.cos(angle) * r, y: Math.sin(angle) * r };
    });

    const draw = (timestamp) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      phase = Math.min(1, phase + 0.001);

      const cx = centerX();
      const cy = centerY();

      nodes.forEach((n, i) => {
        // Interpolate toward order
        const tx = cx + orderTargets[i].x;
        const ty = cy + orderTargets[i].y;
        n.x += (tx - n.x) * 0.003 * phase + n.vx * (1 - phase * 0.95);
        n.y += (ty - n.y) * 0.003 * phase + n.vy * (1 - phase * 0.95);

        // Bounce in chaos mode
        if (phase < 0.5) {
          if (n.x < 0 || n.x > canvas.width) n.vx *= -1;
          if (n.y < 0 || n.y > canvas.height) n.vy *= -1;
        }
        n.pulse += 0.03;
      });

      // Draw edges
      nodes.forEach((a, i) => {
        nodes.forEach((b, j) => {
          if (j <= i) return;
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          const maxDist = phase > 0.6 ? 200 : 150;
          if (dist < maxDist) {
            const alpha = (1 - dist / maxDist) * (0.15 + phase * 0.3);
            const color = phase > 0.5
              ? `rgba(0, 212, 255, ${alpha})`
              : `rgba(255, 160, 50, ${alpha})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = color;
            ctx.lineWidth = phase > 0.5 ? 1 : 0.7;
            ctx.stroke();
          }
        });
      });

      // Draw nodes
      nodes.forEach((n, i) => {
        const pulseFactor = 1 + Math.sin(n.pulse) * 0.3;
        const r = n.radius * pulseFactor;
        const isDepot = i === 0 && phase > 0.4;

        if (isDepot) {
          // Depot square glow
          ctx.shadowBlur = 20;
          ctx.shadowColor = 'rgba(0, 212, 255, 0.8)';
          ctx.fillStyle = '#00d4ff';
          ctx.fillRect(n.x - 6, n.y - 6, 12, 12);
          ctx.shadowBlur = 0;
        } else {
          const glowColor = phase > 0.5
            ? `rgba(0, 212, 255, ${0.6 + Math.sin(n.pulse) * 0.3})`
            : `rgba(255, 160, 50, ${0.6 + Math.sin(n.pulse) * 0.3})`;

          ctx.shadowBlur = 12;
          ctx.shadowColor = glowColor;
          ctx.beginPath();
          ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
          ctx.fillStyle = phase > 0.5 ? 'rgba(0, 212, 255, 0.9)' : 'rgba(255, 160, 50, 0.9)';
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      });

      animationId = requestAnimationFrame(draw);
    };

    animationId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        opacity: 0.55,
      }}
    />
  );
};

/* ─────────────────────────────────────────────
   Animated stat counter
───────────────────────────────────────────── */
const Counter = ({ target, suffix = '', duration = 1800 }) => {
  const [value, setValue] = useState(0);
  const ref = useRef(null);

  useEffect(() => {
    const obs = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      obs.disconnect();
      const start = performance.now();
      const tick = (now) => {
        const progress = Math.min((now - start) / duration, 1);
        const ease = 1 - Math.pow(1 - progress, 3);
        setValue(Math.round(ease * target));
        if (progress < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, [target, duration]);

  return <span ref={ref}>{value}{suffix}</span>;
};

/* ─────────────────────────────────────────────
   Main Public page
───────────────────────────────────────────── */
export const Public = () => {
  const { keycloak, initialized } = useKeycloak();
  const navigate = useNavigate();
  const [hoveredCard, setHoveredCard] = useState(null);

  useEffect(() => {
    if (initialized && keycloak?.authenticated) {
      navigate('/home', { replace: true });
    }
  }, [initialized, keycloak?.authenticated, navigate]);

  const handleLogin = () => {
    keycloak.login({ redirectUri: window.location.origin + '/home' });
  };

  const features = [
    {
      icon: '⚡',
      tag: 'DYNAMIQUE',
      title: 'Réponse Immédiate',
      desc: "Recalcul des routes en temps réel face aux répliques et blocages. Le moteur OR-Tools converge en secondes.",
      accent: '#00d4ff',
    },
    {
      icon: '🛰️',
      tag: 'GÉNÉRIQUE',
      title: 'Agnostique au Chaos',
      desc: "Compatible avec tout type de crise. Les données satellites Copernicus alimentent la planification à T=0.",
      accent: '#00ffaa',
    },
    {
      icon: '📦',
      tag: 'SCALABLE',
      title: 'Architecture Big Data',
      desc: "Multi-dépôts, flottes hétérogènes, fenêtres de temps strictes. MDVRPTW-HF résout l'explosion combinatoire.",
      accent: '#ff9500',
    },
  ];

  const stats = [
    { label: 'Véhicules Routés', value: 12, suffix: '' },
    { label: 'Couverture Humanitaire', value: 100, suffix: '%' },
    { label: 'SLA Garanti', value: 95, suffix: '%' },
    { label: 'Temps Réponse (s)', value: 6, suffix: 's' },
  ];

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@400;600;800;900&family=Exo+2:ital,wght@0,300;0,400;0,500;1,300&display=swap');

        * { box-sizing: border-box; margin: 0; padding: 0; }

        :root {
          --cyan: #00d4ff;
          --cyan-dim: rgba(0, 212, 255, 0.15);
          --amber: #ff9500;
          --green: #00ffaa;
          --bg: #050a0f;
          --bg2: #080e16;
          --border: rgba(0, 212, 255, 0.18);
          --text: #c8d8e8;
          --text-dim: rgba(200, 216, 232, 0.5);
        }

        .tsp-root {
          font-family: 'Exo 2', sans-serif;
          background: var(--bg);
          color: var(--text);
          min-height: 100vh;
          overflow-x: hidden;
        }

        /* ── Grid overlay ── */
        .grid-overlay {
          position: fixed;
          inset: 0;
          pointer-events: none;
          z-index: 0;
          background-image:
            linear-gradient(rgba(0, 212, 255, 0.03) 1px, transparent 1px),
            linear-gradient(90deg, rgba(0, 212, 255, 0.03) 1px, transparent 1px);
          background-size: 60px 60px;
        }

        /* ── Scan line ── */
        .scan-line {
          position: fixed;
          left: 0; right: 0;
          height: 2px;
          background: linear-gradient(90deg, transparent, var(--cyan), transparent);
          opacity: 0.15;
          animation: scan 8s linear infinite;
          pointer-events: none;
          z-index: 1;
        }
        @keyframes scan {
          0%   { top: -2px; }
          100% { top: 100vh; }
        }

        /* ── Hero ── */
        .hero {
          position: relative;
          height: 100vh;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
          padding: 2rem;
          overflow: hidden;
        }

        .hero::before {
          content: '';
          position: absolute;
          inset: 0;
          background: radial-gradient(ellipse 80% 60% at 50% 50%, rgba(0, 212, 255, 0.07) 0%, transparent 70%);
        }

        .hero-badge {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          border: 1px solid var(--border);
          background: var(--cyan-dim);
          padding: 6px 16px;
          border-radius: 2px;
          font-family: 'Orbitron', monospace;
          font-size: 0.62rem;
          letter-spacing: 0.2em;
          color: var(--cyan);
          margin-bottom: 2rem;
          animation: fadeSlideDown 0.8s ease both;
        }

        .hero-badge .dot {
          width: 6px; height: 6px;
          border-radius: 50%;
          background: var(--cyan);
          animation: blink 1.2s ease infinite;
        }
        @keyframes blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.2; }
        }

        .hero-title {
          font-family: 'Orbitron', monospace;
          font-size: clamp(2.2rem, 5vw, 4.2rem);
          font-weight: 900;
          line-height: 1.1;
          letter-spacing: 0.04em;
          color: #fff;
          animation: fadeSlideDown 0.8s 0.2s ease both;
          max-width: 900px;
        }

        .hero-title .accent {
          color: var(--cyan);
          text-shadow: 0 0 40px rgba(0, 212, 255, 0.6);
        }

        .hero-sub {
          margin-top: 1.5rem;
          font-size: clamp(0.9rem, 2vw, 1.05rem);
          font-weight: 300;
          color: var(--text-dim);
          max-width: 580px;
          line-height: 1.7;
          animation: fadeSlideDown 0.8s 0.4s ease both;
          font-style: italic;
        }

        .hero-cta-group {
          margin-top: 2.5rem;
          display: flex;
          gap: 1rem;
          flex-wrap: wrap;
          justify-content: center;
          animation: fadeSlideDown 0.8s 0.6s ease both;
        }

        .btn-primary {
          position: relative;
          padding: 14px 36px;
          background: var(--cyan);
          color: var(--bg);
          font-family: 'Orbitron', monospace;
          font-size: 0.75rem;
          font-weight: 700;
          letter-spacing: 0.15em;
          border: none;
          cursor: pointer;
          clip-path: polygon(8px 0%, 100% 0%, calc(100% - 8px) 100%, 0% 100%);
          transition: all 0.2s ease;
          text-transform: uppercase;
        }
        .btn-primary:hover {
          background: #fff;
          box-shadow: 0 0 30px rgba(0, 212, 255, 0.5);
          transform: translateY(-2px);
        }

        .btn-secondary {
          padding: 14px 36px;
          background: transparent;
          color: var(--cyan);
          font-family: 'Orbitron', monospace;
          font-size: 0.75rem;
          font-weight: 600;
          letter-spacing: 0.15em;
          border: 1px solid var(--border);
          cursor: pointer;
          clip-path: polygon(8px 0%, 100% 0%, calc(100% - 8px) 100%, 0% 100%);
          transition: all 0.2s ease;
          text-transform: uppercase;
        }
        .btn-secondary:hover {
          background: var(--cyan-dim);
          border-color: var(--cyan);
        }

        .hero-scroll {
          position: absolute;
          bottom: 2rem;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 6px;
          animation: fadeSlideDown 0.8s 1s ease both;
        }
        .hero-scroll span {
          font-family: 'Orbitron', monospace;
          font-size: 0.55rem;
          letter-spacing: 0.2em;
          color: var(--text-dim);
        }
        .scroll-arrow {
          width: 1px;
          height: 40px;
          background: linear-gradient(to bottom, var(--cyan), transparent);
          animation: scrollPulse 1.5s ease infinite;
        }
        @keyframes scrollPulse {
          0%, 100% { opacity: 0.3; transform: scaleY(1); }
          50% { opacity: 1; transform: scaleY(1.15); }
        }

        @keyframes fadeSlideDown {
          from { opacity: 0; transform: translateY(-20px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        /* ── Stats bar ── */
        .stats-bar {
          position: relative;
          z-index: 2;
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          border-top: 1px solid var(--border);
          border-bottom: 1px solid var(--border);
          background: rgba(8, 14, 22, 0.9);
          backdrop-filter: blur(10px);
        }

        .stat-item {
          padding: 2rem 1.5rem;
          text-align: center;
          border-right: 1px solid var(--border);
          transition: background 0.3s;
        }
        .stat-item:last-child { border-right: none; }
        .stat-item:hover { background: var(--cyan-dim); }

        .stat-value {
          font-family: 'Orbitron', monospace;
          font-size: clamp(1.8rem, 4vw, 2.6rem);
          font-weight: 800;
          color: var(--cyan);
          text-shadow: 0 0 20px rgba(0, 212, 255, 0.4);
          display: block;
        }

        .stat-label {
          font-size: 0.65rem;
          letter-spacing: 0.15em;
          text-transform: uppercase;
          color: var(--text-dim);
          margin-top: 4px;
          display: block;
        }

        /* ── Features section ── */
        .section {
          position: relative;
          z-index: 2;
          padding: 6rem 2rem;
          max-width: 1200px;
          margin: 0 auto;
        }

        .section-label {
          font-family: 'Orbitron', monospace;
          font-size: 0.6rem;
          letter-spacing: 0.3em;
          color: var(--cyan);
          text-transform: uppercase;
          margin-bottom: 0.75rem;
        }

        .section-title {
          font-family: 'Orbitron', monospace;
          font-size: clamp(1.4rem, 3vw, 2rem);
          font-weight: 700;
          color: #fff;
          max-width: 600px;
          line-height: 1.3;
          margin-bottom: 3rem;
        }

        .features-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
          gap: 1.5px;
          background: var(--border);
        }

        .feature-card {
          background: var(--bg2);
          padding: 2.5rem 2rem;
          position: relative;
          cursor: default;
          transition: background 0.3s ease;
          overflow: hidden;
        }
        .feature-card::before {
          content: '';
          position: absolute;
          top: 0; left: 0; right: 0;
          height: 2px;
          background: var(--card-accent, var(--cyan));
          transform: scaleX(0);
          transform-origin: left;
          transition: transform 0.4s ease;
        }
        .feature-card:hover { background: #0b1520; }
        .feature-card:hover::before { transform: scaleX(1); }

        .card-icon {
          font-size: 2rem;
          margin-bottom: 1rem;
          display: block;
        }

        .card-tag {
          font-family: 'Orbitron', monospace;
          font-size: 0.58rem;
          letter-spacing: 0.25em;
          color: var(--card-accent, var(--cyan));
          margin-bottom: 0.5rem;
          display: block;
        }

        .card-title {
          font-family: 'Orbitron', monospace;
          font-size: 1rem;
          font-weight: 700;
          color: #fff;
          margin-bottom: 0.75rem;
        }

        .card-desc {
          font-size: 0.88rem;
          line-height: 1.65;
          color: var(--text-dim);
          font-weight: 300;
        }

        /* ── Architecture strip ── */
        .arch-strip {
          position: relative;
          z-index: 2;
          background: var(--bg2);
          border-top: 1px solid var(--border);
          border-bottom: 1px solid var(--border);
          padding: 4rem 2rem;
          overflow: hidden;
        }

        .arch-strip::before {
          content: 'MDVRPTW-HF';
          position: absolute;
          right: -20px;
          top: 50%;
          transform: translateY(-50%) rotate(90deg);
          font-family: 'Orbitron', monospace;
          font-size: 5rem;
          font-weight: 900;
          color: rgba(0, 212, 255, 0.04);
          pointer-events: none;
          white-space: nowrap;
        }

        .arch-inner {
          max-width: 1200px;
          margin: 0 auto;
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 4rem;
          align-items: center;
        }

        .arch-layers {
          display: flex;
          flex-direction: column;
          gap: 2px;
        }

        .arch-layer {
          padding: 1rem 1.5rem;
          border: 1px solid var(--border);
          display: flex;
          justify-content: space-between;
          align-items: center;
          transition: all 0.3s;
          cursor: default;
        }
        .arch-layer:hover {
          border-color: var(--cyan);
          background: var(--cyan-dim);
        }
        .arch-layer.highlight {
          border-color: var(--cyan);
          background: var(--cyan-dim);
        }

        .layer-name {
          font-family: 'Orbitron', monospace;
          font-size: 0.7rem;
          font-weight: 600;
          color: #fff;
        }
        .layer-tech {
          font-size: 0.65rem;
          color: var(--cyan);
          font-family: monospace;
          letter-spacing: 0.05em;
        }

        /* ── Steps ── */
        .steps {
          display: flex;
          flex-direction: column;
          gap: 1.5rem;
        }

        .step {
          display: flex;
          gap: 1.25rem;
          align-items: flex-start;
        }

        .step-num {
          font-family: 'Orbitron', monospace;
          font-size: 0.7rem;
          font-weight: 800;
          color: var(--bg);
          background: var(--cyan);
          width: 32px; height: 32px;
          display: flex; align-items: center; justify-content: center;
          flex-shrink: 0;
          clip-path: polygon(4px 0%, 100% 0%, calc(100% - 4px) 100%, 0% 100%);
        }

        .step-body h4 {
          font-family: 'Orbitron', monospace;
          font-size: 0.8rem;
          color: #fff;
          margin-bottom: 0.3rem;
        }

        .step-body p {
          font-size: 0.82rem;
          color: var(--text-dim);
          line-height: 1.6;
          font-weight: 300;
        }

        /* ── Footer CTA ── */
        .footer-cta {
          position: relative;
          z-index: 2;
          text-align: center;
          padding: 6rem 2rem;
          overflow: hidden;
        }

        .footer-cta::before {
          content: '';
          position: absolute;
          inset: 0;
          background: radial-gradient(ellipse 60% 80% at 50% 50%, rgba(0, 212, 255, 0.05) 0%, transparent 70%);
        }

        .footer-cta h2 {
          font-family: 'Orbitron', monospace;
          font-size: clamp(1.5rem, 3vw, 2.2rem);
          font-weight: 800;
          color: #fff;
          max-width: 600px;
          margin: 0 auto 1rem;
          line-height: 1.3;
        }

        .footer-cta p {
          color: var(--text-dim);
          font-size: 0.9rem;
          font-weight: 300;
          margin-bottom: 2.5rem;
          font-style: italic;
        }

        /* ── Nav ── */
        .nav {
          position: fixed;
          top: 0; left: 0; right: 0;
          z-index: 100;
          padding: 1rem 2.5rem;
          display: flex;
          justify-content: space-between;
          align-items: center;
          background: rgba(5, 10, 15, 0.85);
          backdrop-filter: blur(16px);
          border-bottom: 1px solid var(--border);
        }

        .nav-logo {
          font-family: 'Orbitron', monospace;
          font-size: 1rem;
          font-weight: 800;
          color: #fff;
          letter-spacing: 0.05em;
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .nav-logo .logo-icon {
          width: 28px; height: 28px;
          border: 1px solid var(--cyan);
          background: var(--cyan-dim);
          display: flex; align-items: center; justify-content: center;
          font-size: 0.9rem;
          clip-path: polygon(4px 0%, 100% 0%, calc(100% - 4px) 100%, 0% 100%);
        }

        .nav-status {
          display: flex;
          align-items: center;
          gap: 8px;
          font-family: 'Orbitron', monospace;
          font-size: 0.58rem;
          letter-spacing: 0.15em;
          color: var(--green);
        }
        .status-dot {
          width: 6px; height: 6px;
          border-radius: 50%;
          background: var(--green);
          animation: blink 1.5s ease infinite;
        }

        /* ── Responsive ── */
        @media (max-width: 768px) {
          .stats-bar { grid-template-columns: repeat(2, 1fr); }
          .stat-item:nth-child(2) { border-right: none; }
          .arch-inner { grid-template-columns: 1fr; }
          .arch-strip::before { display: none; }
        }
        @media (max-width: 480px) {
          .stats-bar { grid-template-columns: 1fr 1fr; }
        }
      `}</style>

      <div className="tsp-root">
        {/* Background effects */}
        <div className="grid-overlay" />
        <div className="scan-line" />

        {/* Navigation */}
        <nav className="nav">
          <div className="nav-logo">
            <div className="logo-icon">🛰️</div>
            TSP<span style={{ color: 'var(--cyan)' }}>_</span>Platform
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
            <div className="nav-status">
              <div className="status-dot" />
              SYSTÈME OPÉRATIONNEL
            </div>
            <button className="btn-primary" onClick={handleLogin}
              style={{ padding: '8px 20px', fontSize: '0.62rem' }}>
              Accéder
            </button>
          </div>
        </nav>

        {/* ── HERO ── */}
        <section className="hero">
          <NetworkCanvas />

          <div className="hero-badge">
            <span className="dot" />
            MDVRPTW-HF · GOOGLE OR-TOOLS · COPERNICUS SAT
          </div>

          <h1 className="hero-title">
            Du <span style={{ color: 'var(--amber)' }}>Chaos</span> à{' '}
            <span className="accent">L'Ordre</span><br />
            en Temps Réel
          </h1>

          <p className="hero-sub">
            Plateforme SaaS d'optimisation logistique humanitaire — routage multi-dépôts,
            flottes hétérogènes et fenêtres de temps critiques résolus en secondes.
          </p>

          <div className="hero-cta-group">
            <button className="btn-primary" onClick={handleLogin}>
              Lancer la Plateforme
            </button>
            <button className="btn-secondary">
              Voir la Démo
            </button>
          </div>

          <div className="hero-scroll">
            <span>EXPLORER</span>
            <div className="scroll-arrow" />
          </div>
        </section>

        {/* ── STATS ── */}
        <div className="stats-bar">
          {stats.map((s) => (
            <div className="stat-item" key={s.label}>
              <span className="stat-value">
                <Counter target={s.value} suffix={s.suffix} />
              </span>
              <span className="stat-label">{s.label}</span>
            </div>
          ))}
        </div>

        {/* ── FEATURES ── */}
        <div className="section">
          <div className="section-label">// CAPACITÉS CLÉS</div>
          <h2 className="section-title">
            Une architecture conçue pour l'impossible
          </h2>

          <div className="features-grid">
            {features.map((f) => (
              <div
                className="feature-card"
                key={f.tag}
                style={{ '--card-accent': f.accent }}
                onMouseEnter={() => setHoveredCard(f.tag)}
                onMouseLeave={() => setHoveredCard(null)}
              >
                <span className="card-icon">{f.icon}</span>
                <span className="card-tag">{f.tag}</span>
                <div className="card-title">{f.title}</div>
                <p className="card-desc">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ── ARCHITECTURE + STEPS ── */}
        <div className="arch-strip">
          <div className="arch-inner">
            {/* Left: layers */}
            <div>
              <div className="section-label">// STACK TECHNIQUE</div>
              <h2 className="section-title" style={{ fontSize: '1.4rem', marginBottom: '2rem' }}>
                Microservices découplés,<br />haute disponibilité
              </h2>
              <div className="arch-layers">
                {[
                  { name: 'IAM & Sécurité', tech: 'Keycloak' },
                  { name: 'Présentation', tech: 'React' },
                  { name: 'Orchestration', tech: 'Node.js · MongoDB' },
                  { name: 'Calcul Intensif ★', tech: 'FastAPI · OR-Tools', hl: true },
                ].map((l) => (
                  <div className={`arch-layer ${l.hl ? 'highlight' : ''}`} key={l.name}>
                    <span className="layer-name">{l.name}</span>
                    <span className="layer-tech">{l.tech}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Right: steps */}
            <div>
              <div className="section-label">// MOTEUR DE RÉSOLUTION</div>
              <h2 className="section-title" style={{ fontSize: '1.4rem', marginBottom: '2rem' }}>
                3 étapes vers la route optimale
              </h2>
              <div className="steps">
                {[
                  {
                    n: '01',
                    title: 'Initialisation Rapide',
                    desc: "Génération d'une solution initiale réalisable via heuristiques d'insertion.",
                  },
                  {
                    n: '02',
                    title: 'Métaheuristiques',
                    desc: "Guided Local Search explore le voisinage et s'échappe des minima locaux en pénalisant les attributs.",
                  },
                  {
                    n: '03',
                    title: 'Convergence & Validation',
                    desc: "Route optimale x_ijk validée selon les contraintes strictes et la fonction W1/W2.",
                  },
                ].map((s) => (
                  <div className="step" key={s.n}>
                    <div className="step-num">{s.n}</div>
                    <div className="step-body">
                      <h4>{s.title}</h4>
                      <p>{s.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* ── FOOTER CTA ── */}
        <div className="footer-cta">
          <h2>Prêt à déployer la logistique de crise ?</h2>
          <p>Connectez-vous pour accéder au tableau de bord opérationnel.</p>
          <button className="btn-primary" onClick={handleLogin}
            style={{ fontSize: '0.8rem', padding: '16px 48px' }}>
            Accéder à la Plateforme
          </button>

          <div style={{
            marginTop: '4rem',
            paddingTop: '2rem',
            borderTop: '1px solid var(--border)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '1rem',
            fontSize: '0.65rem',
            color: 'var(--text-dim)',
            fontFamily: "'Orbitron', monospace",
            letterSpacing: '0.1em',
          }}>
            <span>TSP_PLATFORM © 2024</span>
            <span>MDVRPTW-HF · MULTI-DEPOT · HETEROGENEOUS FLEET</span>
            <span style={{ color: 'var(--cyan)' }}>■ SYSTÈME ACTIF</span>
          </div>
        </div>
      </div>
    </>
  );
};