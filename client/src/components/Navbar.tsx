import { useState } from 'react';
import { motion } from 'framer-motion';
import { Bell, Menu, Plus, User, X } from 'lucide-react';
import { useLocation } from 'wouter';
import { useAuth } from '@/_core/hooks/useAuth';
import { getLoginUrl, APP_LOGO } from '@/const';
import GlowButton from './GlowButton';
import ThemeSwitcher from './ThemeSwitcher';
import { trpc } from '@/lib/trpc';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/contexts/LanguageContext';
import { Languages } from 'lucide-react';

export default function Navbar() {
  const [, setLocation] = useLocation();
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
  const enter = () => (isAuthenticated ? go('/dashboard') : (window.location.href = getLoginUrl()));

  const links = [
    { label: t('nav.learning'), path: '/start-learning' },
    { label: t('nav.schedule'), path: '/schedule' },
    { label: t('nav.leaderboard'), path: '/leaderboard' },
    { label: t('nav.aicoach'), path: '/ai-coach' },
    { label: t('nav.challenges'), path: '/challenges' },
    { label: t('nav.analytics'), path: '/analytics' },
    { label: t('nav.community'), path: '/community' },
  ];
  const phoneLinks = isAuthenticated
    ? [...links, { label: t('nav.newpost'), path: '/add-post' }, { label: t('nav.profile'), path: '/profile' }]
    : links;

  return (
    <motion.nav
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.5 }}
      className="fixed top-0 left-0 right-0 z-50 bg-white/70 dark:bg-background/25 backdrop-blur-md dark:backdrop-blur-md border-b border-[#E5E7EB] dark:border-purple-500/20"
      style={{
        boxShadow: '0 4px 16px rgba(99, 102, 241, 0.08)',
      }}
    >
      <div className="container flex items-center justify-between py-3 sm:py-4">
        {/* Logo */}
        <motion.div
          className="flex shrink-0 items-center gap-2 cursor-pointer"
          whileHover={{ scale: 1.05 }}
          onClick={() => setLocation('/')}
        >
          <div className="relative flex items-center justify-center">
            <motion.div
              className="absolute inset-0 bg-gradient-to-r from-[#9333EA] to-[#6366F1] dark:from-purple-600 dark:to-blue-600 rounded-lg blur opacity-50"
              animate={{ opacity: [0.3, 0.7, 0.3] }}
              transition={{ duration: 2, repeat: Infinity }}
            />
            <img 
              src={APP_LOGO} 
              alt="LockedIn Logo" 
              className="relative w-8 h-8 rounded-lg object-contain bg-white/10 dark:bg-background/10 backdrop-blur-sm p-1 shadow-md"
            />
          </div>
          <span className="text-xl font-bold text-[#334155] dark:bg-gradient-to-r dark:from-purple-400 dark:to-blue-400 dark:bg-clip-text dark:text-transparent">
            LOCKEDIN
          </span>
        </motion.div>

        {/* Navigation Links */}
        <div className="hidden xl:flex items-center gap-8">
          {links.map((item) => (
            <motion.button
              key={item.label}
              onClick={() => go(item.path)}
              className="text-[#64748B] dark:text-gray-300 hover:text-[#1E293B] dark:hover:text-foreground transition-colors relative group font-medium"
              whileHover={{ color: '#0F172A' }}
            >
              {item.label}
              <motion.div
                className="absolute bottom-0 left-0 h-0.5 bg-gradient-to-r from-[#9333EA] to-[#06B6D4] dark:from-purple-500 dark:to-blue-500"
                initial={{ width: 0 }}
                whileHover={{ width: '100%' }}
                transition={{ duration: 0.3 }}
              />
            </motion.button>
          ))}
        </div>

        {/* Right Side Icons & CTA */}
        <div className="flex items-center gap-1 sm:gap-3">
          <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => setLanguage(language === 'en' ? 'ar-eg' : 'en')}
            className="p-2 hover:bg-[#F1F3FF] dark:hover:bg-card rounded-lg transition-colors text-[#64748B] dark:text-gray-400 flex items-center gap-2 group"
            title="Switch Language"
          >
            <Languages className="w-5 h-5 group-hover:text-purple-500" />
            <span className="text-[10px] font-black uppercase tracking-tighter opacity-70">
                {language === 'en' ? 'EN' : 'AR'}
            </span>
          </motion.button>

          <ThemeSwitcher />
          {isAuthenticated && (
            <>
              <motion.button
                whileHover={{ scale: 1.1 }}
                onClick={() => go('/add-post')}
                className="max-sm:hidden p-2 hover:bg-[#F1F3FF] dark:hover:bg-card rounded-lg transition-colors text-[#64748B] dark:text-gray-400 hover:text-[#6366F1] dark:hover:text-purple-400"
                title="Create Post"
              >
                <Plus className="w-5 h-5" />
              </motion.button>
              <motion.button
                whileHover={{ scale: 1.1 }}
                onClick={() => go('/notifications')}
                className="p-2 hover:bg-[#F1F3FF] dark:hover:bg-card rounded-lg transition-colors text-[#64748B] dark:text-gray-400 hover:text-[#6366F1] dark:hover:text-purple-400 relative"
                title="Notifications"
              >
                <Bell className={cn(
                    "w-5 h-5 transition-all duration-500",
                    unreadCount && unreadCount > 0 
                      ? "text-purple-400 drop-shadow-[0_0_8px_rgba(168,85,247,0.8)] animate-pulse" 
                      : "text-slate-400 group-hover:text-purple-400"
                )} />
                {unreadCount && unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-pink-500 rounded-full border border-background shadow-[0_0_10px_rgba(236,72,153,0.8)]" />
                )}
              </motion.button>
              <motion.button
                whileHover={{ scale: 1.1 }}
                onClick={() => go('/profile')}
                className="max-sm:hidden p-2 hover:bg-[#F1F3FF] dark:hover:bg-card rounded-lg transition-colors text-[#64748B] dark:text-gray-400 hover:text-[#6366F1] dark:hover:text-purple-400"
                title="Profile"
              >
                <User className="w-5 h-5" />
              </motion.button>
            </>
          )}
          <GlowButton variant="indigo" size="md" className="max-sm:hidden whitespace-nowrap" onClick={enter}>
            {isAuthenticated ? t('nav.dashboard') : t('nav.getstarted')}
          </GlowButton>
          <button
            type="button"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            aria-expanded={isMenuOpen}
            aria-controls="nav-menu"
            aria-label={t(isMenuOpen ? 'nav.closemenu' : 'nav.openmenu')}
            className="xl:hidden grid place-items-center w-11 h-11 rounded-lg text-[#334155] dark:text-gray-200"
          >
            {isMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Every page, for screens without room for the links */}
      {isMenuOpen && (
        <div
          id="nav-menu"
          className="xl:hidden absolute top-full inset-x-0 max-h-[calc(100dvh-4.5rem)] overflow-y-auto bg-white dark:bg-background border-b border-[#E5E7EB] dark:border-purple-500/20 shadow-2xl"
        >
          <div className="container grid grid-cols-2 gap-2 py-4">
            {phoneLinks.map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => go(item.path)}
                className="min-h-12 px-4 rounded-xl text-start font-semibold text-[#334155] dark:text-gray-200 bg-[#F1F3FF] dark:bg-white/5"
              >
                {item.label}
              </button>
            ))}
            <GlowButton variant="indigo" size="md" className="col-span-2 sm:hidden" onClick={enter}>
              {isAuthenticated ? t('nav.dashboard') : t('nav.getstarted')}
            </GlowButton>
          </div>
        </div>
      )}
    </motion.nav>
  );
}
