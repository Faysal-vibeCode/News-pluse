/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AuthProvider } from './context/AuthContext';
import { NewsPulseProvider, useNewsPulse } from './context/NewsPulseContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { DashboardScreen } from './screens/DashboardScreen';
import { ReportsScreen } from './screens/ReportsScreen';
import { AnalyzeReportScreen } from './screens/AnalyzeReportScreen';
import { NewsRoomScreen } from './screens/NewsRoomScreen';
import { AIConfigScreen } from './screens/AIConfigScreen';
import { SocialShareScreen } from './screens/SocialShareScreen';
import { SeoAiScreen } from './screens/SeoAiScreen';
import { AdsScreen } from './screens/AdsScreen';
import { WebsiteCmsScreen } from './screens/WebsiteCmsScreen';
import { SliderScreen } from './screens/SliderScreen';
import { UserAccessScreen } from './screens/UserAccessScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { HelpScreen } from './screens/HelpScreen';

const ActiveWorkspace: React.FC = () => {
  const { activeSection } = useNewsPulse();

  const renderScreen = () => {
    switch (activeSection) {
      case 'statistics':
        return <DashboardScreen />;
      case 'reports':
        return <ReportsScreen />;
      case 'analyze-report':
        return <AnalyzeReportScreen />;
      case 'ai-news-room':
        return <NewsRoomScreen />;
      case 'ai-config':
        return <AIConfigScreen />;
      case 'social-share':
        return <SocialShareScreen />;
      case 'seo-ai':
        return <SeoAiScreen />;
      case 'ads':
        return <AdsScreen />;
      case 'website-cms':
        return <WebsiteCmsScreen />;
      case 'slider':
        return <SliderScreen />;
      case 'user-access':
        return <UserAccessScreen />;
      case 'settings':
        return <SettingsScreen />;
      case 'help':
        return <HelpScreen />;
      default:
        return <DashboardScreen />;
    }
  };

  return <Layout>{renderScreen()}</Layout>;
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <NewsPulseProvider>
          <ActiveWorkspace />
        </NewsPulseProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
