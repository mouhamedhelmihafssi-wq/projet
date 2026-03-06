import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FaBell, FaCheckCircle, FaCheck, FaTrash, FaMoneyBillWave, FaStar, FaUserCheck, FaClipboardCheck, FaBriefcase } from 'react-icons/fa';
import api from '../services/api';

const NOTIF_ICONS = {
  paiement: { icon: FaMoneyBillWave, bg: 'bg-green-100', color: 'text-green-600' },
  evaluation: { icon: FaStar, bg: 'bg-yellow-100', color: 'text-yellow-500' },
  candidature: { icon: FaBriefcase, bg: 'bg-blue-100', color: 'text-blue-600' },
  candidature_acceptee: { icon: FaUserCheck, bg: 'bg-emerald-100', color: 'text-emerald-600' },
  mission_terminee: { icon: FaClipboardCheck, bg: 'bg-purple-100', color: 'text-purple-600' },
  annulation: { icon: FaTrash, bg: 'bg-red-100', color: 'text-red-500' },
};

const Notifications = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchNotifications();
  }, []);

  const fetchNotifications = async () => {
    try {
      const res = await api.get('/notifications');
      setNotifications(res.data.data || []);
    } catch (error) {
      console.error('Erreur:', error);
    } finally {
      setLoading(false);
    }
  };

  const markAsRead = async (notif) => {
    if (!notif.lu) {
      try {
        await api.put(`/notifications/${notif.id}/read`);
        setNotifications(prev => prev.map(n => n.id === notif.id ? { ...n, lu: true } : n));
      } catch { /* ignore */ }
    }
    if (notif.lien) {
      navigate(notif.lien);
    }
  };

  const markAllAsRead = async () => {
    try {
      await api.put('/notifications/read-all');
      setNotifications(prev => prev.map(n => ({ ...n, lu: true })));
    } catch { /* ignore */ }
  };

  const unreadCount = notifications.filter(n => !n.lu).length;

  const getIcon = (type) => {
    const config = NOTIF_ICONS[type] || { icon: FaBell, bg: 'bg-gray-100', color: 'text-gray-500' };
    return config;
  };

  const formatDate = (date) => {
    const d = new Date(date);
    const now = new Date();
    const diffMs = now - d;
    const diffMin = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMin < 1) return t('notifications.just_now');
    if (diffMin < 60) return t('notifications.minutes_ago', { count: diffMin });
    if (diffHours < 24) return t('notifications.hours_ago', { count: diffHours });
    if (diffDays < 7) return t('notifications.days_ago', { count: diffDays });
    return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin h-8 w-8 border-4 border-blue-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="container mx-auto px-4 max-w-2xl">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <img src="/logo.png" alt="Tandhifa" className="h-14" />
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{t('notifications.title')}</h1>
              <p className="text-gray-500 text-sm mt-0.5">
                {unreadCount > 0
                  ? t('notifications.unread_count', { count: unreadCount })
                  : t('notifications.all_read')
                }
              </p>
            </div>
          </div>
          {unreadCount > 0 && (
            <button
              onClick={markAllAsRead}
              className="flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-600 rounded-lg text-sm font-medium hover:bg-blue-100 transition-colors"
            >
              <FaCheck className="text-xs" /> {t('notifications.mark_all_read')}
            </button>
          )}
        </div>

        {/* Notifications list */}
        {notifications.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm text-center py-16">
            <FaBell className="text-5xl text-gray-200 mx-auto mb-4" />
            <p className="text-gray-500 text-lg">{t('notifications.empty')}</p>
            <p className="text-gray-400 text-sm mt-1">{t('notifications.empty_desc')}</p>
          </div>
        ) : (
          <div className="space-y-2">
            {notifications.map((notif) => {
              const iconConfig = getIcon(notif.type_notification);
              const IconComponent = iconConfig.icon;
              return (
                <button
                  key={notif.id}
                  onClick={() => markAsRead(notif)}
                  className={`w-full text-left bg-white rounded-xl shadow-sm p-4 flex items-start gap-4 transition-all hover:shadow-md ${
                    !notif.lu ? 'border-l-4 border-blue-500' : 'border-l-4 border-transparent'
                  }`}
                >
                  <div className={`w-10 h-10 ${iconConfig.bg} rounded-xl flex items-center justify-center flex-shrink-0`}>
                    <IconComponent className={`${iconConfig.color}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className={`text-sm ${!notif.lu ? 'font-bold text-gray-900' : 'font-medium text-gray-700'}`}>
                        {notif.titre}
                      </p>
                      {notif.lu && <FaCheckCircle className="text-gray-300 text-xs flex-shrink-0" />}
                      {!notif.lu && <div className="w-2.5 h-2.5 bg-blue-500 rounded-full flex-shrink-0" />}
                    </div>
                    <p className={`text-sm mt-1 ${!notif.lu ? 'text-gray-700' : 'text-gray-500'}`}>
                      {notif.message}
                    </p>
                    <p className="text-xs text-gray-400 mt-2">
                      {formatDate(notif.date_creation)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default Notifications;
