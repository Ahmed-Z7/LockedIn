import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch, useLocation } from "wouter";
import Navbar from "./components/Navbar";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { LanguageProvider } from "./contexts/LanguageContext";
import { DMChatProvider } from "./components/DMChat";
import GuestGate from "./components/GuestGate";
import FirstVisit from "./onboarding/FirstVisit";
import { RunningLockNotice } from "./focus/RunningLockNotice";
import Tour from "./tour/Tour";
import Home from "./pages/Home";
import DashboardPage from "./pages/DashboardPage";
import AICoachPage from "./pages/AICoachPage";
import FlashCardsPage from "./pages/FlashCardsPage";
import SchedulePage from "./pages/SchedulePage";
import BlockedWebsitesPage from "./pages/BlockedWebsitesPage";
import CoreBenefitsPage from "./pages/CoreBenefitsPage";
import AIFeaturesPage from "./pages/AIFeaturesPage";
import CommunityPage from "./pages/CommunityPage";
import ChatPage from "./pages/ChatPage";
import ChallengesPage from "./pages/ChallengesPage";
import ProfilePage from "./pages/ProfilePage";
import AddPostPage from "./pages/AddPostPage";
import NotificationsPage from "./pages/NotificationsPage";
import StartLearningPage from "./pages/StartLearningPage";
import AnalyticsPage from "./pages/AnalyticsPage";
import StudySessionPage from "./pages/StudySessionPage";
import StudyToolsPage from "./pages/StudyToolsPage";
import LeaderboardPage from "./pages/LeaderboardPage";
import GamificationLevelsPage from "./pages/GamificationLevelsPage";
import AuthPage from "./pages/AuthPage";
import AdminPage from "./pages/AdminPage";

// Pages of the app itself. The landing page, sign in and study sessions have their own top bar.
const PAGES_WITH_NAVBAR =
  /^\/(dashboard|ai-coach|flash-cards|schedule|study-tools|focus-mode|community|chat|challenges|profile|messages|groups|add-post|notifications|start-learning|analytics|leaderboard|gamification-levels)(\/|$)/;

function AppNavbar() {
  const [location] = useLocation();
  return PAGES_WITH_NAVBAR.test(location) ? <Navbar /> : null;
}

function Router() {
  return (
    <Switch>
      <Route path="/">
        <FirstVisit>
          <Home />
        </FirstVisit>
      </Route>
      <Route path="/auth" component={AuthPage} />
      <Route path="/dashboard" component={DashboardPage} />
      <Route path="/ai-coach" component={AICoachPage} />
      <Route path="/flash-cards" component={FlashCardsPage} />
      <Route path="/schedule" component={SchedulePage} />
      <Route path="/focus-mode" component={BlockedWebsitesPage} />
      <Route path="/core-benefits" component={CoreBenefitsPage} />
      <Route path="/ai-features" component={AIFeaturesPage} />
      <Route path="/community" component={CommunityPage} />
      <Route path="/chat" component={ChatPage} />
      <Route path="/challenges" component={ChallengesPage} />
      <Route path="/profile" component={ProfilePage} />
      <Route path="/profile/:id" component={ProfilePage} />
      <Route path="/messages" component={CommunityPage} />
      <Route path="/groups" component={CommunityPage} />
      <Route path="/groups/:id" component={CommunityPage} />
      <Route path="/add-post" component={AddPostPage} />
      <Route path="/notifications" component={NotificationsPage} />
      <Route path="/start-learning" component={StartLearningPage} />
      <Route path="/analytics" component={AnalyticsPage} />
      <Route path="/leaderboard" component={LeaderboardPage} />
      <Route path="/gamification-levels" component={GamificationLevelsPage} />
      <Route path="/study-session/:id" component={StudySessionPage} />
      <Route path="/study-tools/:id/:tool" component={StudyToolsPage} />
      <Route path="/admin" component={AdminPage} />
      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <ThemeProvider defaultTheme="dark" switchable>
          <TooltipProvider>
            <DMChatProvider>
              <Toaster />
              <AppNavbar />
              <Router />
              <RunningLockNotice />
              <GuestGate />
              <Tour />
            </DMChatProvider>
          </TooltipProvider>
        </ThemeProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}

export default App;
