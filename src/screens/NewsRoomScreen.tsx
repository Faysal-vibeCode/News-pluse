import React from 'react';
import { useNewsPulse } from '../context/NewsPulseContext';
import { AllPostView } from './AllPostView';
import { EditRoomView } from './EditRoomView';
import { ResearchRoomView } from './ResearchRoomView';
import { TradeNewsRoomView } from './TradeNewsRoomView';

export const NewsRoomScreen: React.FC = () => {
  const { activeNewsRoomTab } = useNewsPulse();

  if (activeNewsRoomTab === 'all-post') return <AllPostView />;
  if (activeNewsRoomTab === 'research-room') return <ResearchRoomView />;
  if (activeNewsRoomTab === 'trade-news') return <TradeNewsRoomView />;
  return <EditRoomView />;
};
