import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { toast } from 'react-toastify';
import {
  FaHome, FaCar, FaBuilding, FaTree, FaCalendarAlt,
  FaMoneyBillWave, FaMapMarkerAlt, FaArrowLeft, FaCrosshairs, FaCheckCircle
} from 'react-icons/fa';
import { MdMeetingRoom } from 'react-icons/md';
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import api from '../services/api';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const LocationPicker = ({ onLocationSelect }) => {
  useMapEvents({
    click(e) { onLocationSelect(e.latlng.lat, e.latlng.lng); },
  });
  return null;
};

const CLEANING_TYPES = [
  { value: 'maison',   label: 'Maison',    icon: FaHome,       description: 'Appartement, villa, studio...', bg: 'bg-blue-50',    border: 'border-blue-200',   text: 'text-blue-700',   iconBg: 'bg-blue-100',   activeBorder: 'border-blue-500',   activeRing: 'ring-blue-300' },
  { value: 'voiture',  label: 'Voiture',   icon: FaCar,        description: 'Intérieur, extérieur, complet', bg: 'bg-green-50',   border: 'border-green-200',  text: 'text-green-700',  iconBg: 'bg-green-100',  activeBorder: 'border-green-500',  activeRing: 'ring-green-300' },
  { value: 'batiment', label: 'Bâtiment',  icon: FaBuilding,   description: 'Immeuble, commerce, entrepôt',  bg: 'bg-purple-50',  border: 'border-purple-200', text: 'text-purple-700', iconBg: 'bg-purple-100', activeBorder: 'border-purple-500', activeRing: 'ring-purple-300' },
  { value: 'bureau',   label: 'Bureau',    icon: MdMeetingRoom,description: 'Open space, salle de réunion',  bg: 'bg-orange-50',  border: 'border-orange-200', text: 'text-orange-700', iconBg: 'bg-orange-100', activeBorder: 'border-orange-500', activeRing: 'ring-orange-300' },
  { value: 'jardin',   label: 'Jardin',    icon: FaTree,       description: 'Gazon, arbres, piscine',        bg: 'bg-emerald-50', border: 'border-emerald-200',text: 'text-emerald-700',iconBg: 'bg-emerald-100',activeBorder: 'border-emerald-500',activeRing: 'ring-emerald-300' },
];

const CreateReservation = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState(1); // 1 = type, 2 = form
  const [selectedType, setSelectedType] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    description: '', adresse: '', ville: '', code_postal: '',
    date_service: '', heure_debut: '', budget: '',
    latitude: user?.latitude || null, longitude: user?.longitude || null,
  });
  const [details, setDetails] = useState({});

  const handleChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });
  const handleDetailChange = (e) => {
    const { name, value, type, checked } = e.target;
    setDetails({ ...details, [name]: type === 'checkbox' ? checked : value });
  };

  const handleSelectType = (type) => {
    setSelectedType(type);
    setDetails({});
    setStep(2);
  };

  const handleBack = () => {
    setStep(1);
    setSelectedType(null);
    setDetails({});
  };

  const mapCenter = formData.latitude && formData.longitude
    ? [parseFloat(formData.latitude), parseFloat(formData.longitude)]
    : [34.0, 9.0];

  const handleMapClick = async (lat, lng) => {
    setFormData(prev => ({ ...prev, latitude: lat, longitude: lng }));
    try {
      const res = await fetch(`/nominatim/reverse?format=json&lat=${lat}&lon=${lng}&accept-language=fr`);
      const data = await res.json();
      if (data.address) {
        setFormData(prev => ({
          ...prev,
          ville: data.address.city || data.address.town || data.address.village || prev.ville,
          adresse: data.display_name || prev.adresse,
          code_postal: data.address.postcode || prev.code_postal,
        }));
      }
    } catch { /* ignore */ }
  };

  const handleGeolocate = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => handleMapClick(pos.coords.latitude, pos.coords.longitude),
      () => toast.error('Impossible d\'obtenir votre position')
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/reservations', {
        type_service: selectedType,
        description: formData.description,
        adresse_service: formData.adresse,
        ville: formData.ville,
        code_postal: formData.code_postal,
        date_service: formData.date_service,
        heure_debut: formData.heure_debut,
        prix_propose: formData.budget,
        latitude: formData.latitude,
        longitude: formData.longitude,
        details,
      });
      toast.success('Demande créée avec succès !');
      navigate('/reservations');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Erreur lors de la création');
    } finally {
      setSubmitting(false);
    }
  };

  const renderTypeDetails = () => {
    switch (selectedType) {
      case 'maison':
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-600 mb-1">Nombre de chambres</label>
              <input type="number" name="nombre_chambres" min="1" value={details.nombre_chambres || ''} onChange={handleDetailChange} className="input-field" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-600 mb-1">Nombre d'étages</label>
              <input type="number" name="nombre_etages" min="1" value={details.nombre_etages || ''} onChange={handleDetailChange} className="input-field" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-600 mb-1">Nombre de salles de bain</label>
              <input type="number" name="nombre_salles_bain" min="1" value={details.nombre_salles_bain || ''} onChange={handleDetailChange} className="input-field" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-600 mb-1">Type de service</label>
              <select name="type_service_detail" value={details.type_service_detail || ''} onChange={handleDetailChange} className="input-field" required>
                <option value="">-- Choisir --</option>
                <option value="grand_menage">Grand ménage</option>
                <option value="rangement">Rangement</option>
              </select>
            </div>
          </div>
        );
      case 'voiture':
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-600 mb-1">Modèle</label>
              <input type="text" name="nom_voiture" value={details.nom_voiture || ''} onChange={handleDetailChange} placeholder="Ex: Peugeot 308" className="input-field" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-600 mb-1">Type</label>
              <select name="type_voiture" value={details.type_voiture || ''} onChange={handleDetailChange} className="input-field" required>
                <option value="">-- Choisir --</option>
                <option value="standard">Standard</option>
                <option value="4x4">4x4</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-600 mb-1">Zone de nettoyage</label>
              <select name="zone_nettoyage" value={details.zone_nettoyage || ''} onChange={handleDetailChange} className="input-field" required>
                <option value="">-- Choisir --</option>
                <option value="exterieur">Extérieur</option>
                <option value="interieur">Intérieur</option>
                <option value="les_deux">Les deux</option>
              </select>
            </div>
          </div>
        );
      case 'batiment':
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-600 mb-1">Nombre d'étages</label>
              <input type="number" name="nombre_etages" min="1" value={details.nombre_etages || ''} onChange={handleDetailChange} className="input-field" required />
            </div>
            <div className="flex items-center gap-3 pt-6">
              <input type="checkbox" name="avec_ascenseur" checked={details.avec_ascenseur || false} onChange={handleDetailChange} className="w-5 h-5 text-purple-600 rounded" />
              <label className="text-sm text-gray-700">Avec ascenseur</label>
            </div>
          </div>
        );
      case 'bureau':
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-600 mb-1">Surface (m²)</label>
              <input type="number" name="surface" min="1" step="0.01" value={details.surface || ''} onChange={handleDetailChange} className="input-field" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-600 mb-1">Type de service</label>
              <select name="type_service_detail" value={details.type_service_detail || ''} onChange={handleDetailChange} className="input-field" required>
                <option value="">-- Choisir --</option>
                <option value="grand_menage">Grand ménage</option>
                <option value="rangement">Rangement</option>
              </select>
            </div>
            <div className="flex items-center gap-3">
              <input type="checkbox" name="avec_cuisine" checked={details.avec_cuisine || false} onChange={handleDetailChange} className="w-5 h-5 rounded" />
              <label className="text-sm text-gray-700">Avec cuisine</label>
            </div>
            <div className="flex items-center gap-3">
              <input type="checkbox" name="avec_toilette" checked={details.avec_toilette || false} onChange={handleDetailChange} className="w-5 h-5 rounded" />
              <label className="text-sm text-gray-700">Avec toilette</label>
            </div>
          </div>
        );
      case 'jardin':
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-600 mb-1">Surface (m²)</label>
              <input type="number" name="surface" min="1" step="0.01" value={details.surface || ''} onChange={handleDetailChange} className="input-field" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-600 mb-1">Type de service</label>
              <select name="type_service_detail" value={details.type_service_detail || ''} onChange={handleDetailChange} className="input-field" required>
                <option value="">-- Choisir --</option>
                <option value="inclure_tout">Inclure tout</option>
                <option value="une_par_choix">Choisir les services</option>
              </select>
            </div>
            <div className="flex items-center gap-3">
              <input type="checkbox" name="avec_gazon" checked={details.avec_gazon || false} onChange={handleDetailChange} className="w-5 h-5 rounded" />
              <label className="text-sm text-gray-700">Gazon</label>
            </div>
            <div className="flex items-center gap-3">
              <input type="checkbox" name="avec_arbres" checked={details.avec_arbres || false} onChange={handleDetailChange} className="w-5 h-5 rounded" />
              <label className="text-sm text-gray-700">Arbres</label>
            </div>
            <div className="flex items-center gap-3">
              <input type="checkbox" name="avec_piscine" checked={details.avec_piscine || false} onChange={handleDetailChange} className="w-5 h-5 rounded" />
              <label className="text-sm text-gray-700">Piscine</label>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  const activeType = CLEANING_TYPES.find(t => t.value === selectedType);

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="container mx-auto px-4 max-w-3xl">

        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <img src="/logo.png" alt="Tandhifa" className="h-14" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Nouvelle réservation</h1>
            <p className="text-gray-500 text-sm mt-0.5">Décrivez votre besoin en quelques étapes</p>
          </div>
        </div>

        {/* Progress steps */}
        <div className="flex items-center gap-2 mb-8">
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium ${step >= 1 ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-400'}`}>
            {step > 1 ? <FaCheckCircle className="text-blue-500" /> : <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-xs flex items-center justify-center">1</span>}
            Type de service
          </div>
          <div className={`h-0.5 flex-1 ${step >= 2 ? 'bg-blue-400' : 'bg-gray-200'}`} />
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium ${step >= 2 ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-400'}`}>
            <span className={`w-5 h-5 rounded-full text-xs flex items-center justify-center ${step >= 2 ? 'bg-blue-600 text-white' : 'bg-gray-300 text-gray-500'}`}>2</span>
            Détails
          </div>
        </div>

        {/* STEP 1: Choisir le type */}
        {step === 1 && (
          <div>
            <h2 className="text-lg font-semibold text-gray-800 mb-4">Quel type de nettoyage souhaitez-vous ?</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {CLEANING_TYPES.map((type) => (
                <button
                  key={type.value}
                  onClick={() => handleSelectType(type.value)}
                  className={`${type.bg} ${type.border} border-2 rounded-2xl p-5 text-left hover:shadow-md hover:ring-4 ${type.activeRing} transition-all group`}
                >
                  <div className={`w-12 h-12 ${type.iconBg} rounded-xl flex items-center justify-center mb-3`}>
                    <type.icon className={`text-xl ${type.text}`} />
                  </div>
                  <p className={`font-bold text-base ${type.text}`}>{type.label}</p>
                  <p className="text-gray-500 text-xs mt-1">{type.description}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* STEP 2: Formulaire */}
        {step === 2 && activeType && (
          <div>
            <button onClick={handleBack} className="flex items-center gap-2 text-gray-500 hover:text-gray-900 mb-5 text-sm font-medium transition-colors">
              <FaArrowLeft className="text-xs" /> Changer de type
            </button>

            {/* Type badge */}
            <div className={`${activeType.bg} ${activeType.activeBorder} border-2 rounded-2xl p-4 mb-6 flex items-center gap-4`}>
              <div className={`w-12 h-12 ${activeType.iconBg} rounded-xl flex items-center justify-center`}>
                <activeType.icon className={`text-xl ${activeType.text}`} />
              </div>
              <div>
                <p className={`font-bold text-lg ${activeType.text}`}>Nettoyage {activeType.label}</p>
                <p className="text-gray-500 text-sm">{activeType.description}</p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Détails spécifiques */}
              <div className="bg-white rounded-2xl shadow-sm p-5 border border-gray-100">
                <h3 className="font-semibold text-gray-700 mb-4 text-sm uppercase tracking-wide">Détails du service</h3>
                {renderTypeDetails()}
              </div>

              {/* Lieu */}
              <div className="bg-white rounded-2xl shadow-sm p-5 border border-gray-100">
                <h3 className="font-semibold text-gray-700 mb-4 text-sm uppercase tracking-wide flex items-center gap-2">
                  <FaMapMarkerAlt className="text-blue-500" /> Lieu du service
                </h3>

                {formData.adresse && (
                  <div className="flex items-start gap-2 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2 mb-3">
                    <FaMapMarkerAlt className="text-blue-500 text-xs mt-1 flex-shrink-0" />
                    <p className="text-sm text-blue-800 leading-snug">{formData.adresse}</p>
                  </div>
                )}

                <div className="rounded-xl overflow-hidden border border-gray-200 mb-3" style={{ height: '220px' }}>
                  <MapContainer center={mapCenter} zoom={formData.latitude ? 13 : 6} style={{ height: '100%', width: '100%' }} className="z-0">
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
                  <FaCrosshairs className="text-xs" /> Utiliser ma position actuelle
                </button>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-600 mb-1">Adresse</label>
                    <input type="text" name="adresse" value={formData.adresse} onChange={handleChange} placeholder="Adresse complète" className="input-field" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">Ville</label>
                    <input type="text" name="ville" value={formData.ville} onChange={handleChange} placeholder="Tunis" className="input-field" required />
                  </div>
                </div>
              </div>

              {/* Date & Heure */}
              <div className="bg-white rounded-2xl shadow-sm p-5 border border-gray-100">
                <h3 className="font-semibold text-gray-700 mb-4 text-sm uppercase tracking-wide flex items-center gap-2">
                  <FaCalendarAlt className="text-blue-500" /> Date & Heure
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">Date</label>
                    <input type="date" name="date_service" value={formData.date_service} onChange={handleChange}
                      min={new Date().toISOString().split('T')[0]} className="input-field" required />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">Heure</label>
                    <input type="time" name="heure_debut" value={formData.heure_debut} onChange={handleChange} className="input-field" required />
                  </div>
                </div>
              </div>

              {/* Budget */}
              <div className="bg-white rounded-2xl shadow-sm p-5 border border-gray-100">
                <h3 className="font-semibold text-gray-700 mb-4 text-sm uppercase tracking-wide flex items-center gap-2">
                  <FaMoneyBillWave className="text-blue-500" /> Budget
                </h3>
                <div>
                  <label className="block text-sm font-medium text-gray-600 mb-1">Montant proposé (DT)</label>
                  <input type="number" name="budget" value={formData.budget} onChange={handleChange}
                    placeholder="Ex: 150" min="0" step="0.01" className="input-field" required />
                  <p className="text-xs text-gray-400 mt-1">Les nettoyeurs pourront proposer leur propre tarif.</p>
                  {formData.budget && parseFloat(formData.budget) > 0 && (
                    <div className="mt-3 bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm">
                      <div className="flex justify-between text-gray-600">
                        <span>Commission plateforme (10%)</span>
                        <span className="font-medium">{(parseFloat(formData.budget) * 0.10).toFixed(2)} DT</span>
                      </div>
                      <div className="flex justify-between text-gray-800 font-semibold mt-1 pt-1 border-t border-blue-200">
                        <span>Montant nettoyeur</span>
                        <span>{(parseFloat(formData.budget) * 0.90).toFixed(2)} DT</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Description */}
              <div className="bg-white rounded-2xl shadow-sm p-5 border border-gray-100">
                <label className="block text-sm font-semibold text-gray-700 mb-2">Description (optionnel)</label>
                <textarea name="description" value={formData.description} onChange={handleChange}
                  placeholder="Précisez vos besoins, contraintes d'accès, etc."
                  rows={3} className="input-field resize-none" />
              </div>

              {/* Actions */}
              <div className="flex gap-3 pb-4">
                <button type="button" onClick={handleBack}
                  className="px-6 py-3 border border-gray-300 text-gray-700 rounded-xl font-medium hover:bg-gray-50 transition-colors">
                  Retour
                </button>
                <button type="submit" disabled={submitting}
                  className="flex-1 py-3 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2">
                  {submitting ? (
                    <><div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" /> Envoi en cours...</>
                  ) : 'Envoyer la demande'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};

export default CreateReservation;
