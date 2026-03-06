import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from 'react-i18next';
import { FaUser, FaEnvelope, FaPhone, FaMapMarkerAlt, FaStar, FaBriefcase, FaSearch, FaHome, FaCar, FaBuilding, FaTree } from 'react-icons/fa';
import { MdMeetingRoom } from 'react-icons/md';
import api from '../services/api';

const SERVICE_ICONS = {
  maison: FaHome,
  voiture: FaCar,
  batiment: FaBuilding,
  bureau: MdMeetingRoom,
  jardin: FaTree,
};

const Users = () => {
  const { user } = useAuth();
  const { t } = useTranslation();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterVille, setFilterVille] = useState('');

  const isClient = user?.type === 'client';

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const endpoint = isClient ? '/users/nettoyeurs' : '/users/clients';
        const res = await api.get(endpoint);
        setUsers(res.data.data || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchUsers();
  }, [isClient]);

  // Get unique cities for filter
  const villes = [...new Set(users.map(u => u.ville).filter(Boolean))].sort();

  // Filter users
  const filtered = users.filter(u => {
    const fullName = `${u.prenom} ${u.nom}`.toLowerCase();
    const matchSearch = !search || fullName.includes(search.toLowerCase()) || u.ville?.toLowerCase().includes(search.toLowerCase());
    const matchVille = !filterVille || u.ville === filterVille;
    return matchSearch && matchVille;
  });

  const parseSpecialites = (s) => {
    if (!s) return [];
    if (Array.isArray(s)) return s;
    try { return JSON.parse(s); } catch { return []; }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="container mx-auto px-4 max-w-5xl">
        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <img src="/logo.png" alt="Tandhifa" className="h-14" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              {isClient ? t('users.cleaners_title') : t('users.clients_title')}
            </h1>
            <p className="text-sm text-gray-500">
              {t('users.total', { count: filtered.length })}
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 mb-6">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('users.search_placeholder')}
                className="input-field pl-11"
              />
            </div>
            {villes.length > 0 && (
              <select
                value={filterVille}
                onChange={(e) => setFilterVille(e.target.value)}
                className="input-field sm:w-48"
              >
                <option value="">{t('users.all_cities')}</option>
                {villes.map(v => (
                  <option key={v} value={v}>{v}</option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* User cards */}
        {filtered.length === 0 ? (
          <div className="text-center py-16">
            <FaUser className="text-4xl text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500">{t('users.no_results')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map(u => {
              const specialites = parseSpecialites(u.specialites);
              return (
                <div key={u.id} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 hover:shadow-md transition-shadow">
                  {/* Avatar + Name */}
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center flex-shrink-0">
                      <span className="text-blue-700 font-bold text-lg">
                        {u.prenom?.charAt(0)}{u.nom?.charAt(0)}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-gray-900 text-sm truncate">{u.prenom} {u.nom}</h3>
                      {isClient && u.note_moyenne > 0 && (
                        <div className="flex items-center gap-1 text-xs text-yellow-600">
                          <FaStar /> {parseFloat(u.note_moyenne).toFixed(1)}
                          <span className="text-gray-400">({u.nombre_avis})</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Info */}
                  <div className="space-y-2 mb-4">
                    {u.ville && (
                      <div className="flex items-center gap-2 text-xs text-gray-600">
                        <FaMapMarkerAlt className="text-gray-400 flex-shrink-0" />
                        <span className="truncate">{u.ville}{u.region ? `, ${u.region}` : ''}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2 text-xs text-gray-600">
                      <FaEnvelope className="text-gray-400 flex-shrink-0" />
                      <span className="truncate">{u.email}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-gray-600">
                      <FaPhone className="text-gray-400 flex-shrink-0" />
                      <span>{u.telephone}</span>
                    </div>
                    {isClient && u.experience_annees > 0 && (
                      <div className="flex items-center gap-2 text-xs text-gray-600">
                        <FaBriefcase className="text-gray-400 flex-shrink-0" />
                        <span>{u.experience_annees} {t('client.years_exp')}</span>
                      </div>
                    )}
                  </div>

                  {/* Specialities (cleaners only) */}
                  {isClient && specialites.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-3 border-t border-gray-100">
                      {specialites.map(s => {
                        const Icon = SERVICE_ICONS[s];
                        if (!Icon) return null;
                        return (
                          <span key={s} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-gray-100 text-gray-600 text-xs font-medium">
                            <Icon className="text-[10px]" />
                            {t(`home.service_${s}`)}
                          </span>
                        );
                      })}
                    </div>
                  )}

                  {/* Description (cleaners only) */}
                  {isClient && u.description_profil && (
                    <p className="text-xs text-gray-500 mt-3 line-clamp-2 leading-relaxed">
                      {u.description_profil}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default Users;
