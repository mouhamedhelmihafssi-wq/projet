import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from 'react-i18next';
import { FaBars, FaTimes, FaSignOutAlt, FaGlobe, FaBell, FaPlus } from 'react-icons/fa';
import { useSidebar } from './AppLayout';
import api from '../services/api';

const LANGUAGES = [
  { code: 'fr', label: 'FR', flag: '\u{1F1EB}\u{1F1F7}' },
  { code: 'en', label: 'EN', flag: '\u{1F1EC}\u{1F1E7}' },
  { code: 'ar', label: 'AR', flag: '\u{1F1F9}\u{1F1F3}' },
];

const Navbar = () => {
  const { user, logout } = useAuth();
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [langOpen, setLangOpen] = useState(false);

  // Notifications
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const notifRef = useRef(null);

  useEffect(() => {
    if (user) {
      fetchUnreadCount();
      const interval = setInterval(fetchUnreadCount, 30000);
      return () => clearInterval(interval);
    }
  }, [user]);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchUnreadCount = async () => {
    try {
      const res = await api.get('/notifications/unread-count');
      setUnreadCount(res.data.count || 0);
    } catch { /* ignore */ }
  };

  const fetchNotifications = async () => {
    try {
      const res = await api.get('/notifications');
      setNotifications(res.data.data || []);
    } catch { /* ignore */ }
  };

  const toggleNotifications = async () => {
    if (!notifOpen) {
      await fetchNotifications();
    }
    setNotifOpen(!notifOpen);
  };

  const markAsRead = async (notif) => {
    if (!notif.lu) {
      try {
        await api.put(`/notifications/${notif.id}/read`);
        setUnreadCount(prev => Math.max(0, prev - 1));
        setNotifications(prev => prev.map(n => n.id === notif.id ? { ...n, lu: true } : n));
      } catch { /* ignore */ }
    }
    if (notif.lien) {
      navigate(notif.lien);
      setNotifOpen(false);
    }
  };

  const markAllAsRead = async () => {
    try {
      await api.put('/notifications/read-all');
      setUnreadCount(0);
      setNotifications(prev => prev.map(n => ({ ...n, lu: true })));
    } catch { /* ignore */ }
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const changeLanguage = (code) => {
    i18n.changeLanguage(code);
    setLangOpen(false);
  };

  const currentLang = LANGUAGES.find(l => l.code === i18n.language) || LANGUAGES[0];

  const LangSwitcher = () => (
    <div className="relative">
      <button
        onClick={() => setLangOpen(!langOpen)}
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-50 transition-colors"
      >
        <FaGlobe className="text-xs" />
        <span>{currentLang.flag} {currentLang.label}</span>
      </button>
      {langOpen && (
        <div className="absolute end-0 top-full mt-1 bg-white rounded-xl shadow-lg border border-gray-100 py-1 min-w-[120px] z-50">
          {LANGUAGES.map((lang) => (
            <button
              key={lang.code}
              onClick={() => changeLanguage(lang.code)}
              className={`w-full flex items-center gap-2 px-4 py-2 text-sm hover:bg-gray-50 transition-colors ${
                i18n.language === lang.code ? 'text-blue-600 font-semibold' : 'text-gray-700'
              }`}
            >
              <span>{lang.flag}</span>
              <span>{lang.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );

  const NotificationBell = () => (
    <div className="relative" ref={notifRef}>
      <button
        onClick={toggleNotifications}
        className="relative p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-50 rounded-lg transition-colors"
      >
        <FaBell className="text-lg" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {notifOpen && (
        <div className="absolute end-0 top-full mt-2 bg-white rounded-xl shadow-xl border border-gray-100 w-80 max-h-96 overflow-hidden z-50">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
            <h3 className="font-semibold text-gray-900 text-sm">{t('notifications.title')}</h3>
            {unreadCount > 0 && (
              <button
                onClick={markAllAsRead}
                className="text-xs text-blue-600 hover:text-blue-800 font-medium"
              >
                {t('notifications.mark_all_read')}
              </button>
            )}
          </div>

          {/* List */}
          <div className="overflow-y-auto max-h-72">
            {notifications.length === 0 ? (
              <div className="text-center py-8">
                <FaBell className="text-3xl text-gray-200 mx-auto mb-2" />
                <p className="text-sm text-gray-400">{t('notifications.empty')}</p>
              </div>
            ) : (
              notifications.slice(0, 10).map(notif => (
                <button
                  key={notif.id}
                  onClick={() => markAsRead(notif)}
                  className={`w-full text-left px-4 py-3 border-b border-gray-50 hover:bg-gray-50 transition-colors ${
                    !notif.lu ? 'bg-blue-50/50' : ''
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {!notif.lu && <div className="w-2 h-2 bg-blue-500 rounded-full mt-1.5 shrink-0" />}
                    <div className={!notif.lu ? '' : 'ml-5'}>
                      <p className={`text-sm ${!notif.lu ? 'font-semibold text-gray-900' : 'text-gray-700'}`}>
                        {notif.titre}
                      </p>
                      <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{notif.message}</p>
                      <p className="text-[10px] text-gray-400 mt-1">
                        {new Date(notif.date_creation).toLocaleDateString('fr-FR', {
                          day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
                        })}
                      </p>
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>

          {/* Voir toutes */}
          <Link
            to="/notifications"
            onClick={() => setNotifOpen(false)}
            className="block text-center py-2.5 text-sm text-blue-600 font-medium hover:bg-blue-50 transition-colors border-t border-gray-100 rounded-b-xl"
          >
            {t('notifications.view_all')}
          </Link>
        </div>
      )}
    </div>
  );

  return (
    <nav className="bg-white/80 backdrop-blur-md border-b border-gray-100 sticky top-0 z-50">
      <div className="container mx-auto px-4">
        <div className="flex justify-between items-center h-16">
          {/* Left: Sidebar toggle + Logo */}
          <div className="flex items-center gap-2">
            {user && <SidebarToggle />}
            <Link to="/" className="flex items-center">
              <img src="/logo.png" alt="Tandhifa" className="h-16" />
            </Link>
          </div>

          {/* Right side */}
          <div className="flex items-center gap-2">
            {user ? (
              <>
                {user.type === 'client' && (
                  <Link
                    to="/reserver"
                    className="hidden sm:flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    <FaPlus className="text-xs" />
                    {t('nav.book')}
                  </Link>
                )}
                <NotificationBell />
                <LangSwitcher />

                <div className="hidden sm:flex items-center gap-3 ms-2 ps-2 border-s border-gray-200">
                  <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                    <span className="text-blue-700 font-semibold text-sm">
                      {user.prenom?.charAt(0)}{user.nom?.charAt(0)}
                    </span>
                  </div>
                  <span className="text-sm text-gray-700 font-medium">{user.prenom}</span>
                  <button
                    onClick={handleLogout}
                    className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                    title={t('nav.logout')}
                  >
                    <FaSignOutAlt />
                  </button>
                </div>
              </>
            ) : (
              <>
                <LangSwitcher />
                <Link to="/login" className="text-gray-600 hover:text-gray-900 px-4 py-2 text-sm font-medium transition-colors">
                  {t('nav.login')}
                </Link>
                <Link to="/register" className="btn-primary !py-2 !px-5 !text-sm">
                  {t('nav.register')}
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};

// Separate component to use useSidebar hook safely
const SidebarToggle = () => {
  const sidebar = useSidebar();
  if (!sidebar) return null;
  const { sidebarOpen, setSidebarOpen } = sidebar;

  return (
    <button
      onClick={() => setSidebarOpen(prev => !prev)}
      className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
      title={sidebarOpen ? 'Masquer le menu' : 'Afficher le menu'}
    >
      {sidebarOpen ? <FaTimes size={20} /> : <FaBars size={20} />}
    </button>
  );
};

export default Navbar;
