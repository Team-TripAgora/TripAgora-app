import React from 'react';
import ScreenHeader from './ScreenHeader';

interface ChatHeaderProps {
  title: string;
}

const ChatHeader: React.FC<ChatHeaderProps> = ({ title }) => (
  <ScreenHeader title={title || '채팅방'} />
);

export default ChatHeader;
