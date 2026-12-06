import React from 'react';
import { useNewsPulse } from '../context/NewsPulseContext';
import { AllPostView } from './AllPostView';
import { EditRoomView } from './EditRoomView';
import { ResearchRoomView } from './ResearchRoomView';

export const NewsRoomScreen: React.FC = () => {
  const { activeNewsRoomTab } = useNewsPulse();

  if (activeNewsRoomTab === 'all-post') return <AllPostView />;
  if (activeNewsRoomTab === 'research-room') return <ResearchRoomView />;
  return <EditRoomView />;
};
