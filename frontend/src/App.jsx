import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppProvider } from "./contexts/AppContext";
import Layout from "./components/Layout";
import ConsentModal from "./components/ConsentModal";
import LandingPage from "./pages/LandingPage";
import AuthPage from "./pages/AuthPage";
import PatientDashboard from "./pages/PatientDashboard";
import ScanRxPage from "./pages/ScanRxPage";
import MedicinesPage from "./pages/MedicinesPage";
import CalendarPage from "./pages/CalendarPage";
import InteractionsPage from "./pages/InteractionsPage";
import CaregiverDashboard from "./pages/CaregiverDashboard";
import ReportsPage from "./pages/ReportsPage";
import SymptomsPage from "./pages/SymptomsPage";
import SettingsPage from "./pages/SettingsPage";
import CaseStudyPage from "./pages/CaseStudyPage";

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <ConsentModal />
        <Layout>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/patient" element={<PatientDashboard />} />
            <Route path="/scan" element={<ScanRxPage />} />
            <Route path="/medicines" element={<MedicinesPage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/interactions" element={<InteractionsPage />} />
            <Route path="/caregiver" element={<CaregiverDashboard />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/symptoms" element={<SymptomsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/case-study" element={<CaseStudyPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </AppProvider>
  );
}
