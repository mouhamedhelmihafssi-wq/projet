import { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { FaUser, FaEnvelope, FaPhone, FaSave, FaMapMarkerAlt, FaHome, FaCar, FaBuilding, FaTree, FaCheckCircle, FaCrosshairs, FaArrowLeft } from 'react-icons/fa';
import { MdMeetingRoom } from 'react-icons/md';
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import api from '../services/api';

// Fix default marker icon for Leaflet + bundlers
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// Component to handle map clicks
const LocationPicker = ({ onLocationSelect }) => {
  useMapEvents({
    click(e) {
      onLocationSelect(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
};

const SERVICE_OPTIONS = [
  { value: 'maison', icon: FaHome, color: 'blue' },
  { value: 'voiture', icon: FaCar, color: 'green' },
  { value: 'batiment', icon: FaBuilding, color: 'purple' },
  { value: 'bureau', icon: MdMeetingRoom, color: 'orange' },
  { value: 'jardin', icon: FaTree, color: 'emerald' },
];

const EditProfile = () => {
  const { user, login } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isNettoyeur = user?.type === 'nettoyeur';
  const coordsRef = useRef(null);

  const parseSpecialites = () => {
    if (!user?.specialites) return [];
    if (Array.isArray(user.specialites)) return user.specialites;
    try { return JSON.parse(user.specialites); } catch { return []; }
  };

  // Auto-add service from URL param
  const getInitialSpecialites = () => {
    const existing = parseSpecialites();
    const serviceParam = searchParams.get('service');
    if (serviceParam && SERVICE_OPTIONS.some(s => s.value === serviceParam) && !existing.includes(serviceParam)) {
      return [...existing, serviceParam];
    }
    return existing;
  };

  const [formData, setFormData] = useState({
    nom: user?.nom || '',
    prenom: user?.prenom || '',
    email: user?.email || '',
    telephone: user?.telephone || '',
    ville: user?.ville || '',
    region: user?.region || '',
    adresse: user?.adresse || '',
    latitude: user?.latitude || null,
    longitude: user?.longitude || null,
    specialites: getInitialSpecialites(),
    experience_annees: user?.experience_annees || 0,
    description_profil: user?.description_profil || '',
  });
  const [loading, setLoading] = useState(false);

  const serviceFromUrl = searchParams.get('service');

  // Scroll to coordinates section if coming from home page with a service
  useEffect(() => {
    if (serviceFromUrl && isNettoyeur && coordsRef.current) {
      setTimeout(() => {
        coordsRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 300);
    }
  }, [serviceFromUrl, isNettoyeur]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  // Default center: Tunisia
  const defaultCenter = [34.0, 9.0];
  const mapCenter = formData.latitude && formData.longitude
    ? [parseFloat(formData.latitude), parseFloat(formData.longitude)]
    : defaultCenter;

  const handleMapClick = async (lat, lng) => {
    setFormData(prev => ({ ...prev, latitude: lat, longitude: lng }));
    try {
      const res = await fetch(`/nominatim/reverse?format=json&lat=${lat}&lon=${lng}&accept-language=fr`);
      const data = await res.json();
      if (data.address) {
        const ville = data.address.city || data.address.town || data.address.village || data.address.municipality || '';
        const region = data.address.state || data.address.county || '';
        const adresse = data.display_name || '';
        setFormData(prev => ({
          ...prev,
          ville: ville || prev.ville,
          region: region || prev.region,
          adresse: adresse || prev.adresse,
        }));
      }
    } catch { /* ignore geocoding errors */ }
  };

  const handleGeolocate = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => handleMapClick(pos.coords.latitude, pos.coords.longitude),
      () => toast.error(t('profile.geolocation_error'))
    );
  };

  const toggleSpecialite = (value) => {
    setFormData(prev => ({
      ...prev,
      specialites: prev.specialites.includes(value)
        ? prev.specialites.filter(s => s !== value)
        : [...prev.specialites, value]
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const payload = isNettoyeur ? formData : {
        nom: formData.nom,
        prenom: formData.prenom,
        email: formData.email,
        telephone: formData.telephone,
        ville: formData.ville,
        region: formData.region,
        adresse: formData.adresse,
        latitude: formData.latitude,
        longitude: formData.longitude,
      };
      const response = await api.put(`/auth/profile/${user.id}`, payload);
      const updatedUser = response.data.user || response.data.data;
      login(updatedUser, localStorage.getItem('token'));
      toast.success(t('profile.success'));
      navigate('/profile');
    } catch (error) {
      toast.error(t('profile.error'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="container mx-auto px-4 max-w-lg">
        <div className="flex items-center gap-4 mb-6">
          <button onClick={() => navigate('/profile')}
            className="flex items-center gap-2 text-gray-500 hover:text-gray-700 transition-colors">
            <FaArrowLeft className="text-sm" />
          </button>
          <img src="/logo.png" alt="Tandhifa" className="h-14" />
          <h1 className="text-2xl font-bold text-gray-900">{t('profile.edit_title')}</h1>
        </div>

        {/* Banner: service selected from home page */}
        {serviceFromUrl && isNettoyeur && (
          <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 mb-6 flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center flex-shrink-0">
              <FaCheckCircle className="text-blue-600" />
            </div>
            <div>
              <p className="font-semibold text-blue-800 text-sm">
                {t('profile.service_selected', { service: t(`home.service_${serviceFromUrl}`) })}
              </p>
              <p className="text-blue-600 text-xs mt-0.5">{t('profile.complete_coordinates_hint')}</p>
            </div>
          </div>
        )}

        <div className="card">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('auth.last_name')}</label>
                <div className="relative">
                  <FaUser className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
                  <input type="text" name="nom" value={formData.nom} onChange={handleChange}
                    className="input-field pl-11" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('auth.first_name')}</label>
                <input type="text" name="prenom" value={formData.prenom} onChange={handleChange}
                  className="input-field" />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">{t('auth.email')}</label>
              <div className="relative">
                <FaEnvelope className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
                <input type="email" name="email" value={formData.email} onChange={handleChange}
                  className="input-field pl-11" />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">{t('auth.phone')}</label>
              <div className="relative">
                <FaPhone className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
                <input type="tel" name="telephone" value={formData.telephone} onChange={handleChange}
                  className="input-field pl-11" />
              </div>
            </div>

            {/* Coordinates */}
            <div ref={coordsRef} className="border-t border-gray-100 pt-4 mt-4">
              <h3 className="text-sm font-bold text-gray-900 mb-3">{t('profile.coordinates')}</h3>

              {/* Map */}
              {formData.adresse && (
                <div className="flex items-start gap-2 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2 mb-3">
                  <FaMapMarkerAlt className="text-blue-600 text-xs mt-1 flex-shrink-0" />
                  <p className="text-sm text-blue-800 leading-snug">{formData.adresse}</p>
                </div>
              )}
              <div className="rounded-xl overflow-hidden border border-gray-200 mb-4" style={{ height: '250px' }}>
                <MapContainer
                  center={mapCenter}
                  zoom={formData.latitude ? 13 : 6}
                  style={{ height: '100%', width: '100%' }}
                  className="z-0"
                >
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  <LocationPicker onLocationSelect={handleMapClick} />
                  {formData.latitude && formData.longitude && (
                    <Marker position={[parseFloat(formData.latitude), parseFloat(formData.longitude)]} />
                  )}
                </MapContainer>
              </div>
              <button type="button" onClick={handleGeolocate}
                className="flex items-center gap-2 text-xs text-blue-600 hover:text-blue-700 font-medium mb-4 transition-colors">
                <FaCrosshairs className="text-xs" /> {t('profile.use_my_location')}
              </button>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">{t('auth.city')}</label>
                  <div className="relative">
                    <FaMapMarkerAlt className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
                    <input type="text" name="ville" value={formData.ville} onChange={handleChange}
                      placeholder={t('auth.city')} className="input-field pl-11" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">{t('auth.region')}</label>
                  <input type="text" name="region" value={formData.region} onChange={handleChange}
                    placeholder={t('auth.region')} className="input-field" />
                </div>
              </div>
              <div className="mt-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('profile.address')}</label>
                <div className="relative">
                  <FaMapMarkerAlt className="absolute left-4 top-3.5 text-gray-400 text-sm" />
                  <textarea name="adresse" value={formData.adresse} onChange={handleChange}
                    placeholder={t('profile.address_placeholder')} rows="2"
                    className="input-field pl-11 resize-none" />
                </div>
              </div>
            </div>

            {/* Cleaner-specific fields */}
            {isNettoyeur && (
              <>
                <div className="border-t border-gray-100 pt-4 mt-4">
                  <h3 className="text-sm font-bold text-gray-900 mb-3">{t('profile.my_services')}</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {SERVICE_OPTIONS.map(({ value, icon: Icon, color }) => {
                      const selected = formData.specialites.includes(value);
                      return (
                        <button key={value} type="button" onClick={() => toggleSpecialite(value)}
                          className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border-2 text-sm font-medium transition-all ${
                            selected
                              ? `border-${color}-500 bg-${color}-50 text-${color}-700`
                              : 'border-gray-200 text-gray-500 hover:border-gray-300'
                          }`}
                        >
                          <Icon className="text-sm" />
                          {t(`home.service_${value}`)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="border-t border-gray-100 pt-4 mt-4">
                  <h3 className="text-sm font-bold text-gray-900 mb-3">{t('profile.about')}</h3>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">{t('profile.experience')}</label>
                    <input type="number" name="experience_annees" min="0" max="50"
                      value={formData.experience_annees} onChange={handleChange}
                      className="input-field" />
                  </div>
                  <div className="mt-4">
                    <label className="block text-sm font-medium text-gray-700 mb-2">{t('profile.description')}</label>
                    <textarea name="description_profil" value={formData.description_profil} onChange={handleChange}
                      placeholder={t('profile.description_placeholder')} rows="3"
                      className="input-field resize-none" />
                  </div>
                </div>
              </>
            )}

            <button type="submit" disabled={loading}
              className="btn-primary w-full flex items-center justify-center gap-2 !mt-6">
              {loading ? t('profile.saving') : <><FaSave /> {t('profile.save')}</>}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default EditProfile;
