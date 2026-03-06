import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FaBriefcase, FaCheckCircle, FaClock, FaMapMarkerAlt, FaCalendarAlt, FaMoneyBillWave, FaArrowLeft, FaHome, FaCar, FaBuilding, FaTree, FaUserEdit, FaStar, FaWallet, FaTrophy } from 'react-icons/fa';
import { MdMeetingRoom } from 'react-icons/md';
import { useTranslation } from 'react-i18next';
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
  { value: 'maison', label: 'Maison', icon: FaHome, img: '/service-maison.webp', bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-700' },
  { value: 'voiture', label: 'Voiture', icon: FaCar, img: '/service-voiture.jpg', bg: 'bg-green-50', border: 'border-green-200', text: 'text-green-700' },
  { value: 'batiment', label: 'Bâtiment', icon: FaBuilding, img: '/service-batiment.jpeg', bg: 'bg-purple-50', border: 'border-purple-200', text: 'text-purple-700' },
  { value: 'bureau', label: 'Bureau', icon: MdMeetingRoom, img: '/service-bureau.jpg', bg: 'bg-orange-50', border: 'border-orange-200', text: 'text-orange-700' },
  { value: 'jardin', label: 'Jardin', icon: FaTree, img: '/service-jardin.jpg', bg: 'bg-emerald-50', border: 'border-emerald-200', text: 'text-emerald-700' },
];

const STATUS_BADGES = {
  en_attente: { class: 'badge-yellow', label: 'En attente' },
  affectee: { class: 'badge-blue', label: 'Affectée' },
  confirmee: { class: 'badge-green', label: 'Confirmée' },
  en_cours: { class: 'badge-blue', label: 'En cours' },
  terminee: { class: 'badge-green', label: 'Terminée' },
  annulee: { class: 'badge-red', label: 'Annulée' },
};

const CleanerDashboard = () => {
  const { user } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [candidatures, setCandidatures] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedService, setSelectedService] = useState(null);
  const [postulerModal, setPostulerModal] = useState(null);
  const [postulerData, setPostulerData] = useState({ prix_propose: '', message_motivation: '' });
  const [submitting, setSubmitting] = useState(false);
  const [stats, setStats] = useState(null);
  const [paiements, setPaiements] = useState({}); // { resaId: paiement }

  // Check if cleaner has completed their coordinates
  const hasCoordinates = user?.ville && user?.region;

  useEffect(() => {
    fetchData();
    // Auto-select service from URL param
    const typeParam = searchParams.get('type');
    if (typeParam && SERVICE_TYPES.some(s => s.value === typeParam)) {
      setSelectedService(typeParam);
    }
  }, []);

  const fetchData = async () => {
    try {
      const [candidaturesRes, reservationsRes, statsRes] = await Promise.all([
        api.get('/candidatures'),
        api.get('/reservations/nettoyeur'),
        api.get('/reservations/stats/nettoyeur').catch(() => ({ data: { data: null } })),
      ]);
      setCandidatures(candidaturesRes.data.data || candidaturesRes.data);
      const resaData = reservationsRes.data.data || reservationsRes.data;
      setReservations(resaData);
      setStats(statsRes.data.data);

      // Vérifier les paiements des missions terminées
      const terminées = resaData.filter(r => r.statut === 'terminee');
      for (const r of terminées) {
        try {
          const payRes = await api.get(`/paiements/reservation/${r.id}`);
          if (payRes.data.data) {
            setPaiements(prev => ({ ...prev, [r.id]: payRes.data.data }));
          }
        } catch { /* ignore */ }
      }
    } catch (error) {
      console.error('Erreur:', error);
    } finally {
      setLoading(false);
    }
  };

  const getLevel = (count) => {
    if (count >= 50) return { label: t('dashboard.level_master'), color: 'text-purple-600', bg: 'bg-purple-100' };
    if (count >= 20) return { label: t('dashboard.level_expert'), color: 'text-red-600', bg: 'bg-red-100' };
    if (count >= 5) return { label: t('dashboard.level_confirme'), color: 'text-blue-600', bg: 'bg-blue-100' };
    return { label: t('dashboard.level_debutant'), color: 'text-gray-600', bg: 'bg-gray-100' };
  };

  const handleTerminer = async (reservationId) => {
    try {
      await api.put(`/reservations/${reservationId}/terminer`);
      toast.success(t('cleaner.mission_completed'));
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Erreur');
    }
  };

  const handleSelectService = (serviceValue) => {
    if (!hasCoordinates) {
      toast.info(t('cleaner.complete_profile_first'));
      navigate('/profile');
      return;
    }
    setSelectedService(serviceValue);
  };

  const openPostuler = (mission) => {
    setPostulerModal(mission);
    setPostulerData({ prix_propose: mission.prix_propose ? Math.round(parseFloat(mission.prix_propose)) : '', message_motivation: '' });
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
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.message || t('cleaner.application_error'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin h-8 w-8 border-4 border-blue-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  const completedCount = reservations.filter(r => r.statut === 'terminee').length;
  const activeCount = reservations.filter(r => !['terminee', 'annulee'].includes(r.statut)).length;

  // Parse les spécialités du nettoyeur
  const parseSpecialites = () => {
    if (!user?.specialites) return [];
    if (Array.isArray(user.specialites)) return user.specialites;
    try { return JSON.parse(user.specialites); } catch { return []; }
  };
  const userSpecialites = parseSpecialites();

  // N'afficher que les services du nettoyeur
  const availableServices = userSpecialites.length > 0
    ? SERVICE_TYPES.filter(s => userSpecialites.includes(s.value))
    : SERVICE_TYPES;

  // Filtrer les missions par type de service sélectionné
  const filteredMissions = selectedService
    ? candidatures.filter(c => c.type_service?.toLowerCase() === selectedService)
    : candidatures;

  const activeServiceType = SERVICE_TYPES.find(s => s.value === selectedService);

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="container mx-auto px-4">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <img src="/logo.png" alt="Tandhifa" className="h-14" />
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-gray-900">{t('cleaner.hello', { name: user?.prenom })}</h1>
            <p className="text-gray-500 mt-1">{t('cleaner.subtitle')}</p>
          </div>
        </div>

        {/* Alert: complete profile */}
        {!hasCoordinates && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 mb-8 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-amber-100 rounded-xl flex items-center justify-center flex-shrink-0">
                <FaUserEdit className="text-amber-600" />
              </div>
              <div>
                <p className="font-semibold text-amber-800 text-sm">{t('cleaner.profile_incomplete')}</p>
                <p className="text-amber-600 text-xs mt-0.5">{t('cleaner.profile_incomplete_desc')}</p>
              </div>
            </div>
            <Link to="/profile" className="btn-primary !py-2 !px-4 !text-xs whitespace-nowrap !bg-amber-600 hover:!bg-amber-700">
              {t('cleaner.complete_profile')}
            </Link>
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
          <div className="bg-white rounded-xl shadow-sm p-4 flex items-center gap-3">
            <div className="w-11 h-11 bg-blue-100 rounded-xl flex items-center justify-center">
              <FaBriefcase className="text-blue-600" />
            </div>
            <div>
              <p className="text-xl font-bold text-gray-900">{candidatures.length}</p>
              <p className="text-[11px] text-gray-500">{t('cleaner.available')}</p>
            </div>
          </div>
          <div className="bg-white rounded-xl shadow-sm p-4 flex items-center gap-3">
            <div className="w-11 h-11 bg-amber-100 rounded-xl flex items-center justify-center">
              <FaClock className="text-amber-600" />
            </div>
            <div>
              <p className="text-xl font-bold text-gray-900">{stats?.en_cours || activeCount}</p>
              <p className="text-[11px] text-gray-500">{t('cleaner.in_progress')}</p>
            </div>
          </div>
          <div className="bg-white rounded-xl shadow-sm p-4 flex items-center gap-3">
            <div className="w-11 h-11 bg-emerald-100 rounded-xl flex items-center justify-center">
              <FaCheckCircle className="text-emerald-600" />
            </div>
            <div>
              <p className="text-xl font-bold text-gray-900">{stats?.terminees || completedCount}</p>
              <p className="text-[11px] text-gray-500">{t('cleaner.completed')}</p>
            </div>
          </div>
          <div className="bg-white rounded-xl shadow-sm p-4 flex items-center gap-3">
            <div className="w-11 h-11 bg-green-100 rounded-xl flex items-center justify-center">
              <FaWallet className="text-green-600" />
            </div>
            <div>
              <p className="text-xl font-bold text-gray-900">{parseFloat(stats?.total_revenus || 0).toFixed(0)} <span className="text-xs font-normal">DT</span></p>
              <p className="text-[11px] text-gray-500">{t('dashboard.total_revenus')}</p>
              {parseFloat(stats?.revenus_en_attente || 0) > 0 && (
                <p className="text-[10px] text-amber-500 mt-0.5">{parseFloat(stats.revenus_en_attente).toFixed(0)} DT {t('dashboard.en_attente_paiement')}</p>
              )}
            </div>
          </div>
          <div className="bg-white rounded-xl shadow-sm p-4 flex items-center gap-3">
            <div className="w-11 h-11 bg-yellow-100 rounded-xl flex items-center justify-center">
              <FaStar className="text-yellow-500" />
            </div>
            <div>
              <p className="text-xl font-bold text-gray-900">{parseFloat(stats?.note_moyenne || 0).toFixed(1)}<span className="text-xs font-normal text-gray-400">/5</span></p>
              <p className="text-[11px] text-gray-500">{stats?.nombre_avis || 0} {t('dashboard.avis')}</p>
            </div>
          </div>
          <div className="bg-white rounded-xl shadow-sm p-4 flex items-center gap-3">
            {(() => {
              const level = getLevel(stats?.terminees || completedCount);
              return (
                <>
                  <div className={`w-11 h-11 ${level.bg} rounded-xl flex items-center justify-center`}>
                    <FaTrophy className={level.color} />
                  </div>
                  <div>
                    <p className={`text-sm font-bold ${level.color}`}>{level.label}</p>
                    <p className="text-[11px] text-gray-500">{t('dashboard.level')}</p>
                  </div>
                </>
              );
            })()}
          </div>
        </div>

        {/* Services + Missions */}
        {!selectedService ? (
          <>
            {/* Service cards */}
            <div className="mb-8">
              <h2 className="text-lg font-bold text-gray-900 mb-4">{t('cleaner.choose_service')}</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                {availableServices.map((service) => {
                  const count = candidatures.filter(c => c.type_service?.toLowerCase() === service.value).length;
                  return (
                    <button key={service.value} onClick={() => handleSelectService(service.value)}
                      className={`relative overflow-hidden rounded-2xl border-2 ${service.border} transition-all hover:shadow-lg group`}
                    >
                      <img src={service.img} alt={service.label} className="w-full h-28 object-cover group-hover:scale-105 transition-transform" />
                      <div className="p-3 text-center">
                        <p className={`font-semibold text-sm ${service.text}`}>{service.label}</p>
                        <p className="text-xs text-gray-400 mt-1">{count} {count !== 1 ? t('cleaner.missions') : t('cleaner.mission')}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        ) : (
          <>
            {/* Back + filtered missions */}
            <div className="mb-8">
              <button onClick={() => setSelectedService(null)}
                className="flex items-center gap-2 text-gray-500 hover:text-gray-900 mb-4 text-sm font-medium transition-colors">
                <FaArrowLeft className="text-xs" /> {t('cleaner.back_services')}
              </button>

              <h2 className={`text-lg font-bold ${activeServiceType?.text || 'text-gray-900'} mb-4`}>
                {t('cleaner.missions_label')} - {activeServiceType?.label} ({filteredMissions.length})
              </h2>

              {filteredMissions.length === 0 ? (
                <div className="card text-center py-10">
                  <FaBriefcase className="text-4xl text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-500">{t('cleaner.no_mission', { service: activeServiceType?.label })}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Map showing client positions */}
                  {filteredMissions.some(c => c.client_latitude && c.client_longitude) && (
                    <div className="rounded-xl overflow-hidden border border-gray-200 mb-2" style={{ height: '220px' }}>
                      <MapContainer
                        center={[
                          parseFloat(filteredMissions.find(c => c.client_latitude)?.client_latitude) || 34,
                          parseFloat(filteredMissions.find(c => c.client_longitude)?.client_longitude) || 9
                        ]}
                        zoom={10}
                        style={{ height: '100%', width: '100%' }}
                        className="z-0"
                      >
                        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                        {filteredMissions.filter(c => c.client_latitude && c.client_longitude).map(c => (
                          <Marker key={c.id} position={[parseFloat(c.client_latitude), parseFloat(c.client_longitude)]}>
                            <Popup>
                              <strong>{c.client_prenom} {c.client_nom}</strong><br />
                              {c.ville || c.adresse_service} - {c.prix_propose} DT
                            </Popup>
                          </Marker>
                        ))}
                      </MapContainer>
                    </div>
                  )}

                  {filteredMissions.map((c) => (
                    <div key={c.id} className="card !p-5">
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="badge badge-blue capitalize">{c.type_service}</span>
                          </div>
                          <div className="flex flex-wrap gap-4 text-xs text-gray-500 mt-2">
                            {c.adresse_service && (
                              <span className="flex items-center gap-1">
                                <FaMapMarkerAlt className="text-gray-400" /> {c.adresse_service}{c.ville ? `, ${c.ville}` : ''}
                              </span>
                            )}
                            {c.date_service && (
                              <span className="flex items-center gap-1">
                                <FaCalendarAlt className="text-gray-400" /> {new Date(c.date_service).toLocaleDateString('fr-FR')}
                              </span>
                            )}
                            {c.prix_propose && (
                              <span className="flex items-center gap-1 font-semibold text-gray-700">
                                <FaMoneyBillWave className="text-gray-400" /> {c.prix_propose} DT
                              </span>
                            )}
                          </div>
                        </div>
                        <button onClick={() => openPostuler(c)}
                          className="btn-primary !py-2.5 !px-6 !text-sm whitespace-nowrap">
                          {t('cleaner.apply')}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {/* My reservations */}
        <div>
          <h2 className="text-lg font-bold text-gray-900 mb-4">{t('cleaner.my_missions')}</h2>
          {reservations.length === 0 ? (
            <div className="card text-center py-10">
              <FaCheckCircle className="text-4xl text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">{t('cleaner.no_assigned')}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {reservations.map((r) => {
                const status = STATUS_BADGES[r.statut] || STATUS_BADGES.en_attente;
                const isPaid = !!paiements[r.id];
                const paiement = paiements[r.id];
                return (
                  <div key={r.id} className="card !p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gray-100 rounded-xl flex items-center justify-center">
                          <FaBriefcase className="text-gray-400 text-sm" />
                        </div>
                        <div>
                          <p className="font-medium text-gray-900 text-sm capitalize">{r.type_service || 'Mission'}</p>
                          <p className="text-xs text-gray-400">
                            {r.client_nom} {r.client_prenom} - {r.date_service ? new Date(r.date_service).toLocaleDateString('fr-FR') : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        {r.prix_propose && <span className="text-sm font-bold text-gray-900">{r.prix_propose} DT</span>}
                        <span className={`badge ${status.class}`}>{status.label}</span>
                        {r.statut === 'affectee' && (
                          <button
                            onClick={() => handleTerminer(r.id)}
                            className="btn-primary !py-1.5 !px-4 !text-xs whitespace-nowrap"
                          >
                            {t('cleaner.finish')}
                          </button>
                        )}
                      </div>
                    </div>
                    {/* Statut de paiement pour missions terminées */}
                    {r.statut === 'terminee' && (
                      <div className={`mt-3 p-3 rounded-lg flex items-center gap-2 ${isPaid ? 'bg-green-50' : 'bg-amber-50'}`}>
                        {isPaid ? (
                          <>
                            <FaCheckCircle className="text-green-500 flex-shrink-0" />
                            <div className="flex-1">
                              <p className="text-sm font-medium text-green-700">{t('cleaner.payment_received')}</p>
                              <p className="text-xs text-green-600">
                                {paiement.montant_nettoyeur || paiement.montant_total} DT — {t(`payment.${paiement.methode_paiement === 'especes' ? 'cash' : paiement.methode_paiement}`)}
                                {paiement.date_paiement && ` — ${new Date(paiement.date_paiement).toLocaleDateString('fr-FR')}`}
                              </p>
                            </div>
                          </>
                        ) : (
                          <>
                            <FaClock className="text-amber-500 flex-shrink-0" />
                            <div className="flex-1">
                              <p className="text-sm font-medium text-amber-700">{t('cleaner.payment_pending')}</p>
                              <p className="text-xs text-amber-600">{t('cleaner.payment_pending_desc')}</p>
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Modal Postuler */}
        {postulerModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
              <h3 className="text-lg font-bold text-gray-900 mb-1">{t('cleaner.apply_title')}</h3>
              <p className="text-sm text-gray-500 mb-5">{postulerModal.type_service || 'Mission de nettoyage'}</p>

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

export default CleanerDashboard;
