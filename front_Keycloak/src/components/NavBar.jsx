import { Link } from 'react-router-dom';
import { FiMenu, FiActivity } from 'react-icons/fi';
import useAppStore from '../store/useAppStore';
import useWindowWidth from '../hooks/useWindowWidth';

export const Navbar = () => {
  const { toggleSidebar } = useAppStore();
  const width    = useWindowWidth();
  const isMobile = width < 768;

  return (
    <header style={{
      background: 'linear-gradient(90deg, #0d1117 0%, #161b22 60%, #0d1117 100%)',
      borderBottom: '1px solid #21262d',
      height: 58,
      display: 'flex',
      alignItems: 'center',
      padding: '0 20px',
      gap: 14,
      flexShrink: 0,
      zIndex: 100,
      boxShadow: '0 1px 12px rgba(0,0,0,0.4)',
      position: 'relative',
    }}>
      {/* Hamburger — mobile only */}
      {isMobile && (
        <button onClick={toggleSidebar} style={{
          background: 'none', border: 'none', cursor: 'pointer',
          color: '#8b949e', display: 'flex', alignItems: 'center',
          padding: 4, borderRadius: 6, flexShrink: 0,
        }}>
          <FiMenu size={20} />
        </button>
      )}

      {/* Logo + Brand */}
      <Link to="/home" style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none' }}>
        {/* Logo mark */}
        <div style={{
          width: 34, height: 34, borderRadius: 8, flexShrink: 0,
          background: 'linear-gradient(135deg, #e63946 0%, #c1121f 100%)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: '0 2px 8px rgba(230,57,70,0.4)',
        }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            {/* Location pin */}
            <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"/>
            <circle cx="12" cy="9" r="2.5" fill="#fff" stroke="none"/>
            {/* Route lines */}
            <line x1="3" y1="20" x2="7" y2="16" strokeWidth="1.8" stroke="rgba(255,255,255,0.7)"/>
            <line x1="21" y1="20" x2="17" y2="16" strokeWidth="1.8" stroke="rgba(255,255,255,0.7)"/>
          </svg>
        </div>

        {/* Text */}
        <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15 }}>
          <span style={{
            fontWeight: 800, fontSize: isMobile ? 13 : 15,
            color: '#e6edf3', letterSpacing: '0.06em', whiteSpace: 'nowrap',
          }}>
            TSP<span style={{ color: '#e63946' }}>·</span>HUMANITAIRE
          </span>
          {!isMobile && (
            <span style={{ fontSize: 10, color: '#6e7681', letterSpacing: '0.08em', fontWeight: 500 }}>
              SYSTÈME D'OPTIMISATION LOGISTIQUE
            </span>
          )}
        </div>
      </Link>

      {/* Divider */}
      {!isMobile && (
        <div style={{ width: 1, height: 28, background: '#21262d', flexShrink: 0, marginLeft: 4 }} />
      )}

      {/* Crisis badge */}
      {!isMobile && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{
            display: 'flex', alignItems: 'center', gap: 5,
            background: 'rgba(230,57,70,0.1)',
            color: '#e63946',
            border: '1px solid rgba(230,57,70,0.3)',
            borderRadius: 5,
            fontSize: 10, padding: '3px 9px', fontWeight: 700,
            letterSpacing: '0.07em', whiteSpace: 'nowrap',
          }}>
            {/* Pulse dot */}
            <span style={{
              width: 6, height: 6, borderRadius: '50%',
              background: '#e63946',
              boxShadow: '0 0 0 0 rgba(230,57,70,0.5)',
              animation: 'pulse-dot 1.5s infinite',
              flexShrink: 0,
            }}/>
            CRISE ACTIVE — SÉISME MAROC
          </span>
        </div>
      )}

      {/* Right side — live indicator */}
      <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 6,
          background: 'rgba(42,157,143,0.08)',
          border: '1px solid rgba(42,157,143,0.2)',
          borderRadius: 5, padding: '3px 10px',
        }}>
          <FiActivity size={11} style={{ color: '#2a9d8f' }} />
          <span style={{ fontSize: 10, color: '#2a9d8f', fontWeight: 600, letterSpacing: '0.05em' }}>
            LIVE
          </span>
        </div>
      </div>

      {/* Pulse animation */}
      <style>{`
        @keyframes pulse-dot {
          0%   { box-shadow: 0 0 0 0   rgba(230,57,70,0.6); }
          70%  { box-shadow: 0 0 0 6px rgba(230,57,70,0);   }
          100% { box-shadow: 0 0 0 0   rgba(230,57,70,0);   }
        }
      `}</style>
    </header>
  );
};
