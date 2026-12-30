import React from 'react';
import { AppShell } from './components/layout/AppShell';
import { ToastViewport } from './components/shared/BadgesAndDialogs';
import { AlertsPage } from './pages/AlertsPage';
import { ChatPage } from './pages/ChatPage';
import { DashboardPage } from './pages/DashboardPage';
import { ForecastPage } from './pages/ForecastPage';
import { InventoryPage } from './pages/InventoryPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { ReceiptScannerPage } from './pages/ReceiptScannerPage';
import { SalesPage } from './pages/SalesPage';
import { SettingsPage } from './pages/SettingsPage';
import { VoiceAccountantPage } from './pages/VoiceAccountantPage';
import { BusinessProvider, useBusiness } from './store/businessStore';

const AppRouter: React.FC = () => {
  const { user, route } = useBusiness();

  if (!user) {
    if (route === 'login') {
      return <LoginPage />;
    }
    return <LandingPage />;
  }

  if (route === 'landing') {
    return <LandingPage />;
  }

  const renderPage = () => {
    switch (route) {
      case 'overview':
        return <DashboardPage />;
      case 'sales':
        return <SalesPage />;
      case 'inventory':
        return <InventoryPage />;
      case 'forecast':
        return <ForecastPage />;
      case 'receipt':
        return <ReceiptScannerPage />;
      case 'voice':
        return <VoiceAccountantPage />;
      case 'chat':
        return <ChatPage />;
      case 'alerts':
        return <AlertsPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <DashboardPage />;
    }
  };

  return <AppShell>{renderPage()}</AppShell>;
};

export default function App() {
  return (
    <BusinessProvider>
      <AppRouter />
      <ToastViewport />
    </BusinessProvider>
  );
}
