import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { FaClipboardList, FaMapMarkerAlt, FaCalendarAlt, FaMoneyBillWave, FaClock, FaUser, FaPhone, FaEnvelope, FaBriefcase, FaStar, FaTimes, FaHandHoldingUsd, FaMobileAlt, FaCreditCard, FaCheckCircle, FaBan, FaEdit, FaChevronRight, FaThumbsUp, FaThumbsDown, FaArrowLeft } from 'react-icons/fa';
import api from '../services/api';

const Reservations = () => {
  const { user } = useAuth();
  const { t } = useTranslation();
  const [reservations, setReservations] = useState([]);
  const [postulations, setPostulations] = useState([]);
  const [loading, setLoading] = useState(true);

  // Rating modal
  const [ratingModal, setRatingModal] = useState(null); // reservation object
  const [ratingNote, setRatingNote] = useState(0);
  const [ratingHover, setRatingHover] = useState(0);
  const [ratingComment, setRatingComment] = useState('');
  const [ratingLoading, setRatingLoading] = useState(false);
  const [ratedReservations, setRatedReservations] = useState({}); // { resaId: evaluation }

  // Payment modal
  const [paymentModal, setPaymentModal] = useState(null); // reservation object
  const [paymentMethod, setPaymentMethod] = useState('especes');
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paidReservations, setPaidReservations] = useState({}); // { resaId: paiement }

  // Cancel modal
  const [cancelModal, setCancelModal] = useState(null); // reservation object
  const [cancelLoading, setCancelLoading] = useState(false);

  // Edit modal
  const [editModal, setEditModal] = useState(null); // reservation object
  const [editForm, setEditForm] = useState({});
  const [editLoading, setEditLoading] = useState(false);

  // Candidatures modal (client voir les postulants)
  const [candidaturesModal, setCandidaturesModal] = useState(null); // reservation object
  const [candidatures, setCandidatures] = useState([]);
  const [loadingCandidatures, setLoadingCandidatures] = useState(false);
  const [actionLoading, setActionLoading] = useState(null); // candidature id en cours

  const isNettoyeur = user?.type === 'nettoyeur';

  useEffect(() => {
    if (isNettoyeur) {
      fetchPostulations();
    } else {
      fetchReservations();
    }
  }, []);

  const fetchReservations = async () => {
    try {
      if (!user) return;
      const response = await api.get('/reservations');
      const data = response.data.data || response.data;
      setReservations(data);

      // Check evaluations and payments for completed reservations
      const terminées = data.filter(r => r.statut === 'terminee');
      for (const r of terminées) {
        try {
          const [evalRes, payRes] = await Promise.all([
            api.get(`/evaluations/reservation/${r.id}`),
            api.get(`/paiements/reservation/${r.id}`)
          ]);
          if (evalRes.data.data) {
            setRatedReservations(prev => ({ ...prev, [r.id]: evalRes.data.data }));
          }
          if (payRes.data.data) {
            setPaidReservations(prev => ({ ...prev, [r.id]: payRes.data.data }));
          }
        } catch { /* ignore */ }
      }
    } catch (error) {
      console.error('Erreur:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchPostulations = async () => {
    try {
      const response = await api.get('/candidatures/mes-postulations');
      setPostulations(response.data.data || []);
    } catch (error) {
      console.error('Erreur:', error);
    } finally {
      setLoading(false);
    }
  };

  // Submit rating
  const submitRating = async () => {
    if (!ratingNote || !ratingModal) return;
    setRatingLoading(true);
    try {
      await api.post('/evaluations', {
        reservation_id: ratingModal.id,
        note: ratingNote,
        commentaire: ratingComment
      });
      setRatedReservations(prev => ({
        ...prev,
        [ratingModal.id]: { note: ratingNote, commentaire: ratingComment }
      }));
      setRatingModal(null);
      setRatingNote(0);
      setRatingComment('');
      toast.success('Évaluation envoyée avec succès');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Erreur lors de l\'envoi');
    } finally {
      setRatingLoading(false);
    }
  };

  // Submit payment
  const submitPayment = async () => {
    if (!paymentModal) return;
    setPaymentLoading(true);
    try {
      const montant = paymentModal.prix_propose || paymentModal.prix_propose_client || 0;
      await api.post('/paiements', {
        reservation_id: paymentModal.id,
        methode_paiement: paymentMethod,
        montant_total: montant
      });
      setPaidReservations(prev => ({
        ...prev,
        [paymentModal.id]: { montant_total: montant, methode_paiement: paymentMethod, statut: 'valide' }
      }));
      setPaymentModal(null);
      toast.success('Paiement enregistré avec succès');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Erreur lors du paiement');
    } finally {
      setPaymentLoading(false);
    }
  };

  // Cancel reservation
  const submitCancel = async () => {
    if (!cancelModal) return;
    setCancelLoading(true);
    try {
      await api.put(`/reservations/${cancelModal.id}/annuler`);
      setReservations(prev => prev.map(r => r.id === cancelModal.id ? { ...r, statut: 'annulee' } : r));
      setCancelModal(null);
      toast.success('Réservation annulée avec succès');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Erreur lors de l\'annulation');
    } finally {
      setCancelLoading(false);
    }
  };

  // Edit reservation
  const openEditModal = (r) => {
    setEditForm({
      date_service: r.date_service ? r.date_service.split('T')[0] : '',
      heure_debut: r.heure_debut || '',
      adresse_service: r.adresse_service || r.adresse || '',
      ville: r.ville || '',
      prix_propose: r.prix_propose || r.prix_propose_client || '',
      description: r.commentaire_client || '',
    });
    setEditModal(r);
  };

  const submitEdit = async () => {
    if (!editModal) return;
    setEditLoading(true);
    try {
      await api.put(`/reservations/${editModal.id}/modifier`, editForm);
      setReservations(prev => prev.map(r => r.id === editModal.id ? {
        ...r,
        date_reservation: editForm.date_service || r.date_reservation,
        date_service: editForm.date_service || r.date_service,
        heure_debut: editForm.heure_debut || r.heure_debut,
        adresse: editForm.adresse_service || r.adresse,
        adresse_service: editForm.adresse_service || r.adresse_service,
        ville: editForm.ville || r.ville,
        prix_propose_client: editForm.prix_propose || r.prix_propose_client,
        prix_propose: editForm.prix_propose || r.prix_propose,
        commentaire_client: editForm.description || r.commentaire_client,
      } : r));
      setEditModal(null);
      toast.success('Réservation modifiée avec succès');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Erreur lors de la modification');
    } finally {
      setEditLoading(false);
    }
  };

  const openCandidaturesModal = async (reservation) => {
    setCandidaturesModal(reservation);
    setCandidatures([]);
    setLoadingCandidatures(true);
    try {
      const res = await api.get(`/candidatures/reservation/${reservation.id}`);
      setCandidatures(res.data.data || []);
    } catch (error) {
      console.error('Erreur candidatures:', error);
    } finally {
      setLoadingCandidatures(false);
    }
  };

  const handleAccepter = async (candidature_id) => {
    setActionLoading(candidature_id);
    try {
      await api.put(`/candidatures/${candidature_id}/accepter`);
      setCandidatures(prev => prev.map(c =>
        c.id === candidature_id ? { ...c, statut: 'acceptee' } : { ...c, statut: c.statut === 'en_attente' ? 'refusee' : c.statut }
      ));
      setReservations(prev => prev.map(r =>
        r.id === candidaturesModal.id ? { ...r, statut: 'affectee' } : r
      ));
      setCandidaturesModal(prev => ({ ...prev, statut: 'affectee' }));
      toast.success('Nettoyeur accepté ! Il a été notifié et est prêt pour la mission.');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Erreur lors de l\'acceptation');
    } finally {
      setActionLoading(null);
    }
  };

  const handleRefuser = async (candidature_id) => {
    setActionLoading(candidature_id);
    try {
      await api.put(`/candidatures/${candidature_id}/refuser`);
      setCandidatures(prev => prev.map(c =>
        c.id === candidature_id ? { ...c, statut: 'refusee' } : c
      ));
      toast.info('Candidature refusée.');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Erreur lors du refus');
    } finally {
      setActionLoading(null);
    }
  };

  const STATUS_CANDIDATURE = {
    en_attente: { class: 'bg-yellow-100 text-yellow-700', label: t('postulations.status_pending') },
    acceptee: { class: 'bg-green-100 text-green-700', label: t('postulations.status_accepted') },
    refusee: { class: 'bg-red-100 text-red-700', label: t('postulations.status_rejected') },
  };

  const STATUS_RESERVATION = {
    en_attente: { class: 'bg-yellow-100 text-yellow-700', label: t('status.en_attente') },
    confirmee: { class: 'bg-green-100 text-green-700', label: t('status.confirmee') },
    affectee: { class: 'bg-blue-100 text-blue-700', label: t('status.affectee') },
    en_cours: { class: 'bg-blue-100 text-blue-700', label: t('status.en_cours') },
    terminee: { class: 'bg-emerald-100 text-emerald-700', label: t('status.terminee') },
    annulee: { class: 'bg-red-100 text-red-700', label: t('status.annulee') },
  };

  const PAYMENT_METHODS = [
    { id: 'especes', label: t('payment.cash'), icon: FaHandHoldingUsd, color: 'text-green-600', desc: t('payment.cash_desc') },
    { id: 'd17', label: 'D17', icon: FaMobileAlt, color: 'text-blue-600', desc: t('payment.d17_desc') },
    { id: 'flouci', label: 'Flouci', icon: FaCreditCard, color: 'text-purple-600', desc: t('payment.flouci_desc') },
  ];

  // Star rating component
  const StarRating = ({ value, hover, onSet, onHover, onLeave, size = 'text-2xl', readOnly = false }) => (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map(star => (
        <FaStar
          key={star}
          className={`${size} cursor-pointer transition-colors ${
            star <= (hover || value) ? 'text-yellow-400' : 'text-gray-300'
          } ${readOnly ? 'cursor-default' : 'hover:scale-110'}`}
          onClick={() => !readOnly && onSet?.(star)}
          onMouseEnter={() => !readOnly && onHover?.(star)}
          onMouseLeave={() => !readOnly && onLeave?.()}
        />
      ))}
    </div>
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin h-8 w-8 border-4 border-blue-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  // --- NETTOYEUR: Mes postulations ---
  if (isNettoyeur) {
    return (
      <div className="min-h-screen bg-gray-50 py-8">
        <div className="container mx-auto px-4">
          <div className="flex items-center gap-4 mb-6">
            <img src="/logo.png" alt="Tandhifa" className="h-14" />
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{t('postulations.title')}</h1>
              <p className="text-gray-500 text-sm mt-1">{t('postulations.subtitle', { count: postulations.length })}</p>
            </div>
          </div>

          {postulations.length === 0 ? (
            <div className="bg-white rounded-xl shadow-sm text-center py-16">
              <FaBriefcase className="text-5xl text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 text-lg">{t('postulations.empty')}</p>
              <p className="text-gray-400 text-sm mt-1">{t('postulations.empty_hint')}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {postulations.map((p) => {
                const statusCand = p.statut_reservation === 'annulee'
                  ? STATUS_RESERVATION.annulee
                  : (STATUS_CANDIDATURE[p.statut_candidature] || STATUS_CANDIDATURE.en_attente);
                return (
                  <div key={p.id} className="bg-white rounded-xl shadow-sm p-5">
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2 flex-wrap">
                          {p.type_service && (
                            <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700 capitalize">{p.type_service}</span>
                          )}
                          <h3 className="font-semibold text-gray-900">
                            {p.commentaire_client || p.type_service || t('postulations.mission')}
                          </h3>
                        </div>

                        {p.message_motivation && (
                          <p className="text-gray-500 text-sm mb-3 line-clamp-2 italic">
                            &ldquo;{p.message_motivation}&rdquo;
                          </p>
                        )}

                        <div className="flex flex-wrap gap-4 text-xs text-gray-500 mb-3">
                          {p.adresse && (
                            <span className="flex items-center gap-1">
                              <FaMapMarkerAlt className="text-gray-400" />
                              {p.ville || p.adresse}
                            </span>
                          )}
                          {p.date_reservation && (
                            <span className="flex items-center gap-1">
                              <FaCalendarAlt className="text-gray-400" />
                              {new Date(p.date_reservation).toLocaleDateString('fr-FR', {
                                weekday: 'short', day: 'numeric', month: 'short'
                              })}
                            </span>
                          )}
                          {p.heure_debut && (
                            <span className="flex items-center gap-1">
                              <FaClock className="text-gray-400" />
                              {p.heure_debut}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-4 text-xs">
                          {p.prix_propose_client && (
                            <span className="flex items-center gap-1 text-gray-500">
                              <FaMoneyBillWave className="text-gray-400" />
                              {t('postulations.client_budget')}: <strong>{p.prix_propose_client} DT</strong>
                            </span>
                          )}
                          {p.prix_candidature && (
                            <span className="flex items-center gap-1 text-blue-600 font-semibold">
                              <FaMoneyBillWave className="text-blue-400" />
                              {t('postulations.my_price')}: {p.prix_candidature} DT
                            </span>
                          )}
                        </div>

                        {p.client_prenom && (
                          <div className="flex items-center gap-3 mt-3 pt-3 border-t border-gray-100">
                            <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                              <FaUser className="text-blue-600 text-xs" />
                            </div>
                            <div className="flex flex-wrap gap-3 text-xs">
                              <span className="font-medium text-gray-700">{p.client_prenom} {p.client_nom}</span>
                              {p.client_telephone && (
                                <a href={`tel:${p.client_telephone}`} className="flex items-center gap-1 text-blue-600 hover:underline">
                                  <FaPhone className="text-[10px]" /> {p.client_telephone}
                                </a>
                              )}
                              {p.client_email && (
                                <a href={`mailto:${p.client_email}`} className="flex items-center gap-1 text-blue-600 hover:underline">
                                  <FaEnvelope className="text-[10px]" /> {p.client_email}
                                </a>
                              )}
                            </div>
                          </div>
                        )}

                        <p className="text-[11px] text-gray-400 mt-2">
                          {t('postulations.applied_on')} {new Date(p.date_candidature).toLocaleDateString('fr-FR', {
                            day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'
                          })}
                        </p>
                      </div>

                      <span className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${statusCand.class}`}>
                        {statusCand.label}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // --- CLIENT: Mes réservations ---
  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="container mx-auto px-4">
        <div className="flex items-center gap-4 mb-6">
          <img src="/logo.png" alt="Tandhifa" className="h-14" />
          <h1 className="text-2xl font-bold text-gray-900">{t('nav.reservations')}</h1>
        </div>

        {reservations.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm text-center py-16">
            <FaClipboardList className="text-5xl text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500 text-lg">{t('postulations.no_reservations')}</p>
            <p className="text-gray-400 text-sm mt-1">{t('postulations.no_reservations_hint')}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {reservations.map((r) => {
              const status = STATUS_RESERVATION[r.statut] || STATUS_RESERVATION.en_attente;
              const isTerminee = r.statut === 'terminee';
              const isAnnulee = r.statut === 'annulee';
              const isEnAttente = r.statut === 'en_attente';
              const serviceDate = new Date(r.date_service || r.date_reservation);
              if (r.heure_debut) {
                const [h, m] = r.heure_debut.split(':');
                serviceDate.setHours(parseInt(h), parseInt(m), 0, 0);
              }
              const tooLateToCancel = new Date() >= new Date(serviceDate.getTime() - 60 * 60 * 1000);
              const canCancel = !isTerminee && !isAnnulee && !tooLateToCancel;
              const isRated = !!ratedReservations[r.id];
              const isPaid = !!paidReservations[r.id];

              return (
                <div key={r.id}
                  className="bg-white rounded-xl shadow-sm p-5 hover:shadow-md transition-shadow cursor-pointer"
                  onClick={() => openCandidaturesModal(r)}
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2 flex-wrap">
                        {r.type_service && <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700 capitalize">{r.type_service}</span>}
                        <h3 className="font-semibold text-gray-900">
                          {r.titre || r.commentaire_client || 'Réservation'}
                        </h3>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${status.class}`}>
                          {status.label}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-4 text-xs text-gray-500 mb-2">
                        {(r.adresse_service || r.adresse) && (
                          <span className="flex items-center gap-1">
                            <FaMapMarkerAlt className="text-gray-400" />
                            {r.adresse_service || r.adresse}
                          </span>
                        )}
                        {(r.date_service || r.date_reservation) && (
                          <span className="flex items-center gap-1">
                            <FaCalendarAlt className="text-gray-400" />
                            {new Date(r.date_service || r.date_reservation).toLocaleDateString('fr-FR', {
                              weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'
                            })}
                          </span>
                        )}
                        {(r.prix_propose || r.prix_propose_client) && (
                          <span className="flex items-center gap-1 font-semibold text-gray-700">
                            <FaMoneyBillWave className="text-gray-400" />
                            {r.prix_propose || r.prix_propose_client} DT
                          </span>
                        )}
                      </div>

                      {/* Rating display if already rated */}
                      {isRated && (
                        <div className="flex items-center gap-2 mt-2 p-2 bg-yellow-50 rounded-lg">
                          <StarRating value={ratedReservations[r.id].note} size="text-sm" readOnly />
                          <span className="text-xs text-gray-500">{t('rating.rated')}</span>
                        </div>
                      )}

                      {/* Payment status */}
                      {isPaid && (
                        <div className="flex items-center gap-2 mt-2 p-2 bg-green-50 rounded-lg">
                          <FaCheckCircle className="text-green-500" />
                          <span className="text-xs text-green-700 font-medium">
                            {t('payment.paid')} — {paidReservations[r.id].montant_total} DT ({paidReservations[r.id].methode_paiement})
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Action buttons */}
                    <div className="flex flex-col gap-2" onClick={e => e.stopPropagation()}>
                      {isTerminee && !isRated && (
                        <button
                          onClick={() => { setRatingModal(r); setRatingNote(0); setRatingComment(''); }}
                          className="flex items-center gap-2 px-4 py-2 bg-yellow-500 text-white rounded-lg text-sm font-medium hover:bg-yellow-600 transition-colors"
                        >
                          <FaStar /> {t('rating.rate_btn')}
                        </button>
                      )}
                      {isTerminee && !isPaid && (
                        <button
                          onClick={() => { setPaymentModal(r); setPaymentMethod('especes'); }}
                          className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 transition-colors"
                        >
                          <FaMoneyBillWave /> {t('payment.pay_btn')}
                        </button>
                      )}
                      {isEnAttente && (
                        <button
                          className="flex items-center gap-2 px-3 py-1.5 bg-blue-50 text-blue-600 rounded-lg text-xs font-medium"
                          onClick={e => { e.stopPropagation(); openCandidaturesModal(r); }}
                        >
                          <FaChevronRight className="text-[10px]" /> Voir candidatures
                        </button>
                      )}
                      {isEnAttente && (
                        <button
                          onClick={e => { e.stopPropagation(); openEditModal(r); }}
                          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
                        >
                          <FaEdit /> {t('reservations.edit_btn')}
                        </button>
                      )}
                      {canCancel && (
                        <button
                          onClick={() => setCancelModal(r)}
                          className="flex items-center gap-2 px-4 py-2 bg-red-100 text-red-600 rounded-lg text-sm font-medium hover:bg-red-200 transition-colors"
                        >
                          <FaBan /> {t('reservations.cancel_btn')}
                        </button>
                      )}
                      {!isTerminee && !isAnnulee && tooLateToCancel && (
                        <span className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 text-gray-400 rounded-lg text-xs">
                          <FaBan className="text-[10px]" /> Annulation impossible (-1h)
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* RATING MODAL */}
      {ratingModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 relative">
            <button onClick={() => setRatingModal(null)} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600">
              <FaTimes className="text-xl" />
            </button>

            <h2 className="text-xl font-bold text-gray-900 mb-1">{t('rating.title')}</h2>
            <p className="text-sm text-gray-500 mb-6">{t('rating.subtitle')}</p>

            <div className="flex justify-center mb-6">
              <StarRating
                value={ratingNote}
                hover={ratingHover}
                onSet={setRatingNote}
                onHover={setRatingHover}
                onLeave={() => setRatingHover(0)}
                size="text-4xl"
              />
            </div>

            {ratingNote > 0 && (
              <p className="text-center text-sm font-medium text-yellow-600 mb-4">
                {ratingNote === 1 && t('rating.star_1')}
                {ratingNote === 2 && t('rating.star_2')}
                {ratingNote === 3 && t('rating.star_3')}
                {ratingNote === 4 && t('rating.star_4')}
                {ratingNote === 5 && t('rating.star_5')}
              </p>
            )}

            <textarea
              value={ratingComment}
              onChange={(e) => setRatingComment(e.target.value)}
              placeholder={t('rating.comment_placeholder')}
              className="w-full border border-gray-300 rounded-lg p-3 text-sm resize-none h-24 focus:ring-2 focus:ring-yellow-400 focus:border-yellow-400"
            />

            <button
              onClick={submitRating}
              disabled={!ratingNote || ratingLoading}
              className="w-full mt-4 py-3 bg-yellow-500 text-white font-semibold rounded-lg hover:bg-yellow-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {ratingLoading ? t('rating.sending') : t('rating.submit')}
            </button>
          </div>
        </div>
      )}

      {/* CANCEL MODAL */}
      {cancelModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm p-6 relative">
            <button onClick={() => setCancelModal(null)} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600">
              <FaTimes className="text-xl" />
            </button>
            <div className="flex items-center justify-center w-14 h-14 bg-red-100 rounded-full mx-auto mb-4">
              <FaBan className="text-red-500 text-2xl" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-2 text-center">{t('reservations.cancel_confirm_title')}</h2>
            <p className="text-sm text-gray-500 mb-6 text-center">{t('reservations.cancel_confirm_msg')}</p>
            <div className="flex gap-3">
              <button
                onClick={() => setCancelModal(null)}
                className="flex-1 py-2.5 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50 transition-colors"
              >
                {t('reservations.cancel_confirm_no')}
              </button>
              <button
                onClick={submitCancel}
                disabled={cancelLoading}
                className="flex-1 py-2.5 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 disabled:opacity-50 transition-colors"
              >
                {cancelLoading ? '...' : t('reservations.cancel_confirm_yes')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT MODAL */}
      {editModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 relative max-h-[90vh] overflow-y-auto">
            <button onClick={() => setEditModal(null)} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600">
              <FaTimes className="text-xl" />
            </button>
            <h2 className="text-xl font-bold text-gray-900 mb-5">{t('reservations.edit_title')}</h2>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('reservations.edit_date')}</label>
                <input
                  type="date"
                  value={editForm.date_service}
                  onChange={e => setEditForm(f => ({ ...f, date_service: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-400 focus:border-blue-400"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('reservations.edit_time')}</label>
                <input
                  type="time"
                  value={editForm.heure_debut}
                  onChange={e => setEditForm(f => ({ ...f, heure_debut: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-400 focus:border-blue-400"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('reservations.edit_address')}</label>
                <input
                  type="text"
                  value={editForm.adresse_service}
                  onChange={e => setEditForm(f => ({ ...f, adresse_service: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-400 focus:border-blue-400"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('reservations.edit_city')}</label>
                <input
                  type="text"
                  value={editForm.ville}
                  onChange={e => setEditForm(f => ({ ...f, ville: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-400 focus:border-blue-400"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('reservations.edit_price')}</label>
                <input
                  type="number"
                  min="0"
                  value={editForm.prix_propose}
                  onChange={e => setEditForm(f => ({ ...f, prix_propose: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-400 focus:border-blue-400"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('reservations.edit_description')}</label>
                <textarea
                  value={editForm.description}
                  onChange={e => setEditForm(f => ({ ...f, description: e.target.value }))}
                  rows={3}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm resize-none focus:ring-2 focus:ring-blue-400 focus:border-blue-400"
                />
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setEditModal(null)}
                className="flex-1 py-2.5 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50 transition-colors"
              >
                {t('reservations.edit_cancel')}
              </button>
              <button
                onClick={submitEdit}
                disabled={editLoading}
                className="flex-1 py-2.5 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >
                {editLoading ? '...' : t('reservations.edit_save')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CANDIDATURES MODAL */}
      {candidaturesModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-xl">
            {/* Header */}
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <div className="flex items-center gap-3">
                <button onClick={() => setCandidaturesModal(null)} className="text-gray-400 hover:text-gray-600">
                  <FaArrowLeft />
                </button>
                <div>
                  <h2 className="text-lg font-bold text-gray-900">Candidatures reçues</h2>
                  <p className="text-sm text-gray-500 capitalize">
                    {candidaturesModal.type_service} — {candidaturesModal.titre || candidaturesModal.commentaire_client || 'Réservation'}
                  </p>
                </div>
              </div>
              <button onClick={() => setCandidaturesModal(null)} className="text-gray-400 hover:text-gray-600">
                <FaTimes />
              </button>
            </div>

            {/* Content */}
            <div className="overflow-y-auto flex-1 p-5">
              {loadingCandidatures ? (
                <div className="flex items-center justify-center py-16">
                  <div className="animate-spin h-8 w-8 border-4 border-blue-600 border-t-transparent rounded-full" />
                </div>
              ) : candidatures.length === 0 ? (
                <div className="text-center py-16">
                  <FaUser className="text-5xl text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500">Aucune candidature pour le moment</p>
                  <p className="text-gray-400 text-sm mt-1">Les nettoyeurs pourront postuler sur votre offre</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {candidatures.map((c) => {
                    const isAccepted = c.statut === 'acceptee';
                    const isRefused = c.statut === 'refusee';
                    const isPending = c.statut === 'en_attente';
                    const isLoading = actionLoading === c.id;
                    let specialites = [];
                    try { specialites = JSON.parse(c.specialites || '[]'); } catch { specialites = []; }

                    return (
                      <div key={c.id} className={`rounded-xl border-2 p-4 transition-all ${
                        isAccepted ? 'border-green-300 bg-green-50' :
                        isRefused ? 'border-gray-200 bg-gray-50 opacity-60' :
                        'border-gray-200 hover:border-blue-200'
                      }`}>
                        <div className="flex items-start gap-4">
                          {/* Photo / Avatar */}
                          <div className="w-14 h-14 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0 overflow-hidden">
                            {c.photo_profil ? (
                              <img src={c.photo_profil} alt="" className="w-14 h-14 object-cover rounded-full" />
                            ) : (
                              <span className="text-blue-700 font-bold text-lg">
                                {c.prenom?.charAt(0)}{c.nom?.charAt(0)}
                              </span>
                            )}
                          </div>

                          {/* Infos nettoyeur */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2 flex-wrap">
                              <div>
                                <h3 className="font-bold text-gray-900">{c.prenom} {c.nom}</h3>
                                <div className="flex items-center gap-2 mt-0.5">
                                  {c.note_moyenne > 0 && (
                                    <div className="flex items-center gap-1">
                                      <FaStar className="text-yellow-400 text-xs" />
                                      <span className="text-sm font-semibold text-gray-700">{parseFloat(c.note_moyenne).toFixed(1)}</span>
                                      {c.nombre_avis > 0 && <span className="text-xs text-gray-400">({c.nombre_avis} avis)</span>}
                                    </div>
                                  )}
                                  {c.experience_annees > 0 && (
                                    <span className="text-xs text-gray-500">{c.experience_annees} ans d'exp.</span>
                                  )}
                                </div>
                              </div>
                              {/* Statut badge */}
                              <span className={`px-2 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${
                                isAccepted ? 'bg-green-100 text-green-700' :
                                isRefused ? 'bg-red-100 text-red-600' :
                                'bg-yellow-100 text-yellow-700'
                              }`}>
                                {isAccepted ? 'Accepté' : isRefused ? 'Refusé' : 'En attente'}
                              </span>
                            </div>

                            {/* Contact */}
                            <div className="flex flex-wrap gap-3 mt-2 text-xs text-gray-500">
                              {c.telephone && (
                                <a href={`tel:${c.telephone}`} className="flex items-center gap-1 text-blue-600 hover:underline">
                                  <FaPhone className="text-[10px]" /> {c.telephone}
                                </a>
                              )}
                              {c.email && (
                                <a href={`mailto:${c.email}`} className="flex items-center gap-1 text-blue-600 hover:underline">
                                  <FaEnvelope className="text-[10px]" /> {c.email}
                                </a>
                              )}
                              {c.ville && (
                                <span className="flex items-center gap-1">
                                  <FaMapMarkerAlt className="text-gray-400 text-[10px]" /> {c.ville}
                                </span>
                              )}
                            </div>

                            {/* Spécialités */}
                            {specialites.length > 0 && (
                              <div className="flex flex-wrap gap-1 mt-2">
                                {specialites.map(s => (
                                  <span key={s} className="px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full text-[10px] font-medium capitalize">{s}</span>
                                ))}
                              </div>
                            )}

                            {/* Description */}
                            {c.description_profil && (
                              <p className="text-xs text-gray-500 mt-2 line-clamp-2 italic">"{c.description_profil}"</p>
                            )}

                            {/* Message motivation */}
                            {c.message_motivation && (
                              <div className="mt-2 p-2 bg-gray-50 rounded-lg">
                                <p className="text-xs text-gray-400 mb-1 font-medium">Message :</p>
                                <p className="text-xs text-gray-600 italic">"{c.message_motivation}"</p>
                              </div>
                            )}

                            {/* Prix proposé */}
                            <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-100">
                              <div>
                                <p className="text-xs text-gray-400">Prix proposé</p>
                                <p className="text-lg font-bold text-blue-600">{c.prix_propose} DT</p>
                              </div>

                              {/* Boutons accepter/refuser */}
                              {isPending && candidaturesModal.statut === 'en_attente' && (
                                <div className="flex gap-2">
                                  <button
                                    onClick={() => handleRefuser(c.id)}
                                    disabled={isLoading}
                                    className="flex items-center gap-1.5 px-3 py-2 bg-red-100 text-red-600 rounded-lg text-sm font-medium hover:bg-red-200 transition-colors disabled:opacity-50"
                                  >
                                    <FaThumbsDown className="text-xs" /> Refuser
                                  </button>
                                  <button
                                    onClick={() => handleAccepter(c.id)}
                                    disabled={isLoading}
                                    className="flex items-center gap-1.5 px-3 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 transition-colors disabled:opacity-50"
                                  >
                                    {isLoading ? <div className="animate-spin h-3 w-3 border-2 border-white border-t-transparent rounded-full" /> : <FaThumbsUp className="text-xs" />}
                                    Accepter
                                  </button>
                                </div>
                              )}
                              {isAccepted && (
                                <span className="flex items-center gap-1 text-green-600 text-sm font-medium">
                                  <FaCheckCircle /> Nettoyeur sélectionné
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PAYMENT MODAL */}
      {paymentModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 relative">
            <button onClick={() => setPaymentModal(null)} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600">
              <FaTimes className="text-xl" />
            </button>

            <h2 className="text-xl font-bold text-gray-900 mb-1">{t('payment.title')}</h2>
            <p className="text-sm text-gray-500 mb-2">{t('payment.subtitle')}</p>

            {/* Montant */}
            {(() => {
              const total = parseFloat(paymentModal.prix_propose || paymentModal.prix_propose_client || 0);
              const commission = Math.round(total * 0.10 * 100) / 100;
              const nettoyeur = Math.round((total - commission) * 100) / 100;
              return (
                <div className="bg-gray-50 rounded-xl p-4 mb-5">
                  <p className="text-sm text-gray-500 text-center">{t('payment.amount')}</p>
                  <p className="text-3xl font-bold text-gray-900 text-center">
                    {total} <span className="text-lg">DT</span>
                  </p>
                  <div className="mt-3 pt-3 border-t border-gray-200 space-y-1 text-sm">
                    <div className="flex justify-between text-gray-500">
                      <span>Commission plateforme (10%)</span>
                      <span className="font-medium">{commission.toFixed(2)} DT</span>
                    </div>
                    <div className="flex justify-between text-gray-800 font-semibold">
                      <span>Montant nettoyeur</span>
                      <span>{nettoyeur.toFixed(2)} DT</span>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Méthodes */}
            <div className="space-y-3 mb-5">
              {PAYMENT_METHODS.map(method => (
                <button
                  key={method.id}
                  onClick={() => setPaymentMethod(method.id)}
                  className={`w-full flex items-center gap-4 p-4 rounded-xl border-2 transition-all ${
                    paymentMethod === method.id
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <method.icon className={`text-2xl ${method.color}`} />
                  <div className="text-left flex-1">
                    <p className="font-semibold text-gray-900">{method.label}</p>
                    <p className="text-xs text-gray-500">{method.desc}</p>
                  </div>
                  <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                    paymentMethod === method.id ? 'border-blue-500' : 'border-gray-300'
                  }`}>
                    {paymentMethod === method.id && <div className="w-3 h-3 rounded-full bg-blue-500" />}
                  </div>
                </button>
              ))}
            </div>

            {/* Instructions spécifiques */}
            {paymentMethod === 'especes' && (
              <div className="bg-green-50 rounded-lg p-4 mb-4 text-sm text-green-800">
                <p className="font-medium mb-1">{t('payment.cash_instructions_title')}</p>
                <p>{t('payment.cash_instructions')}</p>
                {paymentModal.nettoyeur_prenom && (
                  <div className="mt-2 pt-2 border-t border-green-200">
                    <p className="font-medium">{t('payment.cleaner_info')}</p>
                    <p className="mt-1">{paymentModal.nettoyeur_prenom} {paymentModal.nettoyeur_nom}</p>
                    {paymentModal.nettoyeur_telephone && (
                      <a href={`tel:${paymentModal.nettoyeur_telephone}`} className="flex items-center gap-1 mt-1 text-green-700 hover:underline font-medium">
                        <FaPhone className="text-xs" /> {paymentModal.nettoyeur_telephone}
                      </a>
                    )}
                  </div>
                )}
              </div>
            )}
            {paymentMethod === 'd17' && (
              <div className="bg-blue-50 rounded-lg p-4 mb-4 text-sm text-blue-800">
                <p className="font-medium mb-2">{t('payment.d17_instructions_title')}</p>
                <ol className="list-decimal list-inside space-y-1 text-blue-700">
                  <li>{t('payment.d17_step1')}</li>
                  <li>{t('payment.d17_step2')}</li>
                  <li>{t('payment.d17_step3')}</li>
                </ol>
                {paymentModal.nettoyeur_telephone && (
                  <div className="mt-3 pt-2 border-t border-blue-200">
                    <p className="font-medium text-blue-800">{t('payment.send_to_number')}</p>
                    <p className="text-lg font-bold text-blue-900 mt-1 flex items-center gap-2">
                      <FaMobileAlt /> {paymentModal.nettoyeur_telephone}
                    </p>
                    <p className="text-xs text-blue-600 mt-1">{paymentModal.nettoyeur_prenom} {paymentModal.nettoyeur_nom}</p>
                  </div>
                )}
                <div className="mt-3 pt-2 border-t border-blue-200">
                  <p className="font-medium text-blue-800">{t('payment.amount_to_send')}</p>
                  <p className="text-lg font-bold text-blue-900">{paymentModal.prix_propose || paymentModal.prix_propose_client || 0} DT</p>
                </div>
              </div>
            )}
            {paymentMethod === 'flouci' && (
              <div className="bg-purple-50 rounded-lg p-4 mb-4 text-sm text-purple-800">
                <p className="font-medium mb-2">{t('payment.flouci_instructions_title')}</p>
                <ol className="list-decimal list-inside space-y-1 text-purple-700">
                  <li>{t('payment.flouci_step1')}</li>
                  <li>{t('payment.flouci_step2')}</li>
                  <li>{t('payment.flouci_step3')}</li>
                </ol>
                {paymentModal.nettoyeur_telephone && (
                  <div className="mt-3 pt-2 border-t border-purple-200">
                    <p className="font-medium text-purple-800">{t('payment.send_to_number')}</p>
                    <p className="text-lg font-bold text-purple-900 mt-1 flex items-center gap-2">
                      <FaMobileAlt /> {paymentModal.nettoyeur_telephone}
                    </p>
                    <p className="text-xs text-purple-600 mt-1">{paymentModal.nettoyeur_prenom} {paymentModal.nettoyeur_nom}</p>
                  </div>
                )}
                <div className="mt-3 pt-2 border-t border-purple-200">
                  <p className="font-medium text-purple-800">{t('payment.amount_to_send')}</p>
                  <p className="text-lg font-bold text-purple-900">{paymentModal.prix_propose || paymentModal.prix_propose_client || 0} DT</p>
                </div>
              </div>
            )}

            <button
              onClick={submitPayment}
              disabled={paymentLoading}
              className="w-full py-3 bg-green-600 text-white font-semibold rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {paymentLoading ? t('payment.processing') : t('payment.confirm')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Reservations;
