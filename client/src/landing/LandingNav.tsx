import { useState } from 'react';
import { Bell, Menu, Moon, Plus, Sun, User, X } from 'lucide-react';
import { Link } from 'wouter';
import { useLanguage } from '@/contexts/LanguageContext';
import { useTheme } from '@/contexts/ThemeContext';
import { trpc } from '@/lib/trpc';
import logoLight from '../onboarding/logo-light.png';
import logoDark from './logo-dark.png';
import { TEXT } from './text';

export default function LandingNav({ isSignedIn }: { isSignedIn: boolean }) {
  const { isAr, setLanguage } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const { data: unread } = trpc.notifications.unreadCount.useQuery(undefined, { enabled: isSignedIn, refetchInterval: 30000 });
  const text = TEXT[isAr ? 'ar' : 'en'];

  return (
    <header className={`lp-nav ${isOpen ? 'is-open' : ''}`}>
      <Link href="/" className="lp-logo" aria-label="LockedIn">
        <img src={theme === 'dark' ? logoLight : logoDark} alt="" />
      </Link>
      <nav id="lp-menu">
        {text.menu.map(({ label, path }) => (
          <Link key={path} href={path}>
            {label}
          </Link>
        ))}
      </nav>
      <div className="lp-tools">
        {isSignedIn && (
          <>
            <Link href="/add-post" className="lp-tool is-wide" aria-label={text.addPost}>
              <Plus size={20} />
            </Link>
            <Link href="/notifications" className={`lp-tool ${unread ? 'has-news' : ''}`} aria-label={text.notifications}>
              <Bell size={20} />
            </Link>
            <Link href="/profile" className="lp-tool is-wide" aria-label={text.profile}>
              <User size={20} />
            </Link>
          </>
        )}
        <button type="button" className="lp-tool" onClick={() => setLanguage(isAr ? 'en' : 'ar-eg')} aria-label={text.language}>
          {text.otherLanguage}
        </button>
        <button type="button" className="lp-tool" onClick={toggleTheme} aria-label={text.theme}>
          {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
        </button>
        <Link href={isSignedIn ? '/dashboard' : '/auth'} className="lp-enter">
          {isSignedIn ? text.dashboard : text.signIn}
        </Link>
        <button
          type="button"
          className="lp-tool lp-burger"
          onClick={() => setIsOpen(!isOpen)}
          aria-expanded={isOpen}
          aria-controls="lp-menu"
          aria-label={isOpen ? text.closeMenu : text.openMenu}
        >
          {isOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>
    </header>
  );
}
