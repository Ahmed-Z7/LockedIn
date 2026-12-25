export type Step = {
  /** Names the words of the step: `tour.<id>.title` and `tour.<id>.text` in LanguageContext. */
  id: string;
  path: string;
  /** The `data-tour` value of the element to point at. Without one, the step stands in the middle of the screen. */
  target?: string;
};

export const STEPS: Step[] = [
  { id: 'welcome', path: '/dashboard' },
  { id: 'start', path: '/dashboard', target: 'start' },
  { id: 'upload', path: '/start-learning', target: 'upload' },
  { id: 'schedule', path: '/schedule', target: 'schedule' },
  { id: 'coach', path: '/ai-coach', target: 'coach' },
  { id: 'challenges', path: '/challenges', target: 'challenges' },
  { id: 'community', path: '/community', target: 'community' },
  { id: 'progress', path: '/dashboard', target: 'progress' },
];
