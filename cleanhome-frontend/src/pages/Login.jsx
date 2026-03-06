import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from 'react-i18next';
import { FaEnvelope, FaLock, FaArrowRight } from 'react-icons/fa';
import api from '../services/api';

const Login = () => {
  const { t } = useTranslation();
  const [formData, setFormData] = useState({ email: '', mot_de_passe: '', type: 'client' });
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
      const response = await api.post('/auth/login', formData);
      const { token, user } = response.data.data;
      login(user, token);
      navigate(user.type === 'client' ? '/client-dashboard' : '/cleaner-dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Erreur de connexion');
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
          <h1 className="text-2xl font-bold text-gray-900">{t('auth.login_title')}</h1>
          <p className="text-gray-500 mt-1">{t('auth.login_subtitle')}</p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-6 text-sm">{error}</div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">{t('auth.email')}</label>
              <div className="relative">
                <FaEnvelope className="absolute start-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
                <input type="email" name="email" value={formData.email} onChange={handleChange}
                  placeholder="votre@email.com" className="input-field ps-11" required />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">{t('auth.password')}</label>
              <div className="relative">
                <FaLock className="absolute start-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
                <input type="password" name="mot_de_passe" value={formData.mot_de_passe} onChange={handleChange}
                  placeholder="••••••" className="input-field ps-11" required />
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
                      formData.type === value ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 text-gray-500 hover:border-gray-300'
                    }`}>
                    <input type="radio" name="type" value={value} checked={formData.type === value} onChange={handleChange} className="hidden" />
                    {label}
                  </label>
                ))}
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full flex items-center justify-center gap-2">
              {loading ? '...' : <>{t('auth.login_btn')} <FaArrowRight /></>}
            </button>
          </form>
        </div>

        <p className="text-center mt-6 text-sm text-gray-500">
          {t('auth.no_account')}{' '}
          <Link to="/register" className="text-blue-600 font-semibold hover:text-blue-700">{t('auth.register_btn')}</Link>
        </p>
      </div>
    </div>
  );
};

export default Login;
