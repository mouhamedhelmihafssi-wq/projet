import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from 'react-i18next';
import { FaUser, FaEnvelope, FaLock, FaPhone, FaArrowRight, FaMapMarkerAlt, FaHome, FaCar, FaBuilding, FaTree, FaBroom } from 'react-icons/fa';
import { MdMeetingRoom } from 'react-icons/md';
import api from '../services/api';

const SERVICE_OPTIONS = [
  { value: 'maison', icon: FaHome, activeClass: 'border-blue-500 bg-blue-50 text-blue-700' },
  { value: 'voiture', icon: FaCar, activeClass: 'border-green-500 bg-green-50 text-green-700' },
  { value: 'batiment', icon: FaBuilding, activeClass: 'border-purple-500 bg-purple-50 text-purple-700' },
  { value: 'bureau', icon: MdMeetingRoom, activeClass: 'border-orange-500 bg-orange-50 text-orange-700' },
  { value: 'jardin', icon: FaTree, activeClass: 'border-emerald-500 bg-emerald-50 text-emerald-700' },
];

const Register = () => {
  const { t } = useTranslation();
  const [formData, setFormData] = useState({ nom: '', prenom: '', email: '', motDePasse: '', telephone: '', ville: '', region: '', role: 'client' });
  const [specialites, setSpecialites] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { login } = useAuth();

  const handleChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const payload = formData.role === 'nettoyeur'
        ? { ...formData, specialites }
        : formData;
      const response = await api.post('/auth/register', payload);
      const data = response.data.data || response.data;
      const { token, user } = data;
      login(user, token);
      navigate(user.type === 'client' ? '/client-dashboard' : '/cleaner-dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Erreur d\'inscription');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link to="/" className="inline-block mb-6">
            <img src="/logo.png" alt="Tandhifa" className="h-20 mx-auto" />
          </Link>
          <h1 className="text-2xl font-bold text-gray-900">{t('auth.register_title')}</h1>
          <p className="text-gray-500 mt-1">{t('auth.register_subtitle')}</p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-6 text-sm">{error}</div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('auth.last_name')}</label>
                <div className="relative">
                  <FaUser className="absolute start-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
                  <input type="text" name="nom" value={formData.nom} onChange={handleChange}
                    placeholder={t('auth.last_name')} className="input-field ps-11" required />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('auth.first_name')}</label>
                <input type="text" name="prenom" value={formData.prenom} onChange={handleChange}
                  placeholder={t('auth.first_name')} className="input-field" required />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">{t('auth.email')}</label>
              <div className="relative">
                <FaEnvelope className="absolute start-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
                <input type="email" name="email" value={formData.email} onChange={handleChange}
                  placeholder="votre@email.com" className="input-field ps-11" required />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">{t('auth.phone')}</label>
              <div className="relative">
                <FaPhone className="absolute start-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
                <input type="tel" name="telephone" value={formData.telephone} onChange={handleChange}
                  placeholder="+216 XX XXX XXX" className="input-field ps-11" required />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('auth.city')}</label>
                <div className="relative">
                  <FaMapMarkerAlt className="absolute start-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
                  <input type="text" name="ville" value={formData.ville} onChange={handleChange}
                    placeholder={t('auth.city')} className="input-field ps-11" required />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('auth.region')}</label>
                <input type="text" name="region" value={formData.region} onChange={handleChange}
                  placeholder={t('auth.region')} className="input-field" required />
              </div>
            </div>

            {formData.role === 'nettoyeur' && (
              <div>
                <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
                  <FaBroom className="text-blue-500" />
                  {t('auth.specialites')}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {SERVICE_OPTIONS.map(({ value, icon: Icon, activeClass }) => {
                    const selected = specialites.includes(value);
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setSpecialites(prev =>
                          selected ? prev.filter(s => s !== value) : [...prev, value]
                        )}
                        className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border-2 text-sm font-medium transition-all ${
                          selected
                            ? activeClass
                            : 'border-gray-200 text-gray-500 hover:border-gray-300'
                        }`}
                      >
                        <Icon className="text-base" />
                        {t(`home.service_${value}`)}
                      </button>
                    );
                  })}
                </div>
                {specialites.length === 0 && (
                  <p className="text-xs text-amber-600 mt-1">{t('auth.select_at_least_one')}</p>
                )}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">{t('auth.password')}</label>
              <div className="relative">
                <FaLock className="absolute start-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
                <input type="password" name="motDePasse" value={formData.motDePasse} onChange={handleChange}
                  placeholder="Min. 6" className="input-field ps-11" required />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">{t('auth.account_type')}</label>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { value: 'client', label: t('auth.client') },
                  { value: 'nettoyeur', label: t('auth.cleaner') },
                ].map(({ value, label }) => (
                  <label key={value}
                    className={`flex items-center justify-center py-3 rounded-xl border-2 cursor-pointer transition-all text-sm font-medium ${
                      formData.role === value ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 text-gray-500 hover:border-gray-300'
                    }`}>
                    <input type="radio" name="role" value={value} checked={formData.role === value} onChange={handleChange} className="hidden" />
                    {label}
                  </label>
                ))}
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full flex items-center justify-center gap-2 !mt-6">
              {loading ? '...' : <>{t('auth.register_btn')} <FaArrowRight /></>}
            </button>
          </form>
        </div>

        <p className="text-center mt-6 text-sm text-gray-500">
          {t('auth.has_account')}{' '}
          <Link to="/login" className="text-blue-600 font-semibold hover:text-blue-700">{t('auth.login_btn')}</Link>
        </p>
      </div>
    </div>
  );
};

export default Register;
