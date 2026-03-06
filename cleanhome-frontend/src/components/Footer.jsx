import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const Footer = () => {
  const { t } = useTranslation();

  return (
    <footer className="bg-gray-900 text-gray-300 mt-auto">
      <div className="container mx-auto px-4 py-12">
        <div className="grid md:grid-cols-4 gap-8">
          <div className="md:col-span-1">
            <div className="mb-4">
              <img src="/logo.png" alt="Tandhifa" className="h-16 brightness-0 invert" />
            </div>
            <p className="text-gray-400 text-sm leading-relaxed">
              {t('footer.description')}
            </p>
          </div>

          <div>
            <h4 className="font-semibold text-white mb-4">{t('footer.quick_links')}</h4>
            <ul className="space-y-2 text-sm">
              <li><Link to="/" className="text-gray-400 hover:text-white transition-colors">{t('nav.home')}</Link></li>
              <li><Link to="/login" className="text-gray-400 hover:text-white transition-colors">{t('nav.login')}</Link></li>
              <li><Link to="/register" className="text-gray-400 hover:text-white transition-colors">{t('nav.register')}</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-white mb-4">{t('nav.services')}</h4>
            <ul className="space-y-2 text-sm">
              <li className="text-gray-400">{t('home.service_maison')}</li>
              <li className="text-gray-400">{t('home.service_voiture')}</li>
              <li className="text-gray-400">{t('home.service_bureau')}</li>
              <li className="text-gray-400">{t('home.service_jardin')}</li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-white mb-4">{t('footer.contact')}</h4>
            <ul className="space-y-2 text-sm text-gray-400">
              <li>contact@tandhifa.tn</li>
              <li>+216 71 234 567</li>
              <li>Tunis, Tunisie</li>
            </ul>
          </div>
        </div>

        <div className="border-t border-gray-800 mt-10 pt-6 flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-gray-500 text-sm">&copy; 2026 Tandhifa. {t('footer.rights')}</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
