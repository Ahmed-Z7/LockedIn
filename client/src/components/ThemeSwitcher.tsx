import { motion } from 'framer-motion';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '@/contexts/ThemeContext';
import { useLanguage } from "@/contexts/LanguageContext";

export default function ThemeSwitcher({ className = '' }: { className?: string }) {
  const { say } = useLanguage();
  const { theme, toggleTheme, switchable } = useTheme();

  if (!switchable || !toggleTheme) return null;

  return (
    <motion.button
      whileHover={{ scale: 1.1 }}
      whileTap={{ scale: 0.95 }}
      onClick={toggleTheme}
      className={className}
      title={say(`Change to ${theme === 'dark' ? 'light' : 'dark'} colors`, `غيّر للوضع ${theme === 'dark' ? 'الفاتح' : 'الغامق'}`)}
    >
      {theme === 'dark' ? (
        <Sun className="w-5 h-5 text-yellow-400" />
      ) : (
        <Moon className="w-5 h-5 text-purple-600" />
      )}
    </motion.button>
  );
}
