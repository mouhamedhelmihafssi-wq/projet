import { useState, createContext, useContext, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Sidebar from './Sidebar';

const SidebarContext = createContext();

export const useSidebar = () => useContext(SidebarContext);

const PUBLIC_ROUTES = ['/login', '/register'];

// Provider séparé pour que Navbar puisse accéder au contexte
export const SidebarProvider = ({ children }) => {
  const { user } = useAuth();
  const location = useLocation();
  const isHomePage = location.pathname === '/';
  const [sidebarOpen, setSidebarOpen] = useState(() => !isHomePage && window.innerWidth >= 1024);

  const isPublicRoute = PUBLIC_ROUTES.includes(location.pathname);
  const showSidebar = user && !isPublicRoute;

  // Fermer la sidebar sur mobile ou sur la page d'accueil
  useEffect(() => {
    if (location.pathname === '/') {
      setSidebarOpen(false);
    } else if (window.innerWidth < 1024) {
      setSidebarOpen(false);
    } else {
      setSidebarOpen(true);
    }
  }, [location.pathname]);

  return (
    <SidebarContext.Provider value={{ sidebarOpen, setSidebarOpen, showSidebar }}>
      {children}
    </SidebarContext.Provider>
  );
};

// Layout avec sidebar - le contenu glisse
const AppLayout = ({ children }) => {
  const { sidebarOpen, setSidebarOpen, showSidebar } = useSidebar();

  if (!showSidebar) return <>{children}</>;

  return (
    <div className="relative flex-1 overflow-x-hidden">
      {/* Sidebar fixe à gauche */}
      <div
        className={`fixed top-16 start-0 h-[calc(100vh-4rem)] w-64 z-30 transition-transform duration-300 ease-in-out ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      </div>

      {/* Contenu principal qui glisse */}
      <div
        className={`transition-all duration-300 ease-in-out flex flex-col min-h-full ${
          sidebarOpen ? 'ml-64' : 'ml-0'
        }`}
      >
        {children}
      </div>
    </div>
  );
};

export default AppLayout;
