import React, { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Calendar,
  Camera,
  FileBarChart2,
  HeartPulse,
  Home,
  LogOut,
  Menu,
  Moon,
  PhoneCall,
  Pill,
  Settings,
  ShieldAlert,
  Sun,
  UserPlus,
  Users,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { useApp } from "../contexts/AppContext";

const kolkataTimeFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: true,
});

export default function Layout({ children }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    user,
    isOnline,
    pbConnected,
    mode,
    pendingQueueCount,
    darkMode,
    setDarkMode,
    highContrast,
    setHighContrast,
    triggerEmergencySos,
    logout,
    loginDemo,
    toast,
    notifications,
  } = useApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const unreadCount = notifications.filter((n) => n.status !== "read").length;

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(intervalId);
  }, []);

  const navItems = [
    { to: "/", label: t("nav.home"), icon: Home },
    { to: "/patient", label: t("nav.patient"), icon: HeartPulse },
    { to: "/scan", label: t("nav.scan"), icon: Camera },
    { to: "/medicines", label: t("nav.medicines"), icon: Pill },
    { to: "/calendar", label: t("nav.calendar"), icon: Calendar },
    { to: "/interactions", label: t("nav.interactions"), icon: ShieldAlert },
    { to: "/caregiver", label: t("nav.caregiver"), icon: Users, badge: unreadCount },
    { to: "/reports", label: t("nav.reports"), icon: FileBarChart2 },
    { to: "/symptoms", label: t("nav.symptoms"), icon: Activity },
    { to: "/settings", label: t("nav.settings"), icon: Settings },
    { to: "/case-study", label: t("nav.caseStudy"), icon: BookOpen },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Persistent Safety Disclaimer Bar */}
      <div className="bg-amber-50 dark:bg-amber-950/60 border-b border-amber-200 dark:border-amber-800 px-4 py-2 text-xs sm:text-sm text-amber-900 dark:text-amber-200 flex items-center justify-center gap-2 text-center">
        <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
        <span>{t("disclaimerShort")}</span>
      </div>

      {/* Top App Bar */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate("/")}
              className="flex items-center gap-2.5 text-left focus:outline-none"
            >
              <div className="w-10 h-10 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-sm">
                <Pill className="w-5 h-5" />
              </div>
              <div>
                <div className="font-display font-extrabold text-lg leading-none tracking-tight">
                  {t("appName")}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                  {mode === "pocketbase" && pbConnected ? "PocketBase Live" : "Interactive Demo"}
                </div>
              </div>
            </button>
          </div>

          {/* Status pills & quick controls */}
          <div className="flex items-center gap-2">
            <time
              dateTime={now.toISOString()}
              aria-label={`Current time in Kolkata, India: ${kolkataTimeFormatter.format(now)}`}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-semibold tabular-nums whitespace-nowrap"
            >
              <span className="text-slate-500 dark:text-slate-400">Time</span>
              <span>{kolkataTimeFormatter.format(now)}</span>
              <span className="hidden xl:inline text-slate-500 dark:text-slate-400">Kolkata</span>
            </time>

            <span
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                isOnline
                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              {isOnline ? "Online" : `Offline (${pendingQueueCount} queued)`}
            </span>

            <button
              onClick={() => setHighContrast(!highContrast)}
              title="Toggle High Contrast"
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border ${
                highContrast
                  ? "bg-yellow-400 text-black border-yellow-500"
                  : "border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              HC
            </button>

            <button
              onClick={() => setDarkMode(!darkMode)}
              title="Toggle Dark / Light Theme"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>

            {user ? (
              <>
                <button
                  onClick={triggerEmergencySos}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm"
                >
                  <PhoneCall className="w-4 h-4" />
                  SOS
                </button>
                <div className="hidden md:flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-700">
                  <div className="text-right">
                    <div className="text-xs font-bold leading-tight">{user.name}</div>
                    <div className="text-[11px] uppercase tracking-wider text-teal-600 dark:text-teal-400 font-semibold">
                      {user.role}
                    </div>
                  </div>
                  <button
                    onClick={logout}
                    title={t("actions.signOut")}
                    className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              </>
            ) : (
              <>
                <button
                  onClick={() => {
                    loginDemo("patient");
                    navigate("/patient");
                  }}
                  className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-bold shadow-sm"
                >
                  {t("actions.tryDemo")}
                </button>
                <button
                  onClick={() => navigate("/auth", { state: { authTab: "signup" } })}
                  className="px-3.5 py-2 rounded-xl border border-teal-600 text-teal-700 dark:text-teal-300 text-xs sm:text-sm font-bold shadow-sm"
                >
                  <UserPlus className="inline w-4 h-4 mr-1" />
                  Create Account
                </button>
              </>
            )}

            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700"
              aria-label="Toggle Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Desktop Sub-Nav */}
        <nav className="hidden lg:block border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70">
          <div className="max-w-7xl mx-auto px-4 flex items-center gap-1 overflow-x-auto py-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold whitespace-nowrap transition ${
                      isActive
                        ? "bg-teal-600 text-white shadow-sm"
                        : "text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                    }`
                  }
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                  {item.badge > 0 && (
                    <span className="ml-1 px-1.5 py-0.5 text-[10px] rounded-full bg-rose-500 text-white font-bold">
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </div>
        </nav>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 grid grid-cols-2 gap-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2 px-3 py-3 rounded-xl text-sm font-bold ${
                      isActive
                        ? "bg-teal-600 text-white"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                    }`
                  }
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 pb-24 lg:pb-10">{children}</main>

      {/* Elderly Mobile Bottom Quick Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 py-1.5 px-1">
        {[
          { to: "/patient", label: "Today", icon: HeartPulse },
          { to: "/scan", label: "Scan Rx", icon: Camera },
          { to: "/medicines", label: "Meds", icon: Pill },
          { to: "/caregiver", label: "Alerts", icon: Users },
        ].map((b) => {
          const Icon = b.icon;
          return (
            <NavLink
              key={b.to}
              to={b.to}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center py-1 rounded-lg text-[11px] font-bold ${
                  isActive ? "text-teal-600" : "text-slate-500 dark:text-slate-400"
                }`
              }
            >
              <Icon className="w-5 h-5 mb-0.5" />
              {b.label}
            </NavLink>
          );
        })}
        <button
          onClick={triggerEmergencySos}
          className="flex flex-col items-center justify-center py-1 rounded-lg text-[11px] font-bold text-rose-600"
        >
          <PhoneCall className="w-5 h-5 mb-0.5" />
          SOS
        </button>
      </nav>

      {/* Live Toast */}
      {toast && (
        <div className="fixed bottom-20 lg:bottom-6 right-4 z-50 max-w-sm bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-xl border border-slate-700 flex items-center gap-3">
          <span
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
              toast.tone === "rose"
                ? "bg-rose-500"
                : toast.tone === "amber"
                ? "bg-amber-400"
                : "bg-teal-400"
            }`}
          />
          <p className="text-sm font-medium">{toast.message}</p>
        </div>
      )}
    </div>
  );
}
