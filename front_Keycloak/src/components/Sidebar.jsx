import { NavLink } from 'react-router-dom';
import { useKeycloak } from '@react-keycloak/web';
import { useState, useRef, useEffect } from 'react';
import useAppStore from '../store/useAppStore';
import useWindowWidth from '../hooks/useWindowWidth';
import {
  FiMap, FiCpu, FiClock, FiBarChart2, FiHome,
  FiUsers, FiNavigation, FiActivity, FiLogOut, FiChevronUp,
  FiChevronsRight, FiX, FiTruck,
} from 'react-icons/fi';

/* ─── Breakpoints ─────────────────────────────────────────────────────────── */
const BP_MOBILE  = 768;   // below → overlay drawer
const BP_COMPACT = 1024;  // below → auto-collapse to icon rail

/* ─── Role config ─────────────────────────────────────────────────────────── */
const ROLE_CONFIG = {
  admin:     { label: 'Administrateur', badge: 'Admin',     color: '#e63946', bg: 'rgba(230,57,70,0.13)',  border: 'rgba(230,57,70,0.3)'  },
  analyst:   { label: 'Analyste',       badge: 'Analyste',  color: '#3b82f6', bg: 'rgba(59,130,246,0.12)', border: 'rgba(59,130,246,0.3)' },
  chauffeur: { label: 'Chauffeur',      badge: 'Chauffeur', color: '#10b981', bg: 'rgba(16,185,129,0.12)', border: 'rgba(16,185,129,0.3)' },
};
const DEFAULT_ROLE = {
  label: 'Utilisateur', badge: null,
  color: '#8b949e', bg: 'rgba(139,148,158,0.1)', border: 'rgba(139,148,158,0.25)',
};

/* ─── Nav sections ────────────────────────────────────────────────────────── */
const NAV_SECTIONS = [
  {
    label: 'Navigation',
    color: '#58a6ff',
    items: [
      { to: '/home',      icon: FiHome,       label: 'Accueil',         roles: [] },
      { to: '/map',       icon: FiMap,        label: 'Carte',           roles: ['admin', 'analyst'] },
      { to: '/solve',     icon: FiCpu,        label: 'Optimisation',    roles: ['admin'] },
      { to: '/missions',  icon: FiActivity,   label: 'Missions',        roles: ['admin'] },
    ],
  },
  {
    label: 'Analyse',
    color: '#58a6ff',
    items: [
      { to: '/history',   icon: FiClock,      label: 'Historique',      roles: ['admin', 'analyst'] },
      { to: '/dashboard', icon: FiBarChart2,  label: 'Tableau de bord', roles: ['admin', 'analyst'] },
    ],
  },
  {
    label: 'Administration',
    color: '#58a6ff',
    items: [
      { to: '/mission',   icon: FiNavigation, label: 'Ma Mission',      roles: ['chauffeur', 'analyst'] },
      { to: '/users',     icon: FiUsers,      label: 'Utilisateurs',    roles: ['admin'] },
      { to: '/vehicles',  icon: FiTruck,      label: 'Véhicules',        roles: ['admin'] },
    ],
  },
];

/* ─── Helpers ─────────────────────────────────────────────────────────────── */
function getInitials(name = '') {
  return name.split(' ').slice(0, 2).map((n) => n[0]?.toUpperCase() ?? '').join('');
}
function getRoleInfo(keycloak) {
  for (const [key, cfg] of Object.entries(ROLE_CONFIG)) {
    if (keycloak?.hasRealmRole(key)) return cfg;
  }
  return DEFAULT_ROLE;
}

/* ─── NavItem ─────────────────────────────────────────────────────────────── */
function NavItem({ to, Icon, label, compact = false, onNavigate }) {
  const [hov, setHov] = useState(false);
  return (
    <div style={{ padding: '1px 8px', position: 'relative' }} className="group">
      <NavLink
        to={to}
        onClick={onNavigate}
        onMouseEnter={() => setHov(true)}
        onMouseLeave={() => setHov(false)}
        style={({ isActive }) => ({
          display: 'flex', alignItems: 'center',
          justifyContent: compact ? 'center' : 'flex-start',
          gap: 10, height: 38,
          paddingLeft: compact ? 0 : 10,
          paddingRight: compact ? 0 : 10,
          borderRadius: 6,
          color: isActive ? '#e63946' : hov ? '#58a6ff' : '#8b949e',
          background: isActive ? 'rgba(230,57,70,0.1)' : hov ? 'rgba(88,166,255,0.07)' : 'none',
          position: 'relative',
          transition: 'background 0.15s, color 0.15s',
          textDecoration: 'none',
        })}
      >
        {({ isActive }) => (
          <>
            {isActive && (
              <span style={{
                position: 'absolute', right: 0, top: '20%', height: '60%',
                width: 2.5, background: '#e63946', borderRadius: '2px 0 0 2px',
              }} />
            )}
            <Icon size={17} style={{ flexShrink: 0 }} />
            {!compact && (
              <span style={{ fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {label}
              </span>
            )}
          </>
        )}
      </NavLink>
      {/* Tooltip for compact mode */}
      {compact && (
        <span className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 z-50 hidden group-hover:block"
          style={{
            marginLeft: 10, background: '#1c2128', color: '#e6edf3',
            fontSize: 12, padding: '5px 10px', borderRadius: 6,
            border: '1px solid #30363d', whiteSpace: 'nowrap',
          }}
        >
          {label}
        </span>
      )}
    </div>
  );
}

/* ─── LogoutButton ────────────────────────────────────────────────────────── */
function LogoutButton({ onClick }) {
  const [hov, setHov] = useState(false);
  return (
    <button onClick={onClick} onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{
        display: 'flex', alignItems: 'center', gap: 8,
        width: 'calc(100% - 24px)', margin: '0 12px 14px',
        padding: '7px 12px', borderRadius: 6,
        border: `1px solid ${hov ? '#e63946' : '#30363d'}`,
        background: hov ? 'rgba(230,57,70,0.07)' : 'none',
        color: hov ? '#e63946' : '#8b949e',
        fontSize: 12, cursor: 'pointer', transition: 'all 0.15s',
      }}
    >
      <FiLogOut size={13} />Se déconnecter
    </button>
  );
}

/* ─── UserTrigger ─────────────────────────────────────────────────────────── */
function UserTrigger({ initials, fullName, roleInfo, userOpen, onClick }) {
  const [hov, setHov] = useState(false);
  return (
    <button onClick={onClick} onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{
        display: 'flex', alignItems: 'center', gap: 10,
        padding: '10px 12px', width: '100%',
        background: hov ? '#161b22' : 'none',
        border: 'none', cursor: 'pointer', transition: 'background 0.15s', overflow: 'hidden',
      }}
    >
      <div style={{
        width: 32, height: 32, borderRadius: '50%', background: roleInfo.color,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 11, fontWeight: 700, color: '#fff', flexShrink: 0, letterSpacing: 0.5,
        boxShadow: hov ? `0 0 0 2px ${roleInfo.border}` : 'none', transition: 'box-shadow 0.2s',
      }}>{initials || '?'}</div>
      <div style={{ flex: 1, overflow: 'hidden', textAlign: 'left' }}>
        <div style={{ fontSize: 13, fontWeight: 500, color: '#e6edf3', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {fullName}
        </div>
        <div style={{ fontSize: 11, color: roleInfo.color, fontWeight: 500, whiteSpace: 'nowrap' }}>
          {roleInfo.label}
        </div>
      </div>
      <FiChevronUp size={13} style={{
        color: '#6e7681', flexShrink: 0,
        transform: userOpen ? 'rotate(180deg)' : 'rotate(0deg)',
        transition: 'transform 0.22s',
      }} />
    </button>
  );
}

/* ─── CollapsedAvatarPopover ──────────────────────────────────────────────── */
function CollapsedAvatarPopover({ initials, fullName, email, roleInfo, onLogout }) {
  const [open, setOpen] = useState(false);
  const [hov, setHov]   = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handle = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, [open]);

  return (
    <div ref={ref} style={{ position: 'relative', display: 'flex', justifyContent: 'center', padding: '10px 0' }}>
      <button onClick={() => setOpen((p) => !p)} onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
        title="Mon compte"
        style={{
          width: 32, height: 32, borderRadius: '50%', background: roleInfo.color,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 11, fontWeight: 700, color: '#fff', letterSpacing: 0.5,
          border: 'none', cursor: 'pointer',
          outline: open || hov ? `2px solid ${roleInfo.border}` : '2px solid transparent',
          outlineOffset: 2, transition: 'outline 0.15s',
        }}
      >{initials || '?'}</button>

      {open && (
        <div style={{
          position: 'absolute', bottom: 0, left: 'calc(100% + 10px)',
          width: 210, background: '#161b22', border: '1px solid #30363d',
          borderRadius: 10, boxShadow: '0 8px 24px rgba(0,0,0,0.5)', zIndex: 9999, overflow: 'hidden',
        }}>
          <div style={{ padding: '14px 14px 10px', borderBottom: '1px solid #21262d' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{
                width: 36, height: 36, borderRadius: '50%', background: roleInfo.color,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 13, fontWeight: 700, color: '#fff', flexShrink: 0,
              }}>{initials || '?'}</div>
              <div style={{ overflow: 'hidden' }}>
                <div style={{ fontSize: 13, fontWeight: 500, color: '#e6edf3', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{fullName}</div>
                {email && <div style={{ fontSize: 11, color: '#6e7681', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{email}</div>}
              </div>
            </div>
            {roleInfo.badge && (
              <span style={{
                display: 'inline-flex', alignItems: 'center', gap: 5, marginTop: 10,
                fontSize: 10, fontWeight: 600, padding: '3px 9px', borderRadius: 20,
                letterSpacing: 0.5, textTransform: 'uppercase',
                background: roleInfo.bg, color: roleInfo.color, border: `1px solid ${roleInfo.border}`,
              }}>
                <span style={{ width: 5, height: 5, borderRadius: '50%', background: roleInfo.color }} />
                {roleInfo.badge}
              </span>
            )}
          </div>
          <div style={{ padding: 8 }}>
            <button
              onClick={() => { setOpen(false); onLogout(); }}
              onMouseEnter={e => {
                e.currentTarget.style.background = 'rgba(230,57,70,0.1)';
                e.currentTarget.style.color = '#e63946';
                e.currentTarget.style.borderColor = 'rgba(230,57,70,0.4)';
              }}
              onMouseLeave={e => {
                e.currentTarget.style.background = 'none';
                e.currentTarget.style.color = '#8b949e';
                e.currentTarget.style.borderColor = '#30363d';
              }}
              style={{
                display: 'flex', alignItems: 'center', gap: 8, width: '100%',
                padding: '8px 10px', borderRadius: 6, border: '1px solid #30363d',
                background: 'none', color: '#8b949e', fontSize: 12, cursor: 'pointer',
                transition: 'background 0.15s, color 0.15s, border-color 0.15s',
              }}>
              <FiLogOut size={13} />Se déconnecter
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ─── Main component ──────────────────────────────────────────────────────── */
export default function Sidebar() {
  const { keycloak }                    = useKeycloak();
  const { sidebarOpen, toggleSidebar, setSidebarOpen } = useAppStore();
  const [userOpen, setUserOpen]         = useState(false);
  const width                           = useWindowWidth();

  const isMobile  = width < BP_MOBILE;
  const isTablet  = width >= BP_MOBILE && width < BP_COMPACT;

  // Auto-collapse on tablet, auto-hide on mobile (preserve manual override after first resize)
  const prevWidthRef = useRef(width);
  useEffect(() => {
    const prev = prevWidthRef.current;
    prevWidthRef.current = width;

    // Transition into tablet: collapse
    if (width < BP_COMPACT && prev >= BP_COMPACT && sidebarOpen) {
      setSidebarOpen(false);
    }
    // Transition into desktop: expand
    if (width >= BP_COMPACT && prev < BP_COMPACT && !sidebarOpen) {
      setSidebarOpen(true);
    }
    // Transition into mobile: close if open
    if (width < BP_MOBILE && prev >= BP_MOBILE && sidebarOpen) {
      setSidebarOpen(false);
    }
  }, [width]); // eslint-disable-line

  const fullName =
    [keycloak?.tokenParsed?.given_name, keycloak?.tokenParsed?.family_name]
      .filter(Boolean).join(' ')
    || keycloak?.tokenParsed?.preferred_username
    || 'Utilisateur';

  const email    = keycloak?.tokenParsed?.email ?? '';
  const initials = getInitials(fullName);
  const roleInfo = getRoleInfo(keycloak);

  const canAccess = (roles) => roles.length === 0 || roles.some((r) => keycloak?.hasRealmRole(r));

  const handleCollapse = () => {
    if (userOpen) setUserOpen(false);
    toggleSidebar();
  };

  const handleLogout = () => keycloak.logout({ redirectUri: window.location.origin + '/' });

  // On mobile, close sidebar after navigating
  const handleNavigate = () => {
    if (isMobile) setSidebarOpen(false);
  };

  // Mobile: not open → render nothing (AppLayout renders the backdrop separately)
  if (isMobile && !sidebarOpen) return null;

  /* ── Mobile overlay drawer ────────────────────────────────────────── */
  const sidebarStyle = isMobile
    ? {
        position: 'fixed', top: 0, left: 0, height: '100%', width: 240,
        zIndex: 1100, boxShadow: '4px 0 24px rgba(0,0,0,0.6)',
        background: '#0d1117', borderRight: '1px solid #21262d',
        display: 'flex', flexDirection: 'column',
        animation: 'slideInLeft 0.22s cubic-bezier(.4,0,.2,1)',
      }
    : {
        width: sidebarOpen ? 220 : 60,
        background: '#0d1117', borderRight: '1px solid #21262d',
        display: 'flex', flexDirection: 'column', height: '100%', flexShrink: 0,
        transition: 'width 0.22s cubic-bezier(.4,0,.2,1)',
        overflow: (!isMobile && !sidebarOpen) ? 'visible' : 'hidden',
      };

  const compact = !isMobile && !sidebarOpen;

  return (
    <aside style={sidebarStyle}>
      {/* Collapse / expand button */}
      <div style={{
        height: 56, display: 'flex', alignItems: 'center', justifyContent: 'center',
        borderBottom: '1px solid #21262d', flexShrink: 0,
        padding: '0 10px',
      }}>
        <button
          onClick={compact ? toggleSidebar : handleCollapse}
          title={compact ? 'Agrandir' : 'Réduire'}
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
            width: compact ? 32 : '100%', height: 32, borderRadius: 8,
            border: '1px solid #30363d',
            background: '#161b22', color: '#8b949e', cursor: 'pointer',
            fontSize: 11, fontWeight: 600, letterSpacing: '0.04em',
            transition: 'background 0.15s, color 0.15s, border-color 0.15s',
          }}
          onMouseEnter={e => { e.currentTarget.style.background = '#21262d'; e.currentTarget.style.color = '#e6edf3'; e.currentTarget.style.borderColor = '#444c56'; }}
          onMouseLeave={e => { e.currentTarget.style.background = '#161b22'; e.currentTarget.style.color = '#8b949e'; e.currentTarget.style.borderColor = '#30363d'; }}
        >
          {compact ? (
            <FiChevronsRight size={15} />
          ) : (
            <>
              <FiX size={13} />
              Réduire
            </>
          )}
        </button>
      </div>

      {/* Nav */}
      <nav style={{ flex: 1, overflowY: 'auto', padding: compact ? '4px 0' : '8px 0', scrollbarWidth: 'none' }}>
        {NAV_SECTIONS.map((section) => {
          const visible = section.items.filter(({ roles }) => canAccess(roles));
          if (visible.length === 0) return null;
          return (
            <div key={section.label}>
              {!compact && (
                <div style={{
                  fontSize: 10, fontWeight: 700, color: section.color,
                  letterSpacing: '0.8px', textTransform: 'uppercase',
                  padding: '12px 16px 4px', whiteSpace: 'nowrap', opacity: 0.8,
                }}>
                  {section.label}
                </div>
              )}
              {visible.map(({ to, icon: Icon, label }) => (
                <NavItem key={to} to={to} Icon={Icon} label={label}
                  compact={compact} onNavigate={handleNavigate} />
              ))}
              {!compact && <div style={{ height: 1, background: '#21262d', margin: '8px 16px' }} />}
            </div>
          );
        })}
      </nav>

      {/* User panel */}
      <div style={{ borderTop: '1px solid #21262d', flexShrink: 0 }}>
        {compact ? (
          <CollapsedAvatarPopover
            initials={initials} fullName={fullName} email={email}
            roleInfo={roleInfo} onLogout={handleLogout}
          />
        ) : (
          <>
            <div style={{
              overflow: 'hidden',
              maxHeight: userOpen ? 200 : 0,
              transition: 'max-height 0.28s cubic-bezier(.4,0,.2,1)',
            }}>
              <div style={{ padding: '14px 16px 8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                  <div style={{
                    width: 38, height: 38, borderRadius: '50%', background: roleInfo.color,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 13, fontWeight: 700, color: '#fff', flexShrink: 0,
                  }}>{initials || '?'}</div>
                  <div style={{ overflow: 'hidden' }}>
                    <div style={{ fontSize: 13, fontWeight: 500, color: '#e6edf3', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {fullName}
                    </div>
                    {email && (
                      <div style={{ fontSize: 11, color: '#6e7681', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {email}
                      </div>
                    )}
                  </div>
                </div>
                {roleInfo.badge && (
                  <span style={{
                    display: 'inline-flex', alignItems: 'center', gap: 5,
                    fontSize: 10, fontWeight: 600, padding: '3px 9px', borderRadius: 20,
                    letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 4,
                    background: roleInfo.bg, color: roleInfo.color, border: `1px solid ${roleInfo.border}`,
                  }}>
                    <span style={{ width: 5, height: 5, borderRadius: '50%', background: roleInfo.color, flexShrink: 0 }} />
                    {roleInfo.badge}
                  </span>
                )}
              </div>
              <LogoutButton onClick={handleLogout} />
            </div>
            <UserTrigger
              initials={initials} fullName={fullName}
              roleInfo={roleInfo} userOpen={userOpen}
              onClick={() => setUserOpen((p) => !p)}
            />
          </>
        )}
      </div>
    </aside>
  );
}
