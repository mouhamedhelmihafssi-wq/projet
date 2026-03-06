import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { FaBriefcase, FaMapMarkerAlt, FaCalendarAlt, FaMoneyBillWave, FaSearch, FaHome, FaCar, FaBuilding, FaTree, FaTimes, FaUser, FaClock, FaInfoCircle, FaArrowLeft, FaPhone, FaEnvelope, FaTable, FaTh } from 'react-icons/fa';
import { MdMeetingRoom } from 'react-icons/md';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import api from '../services/api';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const SERVICE_TYPES = [
  { value: 'maison', label: 'Maison', icon: FaHome, bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-700', activeBg: 'bg-blue-600', activeText: 'text-white' },
  { value: 'voiture', label: 'Voiture', icon: FaCar, bg: 'bg-green-50', border: 'border-green-200', text: 'text-green-700', activeBg: 'bg-green-600', activeText: 'text-white' },
  { value: 'batiment', label: 'Bâtiment', icon: FaBuilding, bg: 'bg-purple-50', border: 'border-purple-200', text: 'text-purple-700', activeBg: 'bg-purple-600', activeText: 'text-white' },
  { value: 'bureau', label: 'Bureau', icon: MdMeetingRoom, bg: 'bg-orange-50', border: 'border-orange-200', text: 'text-orange-700', activeBg: 'bg-orange-600', activeText: 'text-white' },
  { value: 'jardin', label: 'Jardin', icon: FaTree, bg: 'bg-emerald-50', border: 'border-emerald-200', text: 'text-emerald-700', activeBg: 'bg-emerald-600', activeText: 'text-white' },
];

const Offres = () => {
  const { user } = useAuth();
  const { t } = useTranslation();
  const [offres, setOffres] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState('');
  const [filterCity, setFilterCity] = useState('');
  const [search, setSearch] = useState('');
  const [selectedOffre, setSelectedOffre] = useState(null);
  const [postulerModal, setPostulerModal] = useState(null);
  const [postulerData, setPostulerData] = useState({ prix_propose: '', message_motivation: '' });
  const [submitting, setSubmitting] = useState(false);
  const [showClientContact, setShowClientContact] = useState(false);
  const [viewMode, setViewMode] = useState('cards'); // 'cards' | 'table'

  useEffect(() => {
    // Marquer la visite → reset le badge notification
    localStorage.setItem('offres_last_visited', new Date().toISOString());
    window.dispatchEvent(new CustomEvent('offres-count-updated', { detail: 0 }));
    fetchOffres();
    api.put('/notifications/read-type', { type_notification: 'nouvelle_offre' }).catch(() => {});
  }, []);

  const fetchOffres = async () => {
    try {
      const res = await api.get('/reservations/disponibles');
      const data = res.data.data || [];
      setOffres(data);
    } catch (error) {
      console.error('Erreur:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePostuler = async (e) => {
    e.preventDefault();
    if (!postulerData.prix_propose) {
      toast.error(t('cleaner.enter_price'));
      return;
    }
    setSubmitting(true);
    try {
      await api.post('/candidatures', {
        reservation_id: postulerModal.id,
        prix_propose: postulerData.prix_propose,
        message_motivation: postulerData.message_motivation,
      });
      toast.success(t('cleaner.application_sent'));
      setPostulerModal(null);
      fetchOffres();
      window.dispatchEvent(new CustomEvent('postulation-added'));
    } catch (error) {
      toast.error(error.response?.data?.message || t('cleaner.application_error'));
    } finally {
      setSubmitting(false);
    }
  };

  // Parse specialités du nettoyeur
  const parseSpecialites = () => {
    if (!user?.specialites) return [];
    if (Array.isArray(user.specialites)) return user.specialites;
    try { return JSON.parse(user.specialites); } catch { return []; }
  };
  const userSpecialites = parseSpecialites();

  // Filtrer les services disponibles selon les spécialités
  const availableServiceTypes = userSpecialites.length > 0
    ? SERVICE_TYPES.filter(s => userSpecialites.includes(s.value))
    : SERVICE_TYPES;

  // Filtrer les offres par spécialités du nettoyeur
  const offresBySpecialite = userSpecialites.length > 0
    ? offres.filter(o => userSpecialites.includes(o.type_service?.toLowerCase()))
    : offres;

  // Get unique cities for filter
  const cities = [...new Set(offresBySpecialite.map(o => o.ville).filter(Boolean))].sort();

  // Filter offres
  const filtered = offresBySpecialite.filter(o => {
    if (filterType && o.type_service?.toLowerCase() !== filterType) return false;
    if (filterCity && o.ville !== filterCity) return false;
    if (search) {
      const q = search.toLowerCase();
      const matches = (o.titre || '').toLowerCase().includes(q)
        || (o.type_service || '').toLowerCase().includes(q)
        || (o.ville || '').toLowerCase().includes(q)
        || (o.adresse_service || '').toLowerCase().includes(q)
        || (o.client_prenom || '').toLowerCase().includes(q)
        || (o.client_nom || '').toLowerCase().includes(q);
      if (!matches) return false;
    }
    return true;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin h-8 w-8 border-4 border-blue-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="container mx-auto px-4">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <img src="/logo.png" alt="Tandhifa" className="h-14" />
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-gray-900">{t('offers.title')}</h1>
            <p className="text-gray-500 mt-1">{t('offers.subtitle', { count: filtered.length })}</p>
          </div>
        </div>

        {/* Filters */}
        <div className="card !p-4 mb-6">
          {/* Service type filter chips */}
          <div className="flex flex-wrap gap-2 mb-4">
            <button
              onClick={() => setFilterType('')}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                !filterType ? 'bg-blue-600 text-white shadow-md' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {t('offers.all')} ({offresBySpecialite.length})
            </button>
            {availableServiceTypes.map(({ value, icon: Icon, activeBg, activeText, bg, text }) => {
              const count = offresBySpecialite.filter(o => o.type_service?.toLowerCase() === value).length;
              const isActive = filterType === value;
              return (
                <button
                  key={value}
                  onClick={() => setFilterType(isActive ? '' : value)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                    isActive ? `${activeBg} ${activeText} shadow-md` : `${bg} ${text} hover:shadow-sm`
                  }`}
                >
                  <Icon className="text-xs" />
                  {t(`home.service_${value}`)} ({count})
                </button>
              );
            })}
          </div>

          {/* Search + city filter */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('offers.search_placeholder')}
                className="input-field pl-11 !py-2.5"
              />
            </div>
            <select
              value={filterCity}
              onChange={(e) => setFilterCity(e.target.value)}
              className="input-field !py-2.5 sm:w-48"
            >
              <option value="">{t('offers.all_cities')}</option>
              {cities.map(city => (
                <option key={city} value={city}>{city}</option>
              ))}
            </select>
          </div>
        </div>

        {/* View toggle */}
        <div className="flex justify-end mb-4">
          <div className="flex bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
            <button
              onClick={() => setViewMode('cards')}
              className={`flex items-center gap-2 px-4 py-2 text-sm font-medium transition-colors ${viewMode === 'cards' ? 'bg-blue-600 text-white' : 'text-gray-500 hover:bg-gray-50'}`}
            >
              <FaTh className="text-xs" /> Cartes
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`flex items-center gap-2 px-4 py-2 text-sm font-medium transition-colors ${viewMode === 'table' ? 'bg-blue-600 text-white' : 'text-gray-500 hover:bg-gray-50'}`}
            >
              <FaTable className="text-xs" /> Tableau
            </button>
          </div>
        </div>

        {/* Offres list */}
        {filtered.length === 0 ? (
          <div className="card text-center py-16">
            <FaBriefcase className="text-5xl text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500 text-lg">{t('offers.no_offers')}</p>
            <p className="text-gray-400 text-sm mt-1">{t('offers.no_offers_hint')}</p>
          </div>
        ) : viewMode === 'table' ? (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">ID</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Type</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Client</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Ville</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Date</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Prix</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filtered.map((offre) => {
                  const serviceType = SERVICE_TYPES.find(s => s.value === offre.type_service?.toLowerCase());
                  return (
                    <tr key={offre.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3 text-gray-400 font-mono">#{offre.id}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          {serviceType && <serviceType.icon className={`${serviceType.text} text-xs`} />}
                          <span className="capitalize text-gray-700">{offre.type_service || '—'}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-gray-700">{offre.client_prenom} {offre.client_nom}</td>
                      <td className="px-4 py-3 text-gray-700">{offre.ville || '—'}</td>
                      <td className="px-4 py-3 text-gray-700">
                        {offre.date_service ? new Date(offre.date_service).toLocaleDateString('fr-FR') : '—'}
                      </td>
                      <td className="px-4 py-3 font-semibold text-blue-600">
                        {offre.prix_propose ? `${parseFloat(offre.prix_propose).toFixed(2)} DT` : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-2">
                          <button
                            onClick={() => { setSelectedOffre(offre); setShowClientContact(false); }}
                            className="px-3 py-1 bg-gray-100 text-gray-700 rounded-lg text-xs font-medium hover:bg-gray-200 transition-colors"
                          >
                            Voir
                          </button>
                          <button
                            onClick={() => { setPostulerModal(offre); setPostulerData({ prix_propose: '', message_motivation: '' }); }}
                            className="px-3 py-1 bg-blue-600 text-white rounded-lg text-xs font-medium hover:bg-blue-700 transition-colors"
                          >
                            Postuler
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filtered.map((offre) => {
              const serviceType = SERVICE_TYPES.find(s => s.value === offre.type_service?.toLowerCase());
              return (
                <div key={offre.id}
                  onClick={() => { setSelectedOffre(offre); setShowClientContact(false); }}
                  className="card !p-5 hover:shadow-lg transition-shadow cursor-pointer">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      {serviceType && (
                        <div className={`w-10 h-10 ${serviceType.bg} rounded-xl flex items-center justify-center`}>
                          <serviceType.icon className={`${serviceType.text}`} />
                        </div>
                      )}
                      <div>
                        <h3 className="font-semibold text-gray-900 text-sm leading-snug">
                          {offre.titre || offre.type_service}
                        </h3>
                        <span className={`inline-block mt-1 text-xs font-medium px-2 py-0.5 rounded-full ${serviceType?.bg || 'bg-gray-100'} ${serviceType?.text || 'text-gray-600'} capitalize`}>
                          {t(`home.service_${offre.type_service?.toLowerCase()}`)}
                        </span>
                      </div>
                    </div>
                    {offre.prix_propose && (
                      <span className="text-lg font-bold text-blue-600 whitespace-nowrap">{offre.prix_propose} DT</span>
                    )}
                  </div>

                  {offre.commentaire_client && offre.commentaire_client !== offre.type_service && (
                    <p className="text-sm text-gray-600 mb-3 line-clamp-2">{offre.commentaire_client}</p>
                  )}

                  <div className="flex flex-wrap gap-3 text-xs text-gray-500">
                    {(offre.ville || offre.adresse_service) && (
                      <span className="flex items-center gap-1">
                        <FaMapMarkerAlt className="text-gray-400" />
                        {offre.ville || offre.adresse_service}
                      </span>
                    )}
                    {offre.date_service && (
                      <span className="flex items-center gap-1">
                        <FaCalendarAlt className="text-gray-400" />
                        {new Date(offre.date_service).toLocaleDateString('fr-FR')}
                      </span>
                    )}
                    {offre.heure_debut && (
                      <span className="flex items-center gap-1">
                        <FaClock className="text-gray-400" />
                        {offre.heure_debut}
                      </span>
                    )}
                    {offre.client_prenom && (
                      <span className="flex items-center gap-1">
                        <FaUser className="text-gray-400" />
                        {offre.client_prenom} {offre.client_nom}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Modal Détails Offre */}
        {selectedOffre && !postulerModal && (() => {
          const st = SERVICE_TYPES.find(s => s.value === selectedOffre.type_service?.toLowerCase());
          const rawLat = parseFloat(selectedOffre.latitude || selectedOffre.client_latitude);
          const rawLng = parseFloat(selectedOffre.longitude || selectedOffre.client_longitude);
          const hasCoords = !isNaN(rawLat) && !isNaN(rawLng) && rawLat !== 0 && rawLng !== 0;
          const lat = rawLat;
          const lng = rawLng;
          return (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
              <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-xl">
                {/* Header */}
                <div className={`${st?.bg || 'bg-gray-50'} p-5 rounded-t-2xl border-b border-gray-100`}>
                  <div className="flex items-center justify-between mb-3">
                    <button onClick={() => setSelectedOffre(null)}
                      className="flex items-center gap-2 text-gray-500 hover:text-gray-700 text-sm font-medium transition-colors">
                      <FaArrowLeft className="text-xs" /> {t('offers.back')}
                    </button>
                    <button onClick={() => setSelectedOffre(null)} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/50">
                      <FaTimes className="text-gray-400" />
                    </button>
                  </div>
                  <div className="flex items-center gap-4">
                    {st && (
                      <div className={`w-14 h-14 bg-white rounded-xl flex items-center justify-center shadow-sm`}>
                        <st.icon className={`text-2xl ${st.text}`} />
                      </div>
                    )}
                    <div className="flex-1">
                      <h3 className="text-lg font-bold text-gray-900">
                        {selectedOffre.titre || selectedOffre.type_service}
                      </h3>
                      <span className={`inline-block mt-1 text-xs font-medium px-2 py-0.5 rounded-full bg-white ${st?.text || 'text-gray-600'} capitalize`}>
                        {t(`home.service_${selectedOffre.type_service?.toLowerCase()}`)}
                      </span>
                    </div>
                    {selectedOffre.prix_propose && (
                      <div className="text-right">
                        <p className="text-2xl font-bold text-blue-600">{selectedOffre.prix_propose}</p>
                        <p className="text-xs text-gray-500">DT</p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="p-5 space-y-5">
                  {/* Description */}
                  {selectedOffre.commentaire_client && (
                    <div>
                      <h4 className="text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                        <FaInfoCircle className="text-blue-500 text-xs" /> {t('offers.description')}
                      </h4>
                      <p className="text-sm text-gray-600 bg-gray-50 rounded-lg p-3">{selectedOffre.commentaire_client}</p>
                    </div>
                  )}

                  {/* Infos principales */}
                  <div className="grid grid-cols-2 gap-3">
                    {selectedOffre.date_service && (
                      <div className="bg-gray-50 rounded-xl p-3">
                        <p className="text-xs text-gray-400 mb-1 flex items-center gap-1"><FaCalendarAlt /> {t('offers.date')}</p>
                        <p className="text-sm font-semibold text-gray-900">{new Date(selectedOffre.date_service).toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
                      </div>
                    )}
                    {selectedOffre.heure_debut && (
                      <div className="bg-gray-50 rounded-xl p-3">
                        <p className="text-xs text-gray-400 mb-1 flex items-center gap-1"><FaClock /> {t('offers.time')}</p>
                        <p className="text-sm font-semibold text-gray-900">{selectedOffre.heure_debut}</p>
                      </div>
                    )}
                    {selectedOffre.prix_propose && (
                      <div className="bg-gray-50 rounded-xl p-3">
                        <p className="text-xs text-gray-400 mb-1 flex items-center gap-1"><FaMoneyBillWave /> {t('offers.budget')}</p>
                        <p className="text-sm font-semibold text-blue-600">{selectedOffre.prix_propose} DT</p>
                      </div>
                    )}
                  </div>

                  {/* Détails spécifiques du service */}
                  {selectedOffre.details && (
                    <div>
                      <h4 className="text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                        <FaBriefcase className="text-blue-500 text-xs" /> {t('offers.service_details')}
                      </h4>
                      <div className="bg-gray-50 rounded-xl p-4">
                        {selectedOffre.type_service?.toLowerCase() === 'maison' && (
                          <div className="grid grid-cols-2 gap-3 text-sm">
                            {selectedOffre.details.nombre_chambres && (
                              <div><span className="text-gray-400">{t('form.rooms')}:</span> <strong>{selectedOffre.details.nombre_chambres}</strong></div>
                            )}
                            {selectedOffre.details.nombre_etages && (
                              <div><span className="text-gray-400">{t('form.floors')}:</span> <strong>{selectedOffre.details.nombre_etages}</strong></div>
                            )}
                            {selectedOffre.details.nombre_salles_bain && (
                              <div><span className="text-gray-400">{t('form.bathrooms')}:</span> <strong>{selectedOffre.details.nombre_salles_bain}</strong></div>
                            )}
                            {selectedOffre.details.type_service && (
                              <div><span className="text-gray-400">{t('form.service_type')}:</span> <strong>{selectedOffre.details.type_service === 'grand_menage' ? t('form.deep_cleaning') : t('form.tidying')}</strong></div>
                            )}
                          </div>
                        )}
                        {selectedOffre.type_service?.toLowerCase() === 'voiture' && (
                          <div className="grid grid-cols-2 gap-3 text-sm">
                            {selectedOffre.details.nom_voiture && (
                              <div><span className="text-gray-400">{t('form.model')}:</span> <strong>{selectedOffre.details.nom_voiture}</strong></div>
                            )}
                            {selectedOffre.details.type_voiture && (
                              <div><span className="text-gray-400">{t('form.car_type')}:</span> <strong>{selectedOffre.details.type_voiture}</strong></div>
                            )}
                            {selectedOffre.details.zone_nettoyage && (
                              <div className="col-span-2"><span className="text-gray-400">{t('form.cleaning_zone')}:</span> <strong>{selectedOffre.details.zone_nettoyage === 'exterieur' ? t('form.exterior') : selectedOffre.details.zone_nettoyage === 'interieur' ? t('form.interior') : t('form.both')}</strong></div>
                            )}
                          </div>
                        )}
                        {selectedOffre.type_service?.toLowerCase() === 'batiment' && (
                          <div className="grid grid-cols-2 gap-3 text-sm">
                            {selectedOffre.details.nombre_etages && (
                              <div><span className="text-gray-400">{t('form.floors')}:</span> <strong>{selectedOffre.details.nombre_etages}</strong></div>
                            )}
                            <div><span className="text-gray-400">{t('form.with_elevator')}:</span> <strong>{selectedOffre.details.avec_ascenseur ? '✓' : '✗'}</strong></div>
                          </div>
                        )}
                        {selectedOffre.type_service?.toLowerCase() === 'bureau' && (
                          <div className="grid grid-cols-2 gap-3 text-sm">
                            {selectedOffre.details.surface && (
                              <div><span className="text-gray-400">{t('form.surface')}:</span> <strong>{selectedOffre.details.surface} m²</strong></div>
                            )}
                            {selectedOffre.details.type_service && (
                              <div><span className="text-gray-400">{t('form.service_type')}:</span> <strong>{selectedOffre.details.type_service === 'grand_menage' ? t('form.deep_cleaning') : t('form.tidying')}</strong></div>
                            )}
                            <div><span className="text-gray-400">{t('form.with_kitchen')}:</span> <strong>{selectedOffre.details.avec_cuisine ? '✓' : '✗'}</strong></div>
                            <div><span className="text-gray-400">{t('form.with_toilet')}:</span> <strong>{selectedOffre.details.avec_toilette ? '✓' : '✗'}</strong></div>
                          </div>
                        )}
                        {selectedOffre.type_service?.toLowerCase() === 'jardin' && (
                          <div className="grid grid-cols-2 gap-3 text-sm">
                            {selectedOffre.details.surface && (
                              <div><span className="text-gray-400">{t('form.surface')}:</span> <strong>{selectedOffre.details.surface} m²</strong></div>
                            )}
                            <div><span className="text-gray-400">{t('form.lawn')}:</span> <strong>{selectedOffre.details.avec_gazon ? '✓' : '✗'}</strong></div>
                            <div><span className="text-gray-400">{t('form.trees')}:</span> <strong>{selectedOffre.details.avec_arbres ? '✓' : '✗'}</strong></div>
                            <div><span className="text-gray-400">{t('form.pool')}:</span> <strong>{selectedOffre.details.avec_piscine ? '✓' : '✗'}</strong></div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Contact client */}
                  <div>
                    <h4 className="text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                      <FaUser className="text-blue-500 text-xs" /> {t('offers.client')}
                    </h4>
                    <div
                      onClick={() => setShowClientContact(!showClientContact)}
                      className="bg-gray-50 rounded-xl p-4 cursor-pointer hover:bg-gray-100 transition-colors"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                          {selectedOffre.client_photo ? (
                            <img src={selectedOffre.client_photo} alt="" className="w-12 h-12 rounded-full object-cover" />
                          ) : (
                            <FaUser className="text-blue-600" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-gray-900">{selectedOffre.client_prenom} {selectedOffre.client_nom}</p>
                          <p className="text-xs text-blue-500 mt-0.5">
                            {showClientContact ? t('offers.hide_contact') : t('offers.show_contact')}
                          </p>
                        </div>
                        <FaArrowLeft className={`text-gray-400 text-xs transition-transform ${showClientContact ? 'rotate-90' : '-rotate-90'}`} />
                      </div>

                      {/* Contact details - expandable */}
                      {showClientContact && (
                        <div className="mt-3 pt-3 border-t border-gray-200 space-y-2">
                          {selectedOffre.client_telephone && (
                            <a href={`tel:${selectedOffre.client_telephone}`} onClick={e => e.stopPropagation()}
                              className="flex items-center gap-3 p-2 rounded-lg hover:bg-blue-50 transition-colors">
                              <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                                <FaPhone className="text-blue-600 text-xs" />
                              </div>
                              <div>
                                <p className="text-xs text-gray-400">{t('offers.phone')}</p>
                                <p className="text-sm font-medium text-blue-600">{selectedOffre.client_telephone}</p>
                              </div>
                            </a>
                          )}
                          {selectedOffre.client_email && (
                            <a href={`mailto:${selectedOffre.client_email}`} onClick={e => e.stopPropagation()}
                              className="flex items-center gap-3 p-2 rounded-lg hover:bg-blue-50 transition-colors">
                              <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                                <FaEnvelope className="text-blue-600 text-xs" />
                              </div>
                              <div>
                                <p className="text-xs text-gray-400">{t('offers.email')}</p>
                                <p className="text-sm font-medium text-blue-600">{selectedOffre.client_email}</p>
                              </div>
                            </a>
                          )}
                          {selectedOffre.client_ville && (
                            <div className="flex items-center gap-3 p-2">
                              <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                                <FaMapMarkerAlt className="text-blue-600 text-xs" />
                              </div>
                              <div>
                                <p className="text-xs text-gray-400">{t('offers.city')}</p>
                                <p className="text-sm font-medium text-gray-900">{selectedOffre.client_ville}</p>
                              </div>
                            </div>
                          )}
                          {!selectedOffre.client_telephone && !selectedOffre.client_email && (
                            <p className="text-xs text-gray-400 text-center py-2">{t('offers.no_contact')}</p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Adresse */}
                  {(selectedOffre.adresse_service || selectedOffre.ville) && (
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                          <FaMapMarkerAlt className="text-blue-500 text-xs" /> {t('offers.location')}
                        </h4>
                        {hasCoords && (
                          <a
                            href={`https://www.google.com/maps?q=${lat},${lng}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={e => e.stopPropagation()}
                            className="flex items-center gap-1.5 text-xs font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-lg transition-colors"
                          >
                            <FaMapMarkerAlt className="text-[10px]" /> {t('offers.view_on_map')}
                          </a>
                        )}
                      </div>
                      <p className="text-sm text-gray-600 bg-gray-50 rounded-lg p-3">
                        {selectedOffre.adresse_service || selectedOffre.adresse}
                        {selectedOffre.ville && <>, {selectedOffre.ville}</>}
                        {selectedOffre.code_postal && <> - {selectedOffre.code_postal}</>}
                      </p>
                    </div>
                  )}

                  {/* Map */}
                  {hasCoords && (
                    <div className="rounded-xl overflow-hidden border border-gray-200" style={{ height: '220px' }}>
                      <MapContainer
                        center={[lat, lng]}
                        zoom={13}
                        style={{ height: '100%', width: '100%' }}
                        className="z-0"
                      >
                        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                        <Marker position={[lat, lng]}>
                          <Popup>
                            <strong className="capitalize">{selectedOffre.type_service}</strong><br />
                            {selectedOffre.ville || selectedOffre.adresse_service}
                          </Popup>
                        </Marker>
                      </MapContainer>
                    </div>
                  )}

                  {/* Bouton postuler */}
                  <button
                    onClick={() => {
                      setPostulerData({ prix_propose: selectedOffre.prix_propose ? Math.round(parseFloat(selectedOffre.prix_propose)) : '', message_motivation: '' });
                      setPostulerModal(selectedOffre);
                    }}
                    className="btn-primary w-full !py-3 flex items-center justify-center gap-2"
                  >
                    <FaBriefcase /> {t('cleaner.apply')}
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Modal Postuler */}
        {postulerModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-lg font-bold text-gray-900">{t('cleaner.apply_title')}</h3>
                  <p className="text-sm text-gray-500">{postulerModal.titre || postulerModal.type_service}</p>
                </div>
                <button onClick={() => setPostulerModal(null)} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100">
                  <FaTimes className="text-gray-400" />
                </button>
              </div>

              <form onSubmit={handlePostuler} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t('cleaner.price_proposed')} *</label>
                  <input
                    type="number" min="1" step="1" required
                    value={postulerData.prix_propose}
                    onChange={(e) => setPostulerData({ ...postulerData, prix_propose: e.target.value })}
                    placeholder="Ex: 120"
                    className="input-field"
                  />
                  {postulerModal?.prix_propose && (
                    <p className="text-xs text-gray-400 mt-1">Budget client : <span className="font-medium text-blue-600">{Math.round(parseFloat(postulerModal.prix_propose))} DT</span></p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{t('cleaner.motivation')}</label>
                  <textarea
                    value={postulerData.message_motivation}
                    onChange={(e) => setPostulerData({ ...postulerData, message_motivation: e.target.value })}
                    placeholder={t('cleaner.motivation_placeholder')}
                    rows="3"
                    className="input-field resize-none"
                  />
                </div>
                <div className="flex gap-3 pt-2">
                  <button type="submit" disabled={submitting} className="btn-primary flex-1">
                    {submitting ? t('cleaner.sending') : t('cleaner.send_application')}
                  </button>
                  <button type="button" onClick={() => setPostulerModal(null)} className="btn-secondary">
                    {t('cleaner.cancel')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Offres;
