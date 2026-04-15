import { Navbar }    from './NavBar';
import Sidebar       from './Sidebar';
import useAppStore   from '../store/useAppStore';
import useWindowWidth from '../hooks/useWindowWidth';

export default function AppLayout({ children }) {
  const { sidebarOpen, setSidebarOpen } = useAppStore();
  const width    = useWindowWidth();
  const isMobile = width < 768;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: '#0d1117' }}>
      <Navbar />

      <div style={{ display: 'flex', flex: 1, overflow: 'hidden', position: 'relative' }}>
        {/* Mobile backdrop — tap to close sidebar */}
        {isMobile && sidebarOpen && (
          <div
            onClick={() => setSidebarOpen(false)}
            style={{
              position: 'fixed', inset: 0, zIndex: 1099,
              background: 'rgba(0,0,0,0.55)',
              backdropFilter: 'blur(2px)',
            }}
          />
        )}

        <Sidebar />

        <main style={{
          flex: 1,
          overflow: 'auto',
          padding: isMobile ? '12px' : width < 1024 ? '16px' : '20px 24px',
          minWidth: 0,   /* prevent flex blowout */
          background: '#111720',
        }}>
          {children}
        </main>
      </div>
    </div>
  );
}
