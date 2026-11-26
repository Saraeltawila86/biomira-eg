// Client-side app frame: the providers and gates every Biomira screen ran
// inside on Base44 (auth, language, published config, subscription, terms and
// profile gates, splash screen and toasts). Routes render in <Outlet />.
import { useState } from "react";
import { Outlet } from "@tanstack/react-router";
import { Toaster } from "@/components/ui/toaster";
import { AuthProvider } from "@/lib/AuthContext";
import { LanguageProvider } from "@/lib/i18n";
import { AppConfigProvider } from "@/lib/AppConfigContext";
import { SubscriptionProvider } from "@/lib/SubscriptionContext";
import AppBootstrap from "@/components/AppBootstrap";
import TermsGate from "@/components/TermsGate";
import SubscriptionGate from "@/components/SubscriptionGate";
import ProfileGate from "@/components/ProfileGate";
import SplashScreen from "@/components/instahealth/SplashScreen";
import InsightStatusToast from "@/components/instahealth/InsightStatusToast";
import { useAuth } from "@/lib/AuthContext";

function AuthenticatedApp() {
  const { isLoadingAuth } = useAuth();
  if (isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }
  return (
    <AppBootstrap>
      <SubscriptionProvider>
        <TermsGate>
          <ProfileGate>
            <SubscriptionGate>
              <Outlet />
            </SubscriptionGate>
          </ProfileGate>
        </TermsGate>
      </SubscriptionProvider>
    </AppBootstrap>
  );
}

export default function AppShell() {
  // The welcome screen has its own animated logo, so skip the startup splash there.
  const [showSplash, setShowSplash] = useState(() => window.location.pathname !== "/welcome");
  return (
    <AuthProvider>
      <LanguageProvider>
        <AppConfigProvider>
          {showSplash && <SplashScreen onComplete={() => setShowSplash(false)} />}
          <AuthenticatedApp />
          <Toaster />
          <InsightStatusToast />
        </AppConfigProvider>
      </LanguageProvider>
    </AuthProvider>
  );
}
