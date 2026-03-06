import { useAuth } from '../context/AuthContext';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { FaUser, FaEnvelope, FaPhone, FaMapMarkerAlt, FaHome, FaCar, FaBuilding, FaTree, FaPen } from 'react-icons/fa';
import { MdMeetingRoom } from 'react-icons/md';
import { MapContainer, TileLayer, Marker } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix default marker icon for Leaflet + bundlers
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const SERVICE_ICONS = {
  maison: { icon: FaHome, color: 'blue' },
  voiture: { icon: FaCar, color: 'green' },
  batiment: { icon: FaBuilding, color: 'purple' },
  bureau: { icon: MdMeetingRoom, color: 'orange' },
  jardin: { icon: FaTree, color: 'emerald' },
};

const Profile = () => {
  const { user } = useAuth();
  const { t } = useTranslation();
  const isNettoyeur = user?.type === 'nettoyeur';

  const parseSpecialites = () => {
    if (!user?.specialites) return [];
    if (Array.isArray(user.specialites)) return user.specialites;
    try { return JSON.parse(user.specialites); } catch { return []; }
  };

  const specialites = parseSpecialites();

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="container mx-auto px-4 max-w-lg">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <img src="/logo.png" alt="Tandhifa" className="h-14" />
            <h1 className="text-2xl font-bold text-gray-900">{t('profile.title')}</h1>
          </div>
          <Link to="/profile/edit"
            className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-medium hover:bg-blue-700 transition-colors">
            <FaPen className="text-xs" /> {t('profile.edit')}
          </Link>
        </div>

        <div className="card">
          {/* Avatar */}
          <div className="flex items-center gap-4 mb-8 pb-6 border-b border-gray-100">
            <div className="w-16 h-16 bg-blue-100 rounded-2xl flex items-center justify-center">
              <span className="text-blue-700 font-bold text-xl">
                {user?.prenom?.charAt(0)}{user?.nom?.charAt(0)}
              </span>
            </div>
            <div>
              <h2 className="font-bold text-gray-900 text-lg">{user?.prenom} {user?.nom}</h2>
              <span className="badge badge-blue capitalize">{user?.type}</span>
            </div>
          </div>

          {/* Personal info */}
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-gray-50 rounded-xl p-4">
                <div className="flex items-center gap-2 text-xs text-gray-500 mb-1">
                  <FaUser className="text-gray-400" /> {t('auth.last_name')}
                </div>
                <p className="text-sm font-medium text-gray-900">{user?.nom || '-'}</p>
              </div>
              <div className="bg-gray-50 rounded-xl p-4">
                <div className="flex items-center gap-2 text-xs text-gray-500 mb-1">
                  <FaUser className="text-gray-400" /> {t('auth.first_name')}
                </div>
                <p className="text-sm font-medium text-gray-900">{user?.prenom || '-'}</p>
              </div>
            </div>

            <div className="bg-gray-50 rounded-xl p-4">
              <div className="flex items-center gap-2 text-xs text-gray-500 mb-1">
                <FaEnvelope className="text-gray-400" /> {t('auth.email')}
              </div>
              <p className="text-sm font-medium text-gray-900">{user?.email || '-'}</p>
            </div>

            <div className="bg-gray-50 rounded-xl p-4">
              <div className="flex items-center gap-2 text-xs text-gray-500 mb-1">
                <FaPhone className="text-gray-400" /> {t('auth.phone')}
              </div>
              <p className="text-sm font-medium text-gray-900">{user?.telephone || '-'}</p>
            </div>
          </div>

          {/* Coordinates */}
          <div className="border-t border-gray-100 pt-4 mt-6">
            <h3 className="text-sm font-bold text-gray-900 mb-3">{t('profile.coordinates')}</h3>

            {user?.latitude && user?.longitude && (
              <div className="rounded-xl overflow-hidden border border-gray-200 mb-4" style={{ height: '180px' }}>
                <MapContainer
                  center={[parseFloat(user.latitude), parseFloat(user.longitude)]}
                  zoom={13}
                  style={{ height: '100%', width: '100%' }}
                  zoomControl={false}
                  dragging={false}
                  scrollWheelZoom={false}
                  className="z-0"
                >
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  <Marker position={[parseFloat(user.latitude), parseFloat(user.longitude)]} />
                </MapContainer>
              </div>
            )}

            <div className="bg-gray-50 rounded-xl p-4 space-y-2">
              <div className="flex items-center gap-2 text-sm">
                <FaMapMarkerAlt className="text-gray-400 text-xs" />
                <span className="text-gray-700 font-medium">{user?.ville || '-'}</span>
                <span className="text-gray-400">-</span>
                <span className="text-gray-700">{user?.region || '-'}</span>
              </div>
              {user?.adresse && (
                <p className="text-xs text-gray-500 pl-5">{user.adresse}</p>
              )}
            </div>
          </div>

          {/* Cleaner-specific: Services */}
          {isNettoyeur && specialites.length > 0 && (
            <div className="border-t border-gray-100 pt-4 mt-6">
              <h3 className="text-sm font-bold text-gray-900 mb-3">{t('profile.my_services')}</h3>
              <div className="flex flex-wrap gap-2">
                {specialites.map(value => {
                  const svc = SERVICE_ICONS[value];
                  if (!svc) return null;
                  const Icon = svc.icon;
                  return (
                    <span key={value}
                      className={`flex items-center gap-2 px-3 py-2 rounded-xl border-2 border-${svc.color}-500 bg-${svc.color}-50 text-${svc.color}-700 text-sm font-medium`}>
                      <Icon className="text-sm" />
                      {t(`home.service_${value}`)}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {/* Cleaner-specific: About */}
          {isNettoyeur && (
            <div className="border-t border-gray-100 pt-4 mt-6">
              <h3 className="text-sm font-bold text-gray-900 mb-3">{t('profile.about')}</h3>
              <div className="bg-gray-50 rounded-xl p-4 space-y-2">
                {user?.experience_annees > 0 && (
                  <p className="text-sm text-gray-700">
                    <span className="font-medium">{user.experience_annees}</span> {t('client.years_exp')}
                  </p>
                )}
                {user?.description_profil ? (
                  <p className="text-xs text-gray-500 leading-relaxed">{user.description_profil}</p>
                ) : (
                  <p className="text-xs text-gray-400 italic">{t('profile.no_description')}</p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Profile;
