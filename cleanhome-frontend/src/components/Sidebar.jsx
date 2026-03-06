import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from 'react-i18next';
import {
  FaTachometerAlt,
  FaUser,
  FaClipboardList,
  FaUsers,
  FaBriefcase,
  FaBell,
  FaHome,
  FaSignOutAlt,
  FaCog,
} from 'react-icons/fa';
import api from '../services/api';

const Sidebar = ({ open, onClose }) => {
  const { user, logout } = useAuth();
  const { t } = useTranslation();
  const location = useLocation();
  const [newOffersCount, setNewOffersCount] = useState(0);
  const [postulationsCount, setPostulationsCount] = useState(0);

  useEffect(() => {
    if (user?.type !== 'nettoyeur') return;
    const fetchCount = async () => {
      // Si on est sur /offres, la page gère le reset du badge
      if (window.location.pathname === '/offres') return;
      try {
        const since = localStorage.getItem('offres_last_visited');
        const url = since
          ? `/reservations/disponibles/count?since=${encodeURIComponent(since)}`
          : '/reservations/disponibles/count';
        const res = await api.get(url);
        setNewOffersCount(res.data.count || 0);
      } catch { /* ignore */ }
    };
    fetchCount();
    const interval = setInterval(fetchCount, 30000);
    const onOffresUpdate = (e) => setNewOffersCount(e.detail);
    window.addEventListener('offres-count-updated', onOffresUpdate);

    // Postulations badge
    const fetchPostulations = async () => {
      try {
        const res = await api.get('/candidatures/mes-postulations/count');
        setPostulationsCount(res.data.count || 0);
      } catch { /* ignore */ }
    };
    fetchPostulations();
    const onPostulationUpdate = () => fetchPostulations();
    window.addEventListener('postulation-added', onPostulationUpdate);

    return () => {
      clearInterval(interval);
      window.removeEventListener('offres-count-updated', onOffresUpdate);
      window.removeEventListener('postulation-added', onPostulationUpdate);
    };
  }, [user]);

  // Rafraîchir le badge à chaque changement de page (sauf sur /offres)
  useEffect(() => {
    if (user?.type !== 'nettoyeur') return;
    if (location.pathname === '/offres') return;
    const since = localStorage.getItem('offres_last_visited');
    const url = since
      ? `/reservations/disponibles/count?since=${encodeURIComponent(since)}`
      : '/reservations/disponibles/count';
    api.get(url)
      .then(res => setNewOffersCount(res.data.count || 0))
      .catch(() => {});
  }, [location.pathname]);

  if (!user) return null;

  const isActive = (path) => location.pathname === path;

  const links = [
    { to: '/', label: t('nav.home'), icon: FaHome },
    ...(user.type === 'client'
      ? [{ to: '/client-dashboard', label: t('nav.dashboard'), icon: FaTachometerAlt }]
      : []),
    ...(user.type === 'nettoyeur'
      ? [
          { to: '/cleaner-dashboard', label: t('nav.dashboard'), icon: FaTachometerAlt },
          { to: '/offres', label: t('nav.offers'), icon: FaBriefcase, badge: newOffersCount, showZero: true },
        ]
      : []),
    { to: '/users', label: t('nav.users'), icon: FaUsers },
    {
      to: '/reservations',
      label: user.type === 'nettoyeur' ? t('nav.postulations') : t('nav.reservations'),
      icon: FaClipboardList,
      badge: user.type === 'nettoyeur' && location.pathname !== '/reservations' ? postulationsCount : 0,
    },
    { to: '/profile', label: t('nav.profile'), icon: FaUser },
    { to: '/notifications', label: t('notifications.title'), icon: FaBell },
  ];

  const navItem = (item) => (
    <Link
      key={item.to}
      to={item.to}
      onClick={onClose}
      className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 ${
        isActive(item.to)
          ? 'bg-blue-600 text-white shadow-md shadow-blue-200'
          : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
      }`}
    >
      <item.icon className={`text-base ${isActive(item.to) ? 'text-white' : 'text-gray-400'}`} />
      <span className="flex-1">{item.label}</span>
      {item.badge !== undefined && (item.badge > 0 || item.showZero) && (
        <span className={`${item.badge > 0 ? 'bg-red-500' : 'bg-gray-400'} text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1`}>
          {item.badge > 99 ? '99+' : item.badge}
        </span>
      )}
    </Link>
  );

  return (
      <aside className="h-full w-64 bg-white border-e border-gray-100 flex flex-col">
        {/* User info */}
        <div className="px-4 py-5 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
              <span className="text-blue-700 font-bold text-sm">
                {user.prenom?.charAt(0)}{user.nom?.charAt(0)}
              </span>
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-gray-900 text-sm truncate">
                {user.prenom} {user.nom}
              </p>
              <p className="text-xs text-gray-500 capitalize">{user.type}</p>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {links.map(navItem)}
        </nav>

        {/* Bottom section */}
        <div className="px-3 py-4 border-t border-gray-100 space-y-1">
          <Link
            to="/profile/edit"
            onClick={onClose}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
              isActive('/profile/edit')
                ? 'bg-blue-600 text-white shadow-md shadow-blue-200'
                : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
            }`}
          >
            <FaCog className={`text-base ${isActive('/profile/edit') ? 'text-white' : 'text-gray-400'}`} />
            <span>{t('profile.edit_title')}</span>
          </Link>
          <button
            onClick={() => {
              logout();
              onClose();
              window.location.href = '/';
            }}
            className="flex items-center gap-3 w-full px-4 py-3 rounded-xl text-sm font-medium text-red-600 hover:bg-red-50 transition-colors"
          >
            <FaSignOutAlt className="text-base" />
            <span>{t('nav.logout')}</span>
          </button>
        </div>
      </aside>
  );
};

export default Sidebar;
