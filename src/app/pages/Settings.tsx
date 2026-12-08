import { useState, useRef } from 'react';
import { useNavigate } from 'react-router';
import {
  ChevronLeft, ChevronRight, Moon, Sun, Bell, Globe, Layout, Sliders, Download,
  Trash2, LogOut, User, Check, Camera, Palette, 
  X, CheckCircle2
} from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { useLanguage } from '../i18n/LanguageContext';
import { LANGUAGES, Language } from '../i18n/translations';
import { useAuth } from '../auth/AuthContext';
import { Modal } from '../components/Modal';
import { Watermark } from '../components/Watermark';
import { NexosLogo } from '../components/NexosLogo';

type Section = 'main' | 'profile' | 'ui' | 'behavior' | 'notifications';

const ACCENT_COLORS = [
  { key: 'blue', label: 'Синій', cls: 'bg-blue-600', ring: 'ring-blue-600' },
  { key: 'indigo', label: 'Індиго', cls: 'bg-indigo-600', ring: 'ring-indigo-600' },
  { key: 'purple', label: 'Фіолетовий', cls: 'bg-purple-600', ring: 'ring-purple-600' },
  { key: 'emerald', label: 'Смарагдовий', cls: 'bg-emerald-500', ring: 'ring-emerald-500' },
  { key: 'rose', label: 'Рожевий', cls: 'bg-rose-500', ring: 'ring-rose-500' },
  { key: 'amber', label: 'Бурштиновий', cls: 'bg-amber-500', ring: 'ring-amber-500' },
];

export function Settings() {
  const navigate = useNavigate();
  const { isDarkMode, toggleDarkMode, userProfile, updateUserProfile, uiPreferences, updateUIPreferences, logActivity, clearData } = useAppContext();
  const { signOut } = useAuth();
  const { t, language, setLanguage } = useLanguage();

  const [section, setSection] = useState<Section>('main');
  const [firstName, setFirstName] = useState(userProfile.firstName);
  const [lastName, setLastName] = useState(userProfile.lastName);
  const [email, setEmail] = useState(userProfile.email);
  const [saved, setSaved] = useState(false);
  const [avatar, setAvatar] = useState<string>(() => localStorage.getItem('nexos_avatar') || '');
  const [accentColor, setAccentColor] = useState(() => localStorage.getItem('nexos_accent') || 'blue');
  const [logoutModal, setLogoutModal] = useState(false);
  const [clearModal, setClearModal] = useState(false);
  const [clearItems, setClearItems] = useState({ tasks: false, habits: false, transactions: false, goals: false, all: false });
  const [cleared, setCleared] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);

  const handleSaveProfile = () => {
    updateUserProfile({ firstName, lastName, email });
    logActivity({ type: 'settings_changed', title: t('settings.save'), description: `${firstName} ${lastName}`, module: 'system', status: 'success' });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const url = ev.target?.result as string;
      setAvatar(url);
      localStorage.setItem('nexos_avatar', url);
    };
    reader.readAsDataURL(file);
  };

  const handleAccentChange = (key: string) => {
    setAccentColor(key);
    localStorage.setItem('nexos_accent', key);
  };

  const handleLogout = async () => {
    await signOut();
  };

  const handleClearData = () => {
    clearData(clearItems);
    setCleared(true);
    setClearModal(false);
    setClearItems({ tasks: false, habits: false, transactions: false, goals: false, all: false });
    setTimeout(() => setCleared(false), 3000);
  };

  const DENSITY_OPTIONS = [
    { key: 'compact', labelKey: 'settings.compact', descKey: 'Більше інформації на екрані' },
    { key: 'comfortable', labelKey: 'settings.comfortable', descKey: 'Збалансований вигляд' },
    { key: 'spacious', labelKey: 'settings.spacious', descKey: 'Більше пустого простору' },
  ] as const;

  const COMPLEXITY_OPTIONS = [
    { key: 'beginner', label: 'Початківець', desc: 'Базові функції, підказки' },
    { key: 'intermediate', label: 'Середній', desc: 'Усі модулі активні' },
    { key: 'advanced', label: 'Просунутий', desc: 'Розширена аналітика і контроль' },
  ] as const;

  const NOTIF_TYPES = [
    { key: 'budget', label: t('analytics.notif_budget'), desc: t('analytics.notif_desc_budget'), icon: '💰' },
    { key: 'habits', label: t('analytics.notif_habits'), desc: t('analytics.notif_desc_habits'), icon: '🔥' },
    { key: 'goals', label: t('analytics.notif_goals'), desc: t('analytics.notif_desc_goals'), icon: '🎯' },
    { key: 'weekly', label: t('analytics.notif_weekly'), desc: t('analytics.notif_desc_weekly'), icon: '📊' },
    { key: 'risk', label: t('analytics.notif_risk'), desc: t('analytics.notif_desc_risk'), icon: '⚠️' },
  ];

  const [notifSettings, setNotifSettings] = useState<Record<string, boolean>>({
    budget: true, habits: true, goals: true, weekly: false, risk: true,
  });

  const Section_Main = (
    <div className="space-y-4">
      {/* Profile Card */}
      <button onClick={() => setSection('profile')} className="w-full bg-white dark:bg-gray-800 rounded-[24px] p-4 shadow-sm border border-gray-100 dark:border-gray-700/50 flex items-center gap-3 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
        <div className="w-14 h-14 rounded-2xl overflow-hidden bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center flex-shrink-0">
          {avatar ? <img src={avatar} className="w-full h-full object-cover" alt="avatar" /> : (
            <span className="text-white font-bold text-xl">{userProfile.firstName.charAt(0)}</span>
          )}
        </div>
        <div className="flex-1 text-left">
          <p className="font-bold text-gray-900 dark:text-white">{userProfile.firstName} {userProfile.lastName}</p>
          <p className="text-xs text-gray-400">{userProfile.email}</p>
        </div>
        <ChevronRight size={18} className="text-gray-400" />
      </button>

      {/* Settings Groups */}
      {[
        {
          title: t('settings.appearance'),
          items: [
            { icon: <Moon size={18} />, label: isDarkMode ? t('settings.dark') : t('settings.light'), sub: 'Тема інтерфейсу', action: toggleDarkMode, right: <div className={`w-10 h-6 rounded-full relative transition-colors ${isDarkMode ? 'bg-blue-600' : 'bg-gray-300'}`}><div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${isDarkMode ? 'left-5' : 'left-1'}`}/></div> },
            { icon: <Globe size={18} />, label: t('settings.language'), sub: LANGUAGES[language].flag + ' ' + LANGUAGES[language].nativeName, action: () => setSection('ui'), right: <ChevronRight size={16} className="text-gray-400" /> },
            { icon: <Palette size={18} />, label: t('settings.color_accent'), sub: ACCENT_COLORS.find(a => a.key === accentColor)?.label, action: () => setSection('ui'), right: <div className={`w-5 h-5 rounded-full ${ACCENT_COLORS.find(a => a.key === accentColor)?.cls}`} /> },
            { icon: <Layout size={18} />, label: t('settings.density'), sub: t(`settings.${uiPreferences.density || 'comfortable'}`), action: () => setSection('ui'), right: <ChevronRight size={16} className="text-gray-400" /> },
          ],
        },
        {
          title: t('settings.notifications'),
          items: [
            { icon: <Bell size={18} />, label: t('settings.notifications'), sub: t('settings.notifications_desc'), action: () => setSection('notifications'), right: <ChevronRight size={16} className="text-gray-400" /> },
          ],
        },
        {
          title: t('settings.data'),
          items: [
            { icon: <Download size={18} />, label: t('settings.export_data'), sub: 'JSON, CSV, TXT', action: () => navigate('/export'), right: <ChevronRight size={16} className="text-gray-400" /> },
            { icon: <Trash2 size={18} className="text-rose-500" />, label: <span className="text-rose-500">{t('settings.clear_data')}</span>, sub: 'Вибрати що видалити', action: () => setClearModal(true), right: <ChevronRight size={16} className="text-gray-400" /> },
            { icon: <LogOut size={18} className="text-rose-500" />, label: <span className="text-rose-500">{t('settings.logout')}</span>, sub: 'Вийти з NEXOS', action: () => setLogoutModal(true), right: <ChevronRight size={16} className="text-gray-400" /> },
          ],
        },
      ].map(group => (
        <div key={group.title} className="bg-white dark:bg-gray-800 rounded-[24px] shadow-sm border border-gray-100 dark:border-gray-700/50 overflow-hidden">
          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-4 pt-4 pb-1">{group.title}</p>
          {group.items.map((item, i) => (
            <button key={i} onClick={item.action}
              className="w-full flex items-center gap-3 px-4 py-3.5 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors text-left border-t border-gray-50 dark:border-gray-700/30 first:border-t-0">
              <div className="w-8 h-8 rounded-xl bg-gray-50 dark:bg-gray-700/50 flex items-center justify-center flex-shrink-0 text-gray-600 dark:text-gray-300">
                {item.icon}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">{item.label}</p>
                {item.sub && <p className="text-[11px] text-gray-400 dark:text-gray-500 truncate">{item.sub}</p>}
              </div>
              {item.right}
            </button>
          ))}
        </div>
      ))}
    </div>
  );

  const Section_Profile = (
    <div className="space-y-4">
      {/* Avatar */}
      <div className="bg-white dark:bg-gray-800 rounded-[24px] shadow-sm border border-gray-100 dark:border-gray-700/50 p-5">
        <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-4">{t('settings.avatar')}</p>
        <div className="flex items-center gap-4">
          <div className="relative w-20 h-20 flex-shrink-0">
            <div className="w-full h-full rounded-2xl overflow-hidden bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center">
              {avatar ? <img src={avatar} className="w-full h-full object-cover" alt="avatar" /> : (
                <span className="text-white font-bold text-2xl">{firstName.charAt(0) || 'U'}</span>
              )}
            </div>
            <button
              onClick={() => fileRef.current?.click()}
              className="absolute -bottom-1 -right-1 w-7 h-7 bg-blue-600 rounded-full flex items-center justify-center shadow-lg hover:bg-blue-700 transition-colors"
            >
              <Camera size={14} className="text-white" />
            </button>
          </div>
          <div>
            <button onClick={() => fileRef.current?.click()} className="text-sm font-bold text-blue-600 dark:text-blue-400 block mb-1">
              {t('settings.change_avatar')}
            </button>
            {avatar && (
              <button onClick={() => { setAvatar(''); localStorage.removeItem('nexos_avatar'); }}
                className="text-xs text-rose-500 hover:underline">Видалити фото</button>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
        </div>
      </div>

      {/* Profile fields */}
      <div className="bg-white dark:bg-gray-800 rounded-[24px] shadow-sm border border-gray-100 dark:border-gray-700/50 p-5 space-y-4">
        <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">{t('settings.profile')}</p>
        {[
          { label: t('settings.first_name'), value: firstName, onChange: setFirstName, placeholder: "Ярослав" },
          { label: t('settings.last_name'), value: lastName, onChange: setLastName, placeholder: "Сторожук" },
          { label: t('settings.email'), value: email, onChange: setEmail, placeholder: "you@example.com" },
        ].map(field => (
          <div key={field.label}>
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block">{field.label}</label>
            <input value={field.value} onChange={e => field.onChange(e.target.value)} placeholder={field.placeholder}
              className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-700/50 border border-gray-100 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/20 text-sm" />
          </div>
        ))}
      </div>

      {saved && (
        <div className="flex items-center gap-2 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-900/30 rounded-xl p-3">
          <CheckCircle2 size={16} className="text-emerald-500" />
          <span className="text-sm font-bold text-emerald-700 dark:text-emerald-400">Збережено!</span>
        </div>
      )}
      <button onClick={handleSaveProfile} className="w-full py-3.5 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 transition-colors">
        {t('settings.save')}
      </button>
    </div>
  );

  const Section_UI = (
    <div className="space-y-4">
      {/* Language */}
      <div className="bg-white dark:bg-gray-800 rounded-[24px] shadow-sm border border-gray-100 dark:border-gray-700/50 p-5">
        <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3 flex items-center gap-2"><Globe size={14} /> {t('settings.language')}</p>
        <div className="grid grid-cols-4 gap-2">
          {(Object.keys(LANGUAGES) as Language[]).map(lang => (
            <button key={lang} onClick={() => setLanguage(lang)}
              className={`flex flex-col items-center gap-1.5 p-2.5 rounded-xl border transition-all ${language === lang ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-400 dark:border-blue-700' : 'border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50'}`}>
              <span className="text-xl">{LANGUAGES[lang].flag}</span>
              <span className={`text-[9px] font-bold text-center leading-tight ${language === lang ? 'text-blue-700 dark:text-blue-300' : 'text-gray-500 dark:text-gray-400'}`}>
                {LANGUAGES[lang].nativeName.split(' ')[0]}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Accent color */}
      <div className="bg-white dark:bg-gray-800 rounded-[24px] shadow-sm border border-gray-100 dark:border-gray-700/50 p-5">
        <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3 flex items-center gap-2"><Palette size={14} /> {t('settings.color_accent')}</p>
        <div className="flex gap-3 flex-wrap">
          {ACCENT_COLORS.map(acc => (
            <button key={acc.key} onClick={() => handleAccentChange(acc.key)}
              className={`w-10 h-10 rounded-2xl ${acc.cls} transition-all active:scale-90 ${accentColor === acc.key ? `ring-4 ring-offset-2 ring-offset-white dark:ring-offset-gray-800 ${acc.ring}` : ''}`} />
          ))}
        </div>
        <p className="text-xs text-gray-400 mt-3">Вибраний: {ACCENT_COLORS.find(a => a.key === accentColor)?.label}</p>
      </div>

      {/* Density */}
      <div className="bg-white dark:bg-gray-800 rounded-[24px] shadow-sm border border-gray-100 dark:border-gray-700/50 p-5">
        <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3 flex items-center gap-2"><Layout size={14} /> {t('settings.density')}</p>
        <div className="space-y-2">
          {DENSITY_OPTIONS.map(opt => (
            <button key={opt.key} onClick={() => updateUIPreferences({ density: opt.key as any })}
              className={`w-full flex items-center gap-3 p-3.5 rounded-xl border text-left transition-all ${uiPreferences.density === opt.key ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-300 dark:border-blue-800' : 'border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/30'}`}>
              <div className={`w-4 h-4 rounded-full border-2 flex-shrink-0 ${uiPreferences.density === opt.key ? 'bg-blue-600 border-blue-600' : 'border-gray-300 dark:border-gray-600'}`} />
              <div>
                <p className={`text-sm font-bold ${uiPreferences.density === opt.key ? 'text-blue-700 dark:text-blue-300' : 'text-gray-700 dark:text-gray-200'}`}>{t(opt.labelKey)}</p>
                <p className="text-xs text-gray-400">{opt.descKey}</p>
              </div>
              {uiPreferences.density === opt.key && <Check size={14} className="text-blue-600 ml-auto" />}
            </button>
          ))}
        </div>
      </div>

      {/* Complexity */}
      <div className="bg-white dark:bg-gray-800 rounded-[24px] shadow-sm border border-gray-100 dark:border-gray-700/50 p-5">
        <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3 flex items-center gap-2"><Sliders size={14} /> Складність інтерфейсу</p>
        <div className="space-y-2">
          {COMPLEXITY_OPTIONS.map(opt => (
            <button key={opt.key} onClick={() => updateUIPreferences({ complexity: opt.key as any })}
              className={`w-full flex items-center gap-3 p-3.5 rounded-xl border text-left transition-all ${uiPreferences.complexity === opt.key ? 'bg-purple-50 dark:bg-purple-900/20 border-purple-300 dark:border-purple-800' : 'border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/30'}`}>
              <div className={`w-4 h-4 rounded-full border-2 flex-shrink-0 ${uiPreferences.complexity === opt.key ? 'bg-purple-600 border-purple-600' : 'border-gray-300 dark:border-gray-600'}`} />
              <div className="flex-1">
                <p className={`text-sm font-bold ${uiPreferences.complexity === opt.key ? 'text-purple-700 dark:text-purple-300' : 'text-gray-700 dark:text-gray-200'}`}>{opt.label}</p>
                <p className="text-xs text-gray-400">{opt.desc}</p>
              </div>
              {uiPreferences.complexity === opt.key && <Check size={14} className="text-purple-600" />}
            </button>
          ))}
        </div>
        <div className="mt-3 p-3 bg-gray-50 dark:bg-gray-700/30 rounded-xl">
          <p className="text-[11px] text-gray-500">
            {uiPreferences.complexity === 'beginner' && '📚 Активний режим: базові функції, підказки, спрощений інтерфейс'}
            {uiPreferences.complexity === 'intermediate' && '⚡ Активний режим: всі модулі, рекомендації, стандартний інтерфейс'}
            {(uiPreferences.complexity === 'advanced' || !uiPreferences.complexity) && '🔬 Активний режим: розширена аналітика, сценарне моделювання, повний контроль'}
          </p>
        </div>
      </div>
    </div>
  );

  const Section_Notifications = (
    <div className="space-y-4">
      <div className="bg-blue-50 dark:bg-blue-900/10 rounded-2xl p-4 border border-blue-100 dark:border-blue-900/30">
        <p className="text-xs font-bold text-blue-600 uppercase tracking-wider mb-1">Налаштування сповіщень</p>
        <p className="text-xs text-blue-600/70 dark:text-blue-400/70">Виберіть які сповіщення ви хочете отримувати від NEXOS</p>
      </div>
      {NOTIF_TYPES.map(notif => (
        <div key={notif.key} className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700/50 p-4">
          <div className="flex items-start gap-3">
            <span className="text-2xl flex-shrink-0">{notif.icon}</span>
            <div className="flex-1">
              <div className="flex justify-between items-center mb-1">
                <p className="text-sm font-bold text-gray-900 dark:text-white">{notif.label}</p>
                <button
                  onClick={() => setNotifSettings(p => ({ ...p, [notif.key]: !p[notif.key] }))}
                  className={`w-11 h-6 rounded-full relative transition-colors flex-shrink-0 ${notifSettings[notif.key] ? 'bg-blue-600' : 'bg-gray-200 dark:bg-gray-700'}`}
                >
                  <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all shadow-sm ${notifSettings[notif.key] ? 'left-6' : 'left-1'}`} />
                </button>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">{notif.desc}</p>
              {notifSettings[notif.key] && (
                <div className="mt-2 flex items-center gap-1.5 bg-emerald-50 dark:bg-emerald-900/10 rounded-lg px-2 py-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">Активно</span>
                </div>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );

  const sectionContent: Record<Section, React.ReactNode> = {
    main: Section_Main,
    profile: Section_Profile,
    ui: Section_UI,
    behavior: Section_UI,
    notifications: Section_Notifications,
  };

  const sectionTitle: Record<Section, string> = {
    main: t('settings.title'),
    profile: t('settings.profile'),
    ui: t('settings.appearance'),
    behavior: t('settings.appearance'),
    notifications: t('settings.notifications'),
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#f8fafc] dark:bg-[#121212]">
      {/* Header */}
      <div className="sticky top-0 z-20 bg-white/95 dark:bg-[#121212]/95 backdrop-blur-xl border-b border-gray-200/50 dark:border-gray-800 px-4 py-4 flex items-center gap-3">
        {section !== 'main' ? (
          <button onClick={() => setSection('main')} className="w-9 h-9 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center hover:bg-gray-200 transition-colors">
            <ChevronLeft size={20} className="text-gray-700 dark:text-gray-300" />
          </button>
        ) : (
          <button onClick={() => navigate(-1)} className="w-9 h-9 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center hover:bg-gray-200 transition-colors">
            <ChevronLeft size={20} className="text-gray-700 dark:text-gray-300" />
          </button>
        )}
        <div className="flex items-center gap-2 flex-1">
          {section === 'main' && <NexosLogo size={28} />}
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">{sectionContent[section] ? sectionTitle[section] : t('settings.title')}</h1>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 p-4 max-w-md mx-auto w-full">
        {sectionContent[section]}

        {cleared && (
          <div className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-emerald-600 text-white px-4 py-2 rounded-xl shadow-lg text-sm font-bold z-50">
            ✓ Дані очищено
          </div>
        )}
      </div>

      {/* Bottom navigation for main section */}
      {section === 'main' && (
        <div className="px-4 pb-4 grid grid-cols-3 gap-2 max-w-md mx-auto w-full">
          {[
            { icon: <User size={18} />, label: t('settings.profile'), key: 'profile' as Section },
            { icon: <Palette size={18} />, label: t('settings.appearance'), key: 'ui' as Section },
            { icon: <Bell size={18} />, label: t('settings.notifications'), key: 'notifications' as Section },
          ].map(nav => (
            <button key={nav.key} onClick={() => setSection(nav.key)}
              className="flex flex-col items-center gap-1 p-2 rounded-xl bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700/50 text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:border-blue-300 transition-all shadow-sm">
              {nav.icon}
              <span className="text-[9px] font-bold uppercase tracking-wide">{nav.label}</span>
            </button>
          ))}
        </div>
      )}

      <Watermark />

      {/* Logout Modal */}
      <Modal isOpen={logoutModal} onClose={() => setLogoutModal(false)} title={t('settings.logout')}>
        <div className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-300 text-center">{t('settings.logout_confirm')}</p>
          <div className="flex gap-3">
            <button onClick={() => setLogoutModal(false)} className="flex-1 py-3 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 font-bold rounded-xl">{t('common.cancel')}</button>
            <button onClick={handleLogout} className="flex-1 py-3 bg-rose-600 text-white font-bold rounded-xl">{t('common.yes')}, вийти</button>
          </div>
        </div>
      </Modal>

      {/* Clear Data Modal */}
      <Modal isOpen={clearModal} onClose={() => setClearModal(false)} title={t('settings.clear_data')}>
        <div className="space-y-4">
          <p className="text-sm text-rose-600 dark:text-rose-400 font-medium">{t('settings.clear_confirm')}</p>
          <p className="text-xs text-gray-500">{t('settings.clear_select')}:</p>
          <div className="space-y-2">
            {[
              { key: 'all' as const, label: '⚠️ Усі дані (профіль лишається)', danger: true },
              { key: 'tasks' as const, label: '✅ Задачі', danger: false },
              { key: 'habits' as const, label: '🔥 Звички', danger: false },
              { key: 'transactions' as const, label: '💳 Транзакції', danger: false },
              { key: 'goals' as const, label: '🎯 Цілі', danger: false },
            ].map(item => (
              <button key={item.key}
                onClick={() => setClearItems(p => ({ ...p, [item.key]: !p[item.key] }))}
                className={`w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-all ${clearItems[item.key] ? (item.danger ? 'bg-rose-50 border-rose-400 dark:bg-rose-900/20' : 'bg-blue-50 border-blue-300 dark:bg-blue-900/20') : 'border-gray-100 dark:border-gray-700'}`}>
                <div className={`w-5 h-5 rounded border-2 flex items-center justify-center ${clearItems[item.key] ? (item.danger ? 'bg-rose-500 border-rose-500' : 'bg-blue-500 border-blue-500') : 'border-gray-300 dark:border-gray-600'}`}>
                  {clearItems[item.key] && <Check size={12} className="text-white" />}
                </div>
                <span className={`text-sm font-medium ${item.danger ? 'text-rose-600 dark:text-rose-400' : 'text-gray-700 dark:text-gray-300'}`}>{item.label}</span>
              </button>
            ))}
          </div>
          <div className="flex gap-3">
            <button onClick={() => setClearModal(false)} className="flex-1 py-3 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 font-bold rounded-xl">{t('common.cancel')}</button>
            <button onClick={handleClearData} disabled={!Object.values(clearItems).some(Boolean)}
              className="flex-1 py-3 bg-rose-600 disabled:opacity-40 text-white font-bold rounded-xl">Очистити</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
