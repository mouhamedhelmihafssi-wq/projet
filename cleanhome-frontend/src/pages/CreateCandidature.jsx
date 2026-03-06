import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { motion, AnimatePresence } from 'framer-motion';
import { FaHome, FaCalendarAlt, FaMoneyBillWave, FaFileAlt, FaBroom, FaCar, FaBuilding, FaTree, FaMapMarkerAlt, FaCrosshairs } from 'react-icons/fa';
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

const LocationPicker = ({ onLocationSelect }) => {
  useMapEvents({
    click(e) {
      onLocationSelect(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
};

const CLEANING_TYPES = [
  { value: 'maison', label: 'Maison', icon: FaHome, activeClass: 'border-blue-500 bg-blue-50 text-blue-700 shadow-md scale-105' },
  { value: 'voiture', label: 'Voiture', icon: FaCar, activeClass: 'border-green-500 bg-green-50 text-green-700 shadow-md scale-105' },
  { value: 'batiment', label: 'Bâtiment', icon: FaBuilding, activeClass: 'border-purple-500 bg-purple-50 text-purple-700 shadow-md scale-105' },
  { value: 'bureau', label: 'Bureau', icon: MdMeetingRoom, activeClass: 'border-orange-500 bg-orange-50 text-orange-700 shadow-md scale-105' },
  { value: 'jardin', label: 'Jardin', icon: FaTree, activeClass: 'border-emerald-500 bg-emerald-50 text-emerald-700 shadow-md scale-105' },
];

const CreateCandidature = () => {
  const { user } = useAuth();
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const typeFromUrl = searchParams.get('type') || '';

  const STORAGE_KEY = 'create_candidature_draft';

  const [formData, setFormData] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return { ...parsed.formData, type_service: typeFromUrl || parsed.formData.type_service };
      } catch { /* ignore */ }
    }
    return {
      titre: '',
      description: '',
      adresse: '',
      ville: '',
      code_postal: '',
      dateDisponibilite: '',
      heure_debut: '',
      budget: '',
      type_service: typeFromUrl,
      latitude: user?.latitude || null,
      longitude: user?.longitude || null,
    };
  });

  const [details, setDetails] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try { return JSON.parse(saved).details || {}; } catch { /* ignore */ }
    }
    return {};
  });
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  // Sauvegarder le brouillon dans localStorage
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ formData, details }));
  }, [formData, details]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleTypeSelect = (type) => {
    setFormData({ ...formData, type_service: type });
    setDetails({});
  };

  const handleDetailChange = (e) => {
    const { name, value, type, checked } = e.target;
    setDetails({ ...details, [name]: type === 'checkbox' ? checked : value });
  };

  // Default center: Tunisia or user's position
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
        const adresse = data.display_name || '';
        const code_postal = data.address.postcode || '';
        setFormData(prev => ({
          ...prev,
          ville: ville || prev.ville,
          adresse: adresse || prev.adresse,
          code_postal: code_postal || prev.code_postal,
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

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.type_service) {
      toast.error(t('create.choose_type_error'));
      return;
    }

    setLoading(true);

    try {
      await api.post('/reservations', {
        type_service: formData.type_service,
        description: formData.description,
        adresse_service: formData.adresse,
        ville: formData.ville,
        code_postal: formData.code_postal,
        date_service: formData.dateDisponibilite,
        heure_debut: formData.heure_debut,
        prix_propose: formData.budget,
        titre: formData.titre,
        latitude: formData.latitude,
        longitude: formData.longitude,
        details,
      });
      localStorage.removeItem(STORAGE_KEY);
      toast.success(t('create.success'));
      navigate('/client-dashboard');
    } catch (error) {
      toast.error(error.response?.data?.message || t('create.error'));
    } finally {
      setLoading(false);
    }
  };

  const renderDetails = () => {
    switch (formData.type_service) {
      case 'maison':
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-gray-700 font-medium mb-1">{t('form.rooms')}</label>
              <input type="number" name="nombre_chambres" min="1" value={details.nombre_chambres || ''} onChange={handleDetailChange}
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition" required />
            </div>
            <div>
              <label className="block text-gray-700 font-medium mb-1">{t('form.floors')}</label>
              <input type="number" name="nombre_etages" min="1" value={details.nombre_etages || ''} onChange={handleDetailChange}
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition" required />
            </div>
            <div>
              <label className="block text-gray-700 font-medium mb-1">{t('form.bathrooms')}</label>
              <input type="number" name="nombre_salles_bain" min="1" value={details.nombre_salles_bain || ''} onChange={handleDetailChange}
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition" required />
            </div>
            <div>
              <label className="block text-gray-700 font-medium mb-1">{t('form.service_type')}</label>
              <select name="type_service_detail" value={details.type_service_detail || ''} onChange={handleDetailChange}
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition" required>
                <option value="">{t('form.choose')}</option>
                <option value="grand_menage">{t('form.deep_cleaning')}</option>
                <option value="rangement">{t('form.tidying')}</option>
              </select>
            </div>
          </div>
        );

      case 'voiture':
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-gray-700 font-medium mb-1">{t('form.model')}</label>
              <input type="text" name="nom_voiture" value={details.nom_voiture || ''} onChange={handleDetailChange}
                placeholder="Ex: Peugeot 308"
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition" required />
            </div>
            <div>
              <label className="block text-gray-700 font-medium mb-1">{t('form.car_type')}</label>
              <select name="type_voiture" value={details.type_voiture || ''} onChange={handleDetailChange}
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition" required>
                <option value="">{t('form.choose')}</option>
                <option value="standard">{t('form.standard')}</option>
                <option value="4x4">4x4</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-gray-700 font-medium mb-1">{t('form.cleaning_zone')}</label>
              <select name="zone_nettoyage" value={details.zone_nettoyage || ''} onChange={handleDetailChange}
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition" required>
                <option value="">{t('form.choose')}</option>
                <option value="exterieur">{t('form.exterior')}</option>
                <option value="interieur">{t('form.interior')}</option>
                <option value="les_deux">{t('form.both')}</option>
              </select>
            </div>
          </div>
        );

      case 'batiment':
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-gray-700 font-medium mb-1">{t('form.floors')}</label>
              <input type="number" name="nombre_etages" min="1" value={details.nombre_etages || ''} onChange={handleDetailChange}
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition" required />
            </div>
            <div className="flex items-center gap-3 pt-6">
              <input type="checkbox" name="avec_ascenseur" checked={details.avec_ascenseur || false} onChange={handleDetailChange}
                className="w-5 h-5 text-purple-600 rounded focus:ring-purple-500" />
              <label className="text-gray-700 font-medium">{t('form.with_elevator')}</label>
            </div>
          </div>
        );

      case 'bureau':
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-gray-700 font-medium mb-1">{t('form.surface')}</label>
              <input type="number" name="surface" min="1" step="0.01" value={details.surface || ''} onChange={handleDetailChange}
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent transition" required />
            </div>
            <div>
              <label className="block text-gray-700 font-medium mb-1">{t('form.service_type')}</label>
              <select name="type_service_detail" value={details.type_service_detail || ''} onChange={handleDetailChange}
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent transition" required>
                <option value="">{t('form.choose')}</option>
                <option value="grand_menage">{t('form.deep_cleaning')}</option>
                <option value="rangement">{t('form.tidying')}</option>
              </select>
            </div>
            <div className="flex items-center gap-3">
              <input type="checkbox" name="avec_cuisine" checked={details.avec_cuisine || false} onChange={handleDetailChange}
                className="w-5 h-5 text-orange-600 rounded focus:ring-orange-500" />
              <label className="text-gray-700 font-medium">{t('form.with_kitchen')}</label>
            </div>
            <div className="flex items-center gap-3">
              <input type="checkbox" name="avec_toilette" checked={details.avec_toilette || false} onChange={handleDetailChange}
                className="w-5 h-5 text-orange-600 rounded focus:ring-orange-500" />
              <label className="text-gray-700 font-medium">{t('form.with_toilet')}</label>
            </div>
          </div>
        );

      case 'jardin':
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-gray-700 font-medium mb-1">{t('form.surface')}</label>
              <input type="number" name="surface" min="1" step="0.01" value={details.surface || ''} onChange={handleDetailChange}
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition" required />
            </div>
            <div>
              <label className="block text-gray-700 font-medium mb-1">{t('form.service_type')}</label>
              <select name="type_service_detail" value={details.type_service_detail || ''} onChange={handleDetailChange}
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition" required>
                <option value="">{t('form.choose')}</option>
                <option value="inclure_tout">{t('form.include_all')}</option>
                <option value="une_par_choix">{t('form.choose_services')}</option>
              </select>
            </div>
            <div className="flex items-center gap-3">
              <input type="checkbox" name="avec_gazon" checked={details.avec_gazon || false} onChange={handleDetailChange}
                className="w-5 h-5 text-emerald-600 rounded focus:ring-emerald-500" />
              <label className="text-gray-700 font-medium">{t('form.lawn')}</label>
            </div>
            <div className="flex items-center gap-3">
              <input type="checkbox" name="avec_arbres" checked={details.avec_arbres || false} onChange={handleDetailChange}
                className="w-5 h-5 text-emerald-600 rounded focus:ring-emerald-500" />
              <label className="text-gray-700 font-medium">{t('form.trees')}</label>
            </div>
            <div className="flex items-center gap-3">
              <input type="checkbox" name="avec_piscine" checked={details.avec_piscine || false} onChange={handleDetailChange}
                className="w-5 h-5 text-emerald-600 rounded focus:ring-emerald-500" />
              <label className="text-gray-700 font-medium">{t('form.pool')}</label>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-12">
      <div className="container mx-auto px-4 max-w-3xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-2xl shadow-xl p-8"
        >
          <h1 className="text-3xl font-bold mb-2 text-gray-800">
            <FaBroom className="inline mr-2 text-blue-600" />
            {t('create.title')}
          </h1>
          <p className="text-gray-600 mb-8">
            {t('create.subtitle')}
          </p>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Type de nettoyage */}
            <div>
              <label className="flex items-center gap-2 text-gray-700 font-semibold mb-3">
                <FaBroom className="text-blue-600" />
                {t('create.cleaning_type')}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                {CLEANING_TYPES.map(({ value, label, icon: Icon, activeClass }) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => handleTypeSelect(value)}
                    className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all duration-200 ${
                      formData.type_service === value
                        ? activeClass
                        : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50 text-gray-600'
                    }`}
                  >
                    <Icon className="text-2xl" />
                    <span className="text-sm font-medium">{t(`home.service_${value}`)}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Dynamic detail fields */}
            <AnimatePresence mode="wait">
              {formData.type_service && (
                <motion.div
                  key={formData.type_service}
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="bg-gray-50 rounded-xl p-5 border border-gray-200"
                >
                  <h3 className="font-semibold text-gray-700 mb-4">
                    {t('create.details')} - {t(`home.service_${formData.type_service}`)}
                  </h3>
                  {renderDetails()}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Titre */}
            <div>
              <label className="flex items-center gap-2 text-gray-700 font-semibold mb-2">
                <FaFileAlt className="text-blue-600" />
                {t('create.mission_title')}
              </label>
              <input
                type="text"
                name="titre"
                value={formData.titre}
                onChange={handleChange}
                placeholder={t('create.mission_title_placeholder')}
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                required
              />
            </div>

            {/* Description */}
            <div>
              <label className="flex items-center gap-2 text-gray-700 font-semibold mb-2">
                <FaFileAlt className="text-blue-600" />
                {t('create.description')}
              </label>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleChange}
                placeholder={t('create.description_placeholder')}
                rows="4"
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition resize-none"
                required
              />
            </div>

            {/* Position sur la carte */}
            <div>
              <label className="flex items-center gap-2 text-gray-700 font-semibold mb-3">
                <FaMapMarkerAlt className="text-blue-600" />
                {t('create.service_location')}
              </label>
              <div className="rounded-xl overflow-hidden border-2 border-gray-200 mb-3" style={{ height: '280px' }}>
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
                className="flex items-center gap-2 text-sm text-blue-600 hover:text-blue-700 font-medium mb-3 transition-colors">
                <FaCrosshairs className="text-xs" /> {t('profile.use_my_location')}
              </button>
              {formData.adresse && (
                <div className="flex items-start gap-2 bg-blue-50 border border-blue-200 rounded-lg px-4 py-3">
                  <FaMapMarkerAlt className="text-blue-600 text-sm mt-0.5 flex-shrink-0" />
                  <p className="text-sm text-blue-800 leading-snug">{formData.adresse}</p>
                </div>
              )}
            </div>

            {/* Adresse */}
            <div>
              <label className="flex items-center gap-2 text-gray-700 font-semibold mb-2">
                <FaHome className="text-blue-600" />
                {t('create.address')}
              </label>
              <input
                type="text"
                name="adresse"
                value={formData.adresse}
                onChange={handleChange}
                placeholder={t('create.address_placeholder')}
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                required
              />
            </div>

            {/* Ville + Code postal */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-gray-700 font-semibold mb-2">{t('auth.city')}</label>
                <input
                  type="text"
                  name="ville"
                  value={formData.ville}
                  onChange={handleChange}
                  placeholder={t('auth.city')}
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                  required
                />
              </div>
              <div>
                <label className="block text-gray-700 font-semibold mb-2">{t('create.postal_code')}</label>
                <input
                  type="text"
                  name="code_postal"
                  value={formData.code_postal}
                  onChange={handleChange}
                  placeholder="Ex: 1000"
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                  required
                />
              </div>
            </div>

            {/* Date + Heure */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="flex items-center gap-2 text-gray-700 font-semibold mb-2">
                  <FaCalendarAlt className="text-blue-600" />
                  {t('create.date')}
                </label>
                <input
                  type="date"
                  name="dateDisponibilite"
                  value={formData.dateDisponibilite}
                  onChange={handleChange}
                  min={new Date().toISOString().split('T')[0]}
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                  required
                />
              </div>
              <div>
                <label className="block text-gray-700 font-semibold mb-2">{t('create.time')}</label>
                <input
                  type="time"
                  name="heure_debut"
                  value={formData.heure_debut}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                  required
                />
              </div>
            </div>

            {/* Budget */}
            <div>
              <label className="flex items-center gap-2 text-gray-700 font-semibold mb-2">
                <FaMoneyBillWave className="text-blue-600" />
                {t('create.budget')}
              </label>
              <input
                type="number"
                name="budget"
                value={formData.budget}
                onChange={handleChange}
                placeholder="Ex: 150"
                min="0"
                step="0.01"
                className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                required
              />
            </div>

            {/* Buttons */}
            <div className="flex gap-4 pt-4">
              <button
                type="submit"
                disabled={loading}
                className="flex-1 bg-gradient-to-r from-blue-600 to-blue-700 text-white py-4 rounded-lg font-bold text-lg hover:from-blue-700 hover:to-blue-800 transform hover:scale-105 transition-all shadow-lg disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    {t('create.creating')}
                  </span>
                ) : (
                  t('create.submit')
                )}
              </button>
              <button
                type="button"
                onClick={() => navigate('/client-dashboard')}
                className="px-8 py-4 border-2 border-gray-300 text-gray-700 rounded-lg font-semibold hover:bg-gray-50 transition"
              >
                {t('client.cancel')}
              </button>
            </div>
          </form>
        </motion.div>

        {/* Info Box */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="mt-8 bg-blue-50 border-2 border-blue-200 rounded-lg p-6"
        >
          <h3 className="font-bold text-blue-900 mb-2">{t('create.tips_title')}</h3>
          <ul className="space-y-2 text-blue-800">
            <li>- {t('create.tip1')}</li>
            <li>- {t('create.tip2')}</li>
            <li>- {t('create.tip3')}</li>
            <li>- {t('create.tip4')}</li>
            <li>- {t('create.tip5')}</li>
          </ul>
        </motion.div>
      </div>
    </div>
  );
};

export default CreateCandidature;
