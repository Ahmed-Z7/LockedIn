import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart3, Bell, BookOpen, CalendarDays, Layers, LayoutDashboard, Menu, Plus, Sparkles, Target, Trophy, User, Users, X,
} from 'lucide-react';
import { useLocation } from 'wouter';
import { useAuth } from '@/_core/hooks/useAuth';
import { getLoginUrl } from '@/const';
import octopus from '@/assets/octopus-small.webp';
import GlowButton from './GlowButton';
import ThemeSwitcher from './ThemeSwitcher';
import { trpc } from '@/lib/trpc';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/contexts/LanguageContext';

export default function Navbar() {
  const [location, setLocation] = useLocation();
  const { isAuthenticated } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const { data: unreadCount } = trpc.notifications.unreadCount.useQuery(undefined, {
    enabled: isAuthenticated,
    refetchInterval: 30000 // Refetch every 30s
  });
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const go = (path: string) => {
    setIsMenuOpen(false);
    setLocation(path);
  };
  const enter = () => {
    window.location.href = getLoginUrl();
  };

  const isActive = (path: string) =>
    location === path ||
    location.startsWith(`${path}/`) ||
    (path === '/schedule' && location.startsWith('/study-tools/')) ||
    (path === '/community' && /^\/(groups|messages)(\/|$)/.test(location));

  const links = [
    ...(isAuthenticated ? [{ label: t('nav.dashboard'), path: '/dashboard', icon: LayoutDashboard }] : []),
    { label: t('nav.learning'), path: '/start-learning', icon: BookOpen },
    { label: t('nav.schedule'), path: '/schedule', icon: CalendarDays },
    { label: t('nav.aicoach'), path: '/ai-coach', icon: Sparkles },
    { label: t('nav.challenges'), path: '/challenges', icon: Target },
    { label: t('nav.leaderboard'), path: '/leaderboard', icon: Trophy },
    { label: t('nav.analytics'), path: '/analytics', icon: BarChart3 },
    { label: t('nav.community'), path: '/community', icon: Users },
  ];
  const phoneLinks = isAuthenticated
    ? [
        ...links,
        { label: t('nav.flashcards'), path: '/flash-cards', icon: Layers },
        { label: t('nav.newpost'), path: '/add-post', icon: Plus },
        { label: t('nav.profile'), path: '/profile', icon: User },
      ]
    : links;

  const iconButton =
    'grid place-items-center h-10 min-w-10 rounded-xl text-slate-600 dark:text-gray-300 hover:text-purple-700 dark:hover:text-white hover:bg-purple-500/10 dark:hover:bg-white/10 transition-colors';
  const activeIcon = 'bg-purple-500/15 text-purple-700 dark:text-purple-300';

  return (
    <motion.nav
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      className="fixed top-2 sm:top-3 inset-x-2 sm:inset-x-4 z-50 mx-auto max-w-[1360px]"
    >
      <div className="flex h-14 sm:h-16 items-center justify-between gap-3 rounded-2xl px-2.5 sm:px-4 border border-purple-200 dark:border-purple-400/20 bg-white/85 dark:bg-[#0c0d1c]/85 backdrop-blur-xl shadow-lg shadow-purple-500/10 dark:shadow-black/40">
        {/* Logo */}
        <button
          type="button"
          className="flex shrink-0 items-center gap-2"
          onClick={() => go('/')}
        >
          <img
            src={octopus}
            alt=""
            className="w-11 sm:w-[52px] h-auto dark:brightness-125 drop-shadow-[0_0_10px_rgba(147,51,234,0.55)]"
          />
          <span className="max-[349px]:sr-only text-lg font-extrabold tracking-tight bg-gradient-to-r from-purple-600 to-indigo-600 dark:from-purple-300 dark:to-indigo-300 bg-clip-text text-transparent">
            LOCKEDIN
          </span>
        </button>

        {/* Navigation Links */}
        <div className="hidden xl:flex items-center">
          {links.map((item) => (
            <button
              key={item.path}
              type="button"
              onClick={() => go(item.path)}
              aria-current={isActive(item.path) ? 'page' : undefined}
              className={cn(
                'relative h-10 px-2.5 2xl:px-3.5 rounded-xl text-sm font-semibold whitespace-nowrap transition-colors',
                isActive(item.path)
                  ? 'text-white'
                  : 'text-slate-600 dark:text-gray-300 hover:text-purple-700 dark:hover:text-white hover:bg-purple-500/10 dark:hover:bg-white/5'
              )}
            >
              {isActive(item.path) && (
                <motion.span
                  layoutId="nav-active"
                  transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                  className="absolute inset-0 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 shadow-[0_4px_18px_rgba(124,58,237,0.45)]"
                />
              )}
              <span className="relative">{item.label}</span>
            </button>
          ))}
        </div>

        {/* Right Side Icons & CTA */}
        <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
          <button
            type="button"
            onClick={() => setLanguage(language === 'en' ? 'ar-eg' : 'en')}
            className={cn(iconButton, 'font-bold', language === 'en' ? 'text-lg' : 'text-xs')}
            title={language === 'en' ? 'العربية' : 'English'}
          >
            {language === 'en' ? 'ع' : 'EN'}
          </button>
          <ThemeSwitcher className={iconButton} />
          {isAuthenticated && (
            <>
              <button
                type="button"
                onClick={() => go('/add-post')}
                className={cn(iconButton, 'max-sm:hidden', isActive('/add-post') && activeIcon)}
                title={t('nav.newpost')}
              >
                <Plus className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => go('/notifications')}
                className={cn(iconButton, 'relative', isActive('/notifications') && activeIcon)}
                title={t('nav.notifications')}
              >
                <Bell className="w-5 h-5" />
                {!!unreadCount && (
                  <span className="absolute top-2 right-2 w-2 h-2 bg-pink-500 rounded-full shadow-[0_0_10px_rgba(236,72,153,0.8)]" />
                )}
              </button>
              <button
                type="button"
                onClick={() => go('/profile')}
                className={cn(iconButton, 'max-sm:hidden', isActive('/profile') && activeIcon)}
                title={t('nav.profile')}
              >
                <User className="w-5 h-5" />
              </button>
            </>
          )}
          {!isAuthenticated && (
            <GlowButton variant="violet" size="sm" className="max-sm:hidden whitespace-nowrap" onClick={enter}>
              {t('nav.getstarted')}
            </GlowButton>
          )}
          <button
            type="button"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            aria-expanded={isMenuOpen}
            aria-controls="nav-menu"
            aria-label={t(isMenuOpen ? 'nav.closemenu' : 'nav.openmenu')}
            className={cn(iconButton, 'xl:hidden', isMenuOpen && activeIcon)}
          >
            {isMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Every page, for screens without room for the links */}
      {isMenuOpen && (
        <motion.div
          id="nav-menu"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}
          className="xl:hidden mt-2 max-h-[calc(100dvh-5.5rem)] overflow-y-auto rounded-2xl p-2.5 grid grid-cols-2 sm:grid-cols-3 gap-2 border border-purple-200 dark:border-purple-400/20 bg-white dark:bg-[#0c0d1c] shadow-2xl"
        >
          {phoneLinks.map((item) => (
            <button
              key={item.path}
              type="button"
              onClick={() => go(item.path)}
              aria-current={isActive(item.path) ? 'page' : undefined}
              className={cn(
                'flex items-center gap-2.5 min-h-12 px-3 rounded-xl text-start text-sm font-semibold',
                isActive(item.path)
                  ? 'text-white bg-gradient-to-r from-purple-600 to-indigo-600'
                  : 'text-slate-700 dark:text-gray-200 bg-purple-500/5 dark:bg-white/5'
              )}
            >
              <item.icon className={cn('w-5 h-5 shrink-0', !isActive(item.path) && 'text-purple-600 dark:text-purple-400')} />
              {item.label}
            </button>
          ))}
          {!isAuthenticated && (
            <GlowButton variant="violet" size="md" className="col-span-full sm:hidden" onClick={enter}>
              {t('nav.getstarted')}
            </GlowButton>
          )}
        </motion.div>
      )}
    </motion.nav>
  );
}
