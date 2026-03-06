import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FaArrowRight, FaMapMarkerAlt } from 'react-icons/fa';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from 'react-i18next';

const fadeUp = {
  hidden: { y: 30, opacity: 0 },
  visible: { y: 0, opacity: 1, transition: { duration: 0.6 } }
};

const stagger = {
  visible: { transition: { staggerChildren: 0.1 } }
};

const Home = () => {
  const { user } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();

  const handleServiceClick = (type) => {
    if (user && user.type === 'client') {
      navigate(`/client-dashboard?type=${type}`);
    } else if (user && user.type === 'nettoyeur') {
      navigate(`/profile?service=${type}`);
    } else {
      navigate('/register');
    }
  };

  const services = [
    { value: 'maison', label: t('home.service_maison'), img: '/service-maison.webp', desc: t('home.service_maison_desc') },
    { value: 'voiture', label: t('home.service_voiture'), img: '/service-voiture.jpg', desc: t('home.service_voiture_desc') },
    { value: 'batiment', label: t('home.service_batiment'), img: '/service-batiment.jpeg', desc: t('home.service_batiment_desc') },
    { value: 'bureau', label: t('home.service_bureau'), img: '/service-bureau.jpg', desc: t('home.service_bureau_desc') },
    { value: 'jardin', label: t('home.service_jardin'), img: '/service-jardin.jpg', desc: t('home.service_jardin_desc') },
  ];

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden text-white">
        <div className="absolute inset-0">
          <img src="/hero-bg.webp" alt="" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-br from-blue-900/80 via-blue-800/70 to-indigo-900/80" />
        </div>

        <div className="container mx-auto px-4 py-24 md:py-32 relative z-10">
          <motion.div initial="hidden" animate="visible" variants={stagger} className="max-w-3xl mx-auto text-center">
            <motion.div variants={fadeUp} className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-sm rounded-full px-4 py-2 mb-8 text-sm">
              <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
              Tandhifa
            </motion.div>

            <motion.h1 variants={fadeUp} className="text-4xl md:text-6xl font-extrabold mb-6 leading-tight">
              {t('home.hero_title')}
            </motion.h1>

            <motion.p variants={fadeUp} className="text-lg md:text-xl text-blue-100 mb-10 max-w-2xl mx-auto leading-relaxed">
              {t('home.hero_subtitle')}
            </motion.p>

            {!user && (
              <motion.div variants={fadeUp} className="flex flex-col sm:flex-row justify-center gap-4">
                <Link to="/register" className="bg-white text-blue-700 px-8 py-4 rounded-xl font-bold text-lg hover:bg-blue-50 transition-all shadow-xl shadow-blue-900/20 flex items-center justify-center gap-2">
                  {t('home.start_free')} <FaArrowRight />
                </Link>
                <Link to="/login" className="border-2 border-white/30 text-white px-8 py-4 rounded-xl font-semibold text-lg hover:bg-white/10 transition-all backdrop-blur-sm">
                  {t('home.login')}
                </Link>
              </motion.div>
            )}
          </motion.div>
        </div>
      </section>

      {/* Services */}
      <section className="py-20 bg-white">
        <div className="container mx-auto px-4">
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={stagger} className="text-center mb-14">
            <motion.p variants={fadeUp} className="text-blue-600 font-semibold text-sm uppercase tracking-wide mb-2">{t('home.services_title')}</motion.p>
            <motion.h2 variants={fadeUp} className="text-3xl md:text-4xl font-bold text-gray-900">{t('home.services_subtitle')}</motion.h2>
          </motion.div>

          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={stagger} className="grid grid-cols-2 md:grid-cols-5 gap-4 md:gap-6">
            {services.map(({ value, label, img, desc }) => (
              <motion.div key={value} variants={fadeUp} whileHover={{ y: -6 }}
                onClick={() => handleServiceClick(value)}
                className="rounded-2xl overflow-hidden cursor-pointer hover:shadow-xl transition-all border border-gray-100 bg-white group"
              >
                <div className="h-36 overflow-hidden">
                  <img src={img} alt={label} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300" />
                </div>
                <div className="p-4 text-center">
                  <h3 className="font-bold text-gray-900">{label}</h3>
                  <p className="text-gray-500 text-xs mt-1">{desc}</p>
                  <div className="flex items-center justify-center gap-1 mt-2 text-blue-600">
                    <FaMapMarkerAlt className="text-[10px]" />
                    <span className="text-xs font-medium">
                      {user?.ville || t('home.all_tunisia')}
                    </span>
                  </div>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-20 bg-gray-50">
        <div className="container mx-auto px-4">
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={stagger} className="text-center mb-14">
            <motion.p variants={fadeUp} className="text-blue-600 font-semibold text-sm uppercase tracking-wide mb-2">{t('home.how_title')}</motion.p>
            <motion.h2 variants={fadeUp} className="text-3xl md:text-4xl font-bold text-gray-900">{t('home.how_subtitle')}</motion.h2>
          </motion.div>

          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={stagger} className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
            {[
              { step: '1', title: t('home.step1_title'), desc: t('home.step1_desc') },
              { step: '2', title: t('home.step2_title'), desc: t('home.step2_desc') },
              { step: '3', title: t('home.step3_title'), desc: t('home.step3_desc') },
            ].map(({ step, title, desc }) => (
              <motion.div key={step} variants={fadeUp} className="text-center">
                <div className="w-14 h-14 bg-blue-600 text-white rounded-2xl flex items-center justify-center text-xl font-bold mx-auto mb-4">
                  {step}
                </div>
                <h3 className="text-lg font-bold text-gray-900 mb-2">{title}</h3>
                <p className="text-gray-500 text-sm leading-relaxed">{desc}</p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* CTA */}
      {!user && (
        <section className="relative overflow-hidden bg-gradient-to-br from-blue-600 to-indigo-800 text-white py-20">
          <div className="absolute inset-0 opacity-10">
            <div className="absolute top-0 right-0 w-96 h-96 bg-white rounded-full blur-3xl" />
          </div>
          <div className="container mx-auto px-4 text-center relative z-10">
            <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={stagger}>
              <motion.h2 variants={fadeUp} className="text-3xl md:text-4xl font-bold mb-4">
                {t('home.cta_title')}
              </motion.h2>
              <motion.p variants={fadeUp} className="text-blue-100 text-lg mb-8 max-w-xl mx-auto">
                {t('home.cta_subtitle')}
              </motion.p>
              <motion.div variants={fadeUp}>
                <Link to="/register" className="inline-flex items-center gap-2 bg-white text-blue-700 px-8 py-4 rounded-xl font-bold text-lg hover:bg-blue-50 transition-all shadow-xl">
                  {t('home.cta_button')} <FaArrowRight />
                </Link>
              </motion.div>
            </motion.div>
          </div>
        </section>
      )}

    </div>
  );
};

export default Home;
