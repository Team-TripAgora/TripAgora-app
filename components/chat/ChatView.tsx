import { isSameDay, parseISO } from 'date-fns';
import React from 'react';
import { Alert, FlatList, Text, View } from 'react-native';
import { openReportMail } from '@/utils/report';
import * as SecureStore from 'expo-secure-store';
import { ChatMessage } from '../../types/chat';
import MessageInputBar from './MessageInputBar';
import MessageItem from './MessageItem';

// Define the types for the list items
type ListItem = ChatMessage | { type: 'date'; date: string };

interface ChatViewProps {
  messages?: ChatMessage[];
  onSend: (text: string) => void;
  user?: {
    _id: string | number;
  };
  onLoadEarlier?: () => void;
}

const DateSeparator: React.FC<{ date: string }> = ({ date }) => (
  <View className='items-center my-4'>
    <View className='px-4 py-2 bg-gray-200 rounded-full'>
      <Text className='text-xs text-gray-600'>{date}</Text>
    </View>
  </View>
);

// 차단한 사용자 id 목록 (기기에만 저장)
const BLOCKED_USERS_KEY = 'blockedUserIds';

const ChatView: React.FC<ChatViewProps> = ({
  messages: propMessages,
  onSend,
  user: propUser,
  onLoadEarlier,
}) => {
  const [inputText, setInputText] = React.useState('');
  const [blockedUserIds, setBlockedUserIds] = React.useState<number[]>([]);

  React.useEffect(() => {
    SecureStore.getItemAsync(BLOCKED_USERS_KEY).then((saved) => {
      if (saved) setBlockedUserIds(JSON.parse(saved));
    });
  }, []);

  const currentUser = propUser || { _id: 'my_user_id' };
  const displayMessages = (propMessages ?? []).filter(
    (message) => !blockedUserIds.includes(message.senderId)
  );

  const blockUser = async (senderId: number) => {
    const next = [...blockedUserIds, senderId];
    await SecureStore.setItemAsync(BLOCKED_USERS_KEY, JSON.stringify(next));
    setBlockedUserIds(next);
  };

  const handleMessageLongPress = (message: ChatMessage) => {
    Alert.alert(message.senderNickname, undefined, [
      {
        text: '신고',
        onPress: () => openReportMail(`[신고] 채팅 #${message.chatMessageId}`),
      },
      {
        text: '차단',
        style: 'destructive',
        onPress: () =>
          Alert.alert(
            `${message.senderNickname}님을 차단할까요?`,
            '이 사람의 메시지가 더 이상 보이지 않습니다.',
            [
              { text: '취소', style: 'cancel' },
              {
                text: '차단',
                style: 'destructive',
                onPress: () => blockUser(message.senderId),
              },
            ]
          ),
      },
      { text: '취소', style: 'cancel' },
    ]);
  };

  const handleSend = () => {
    if (inputText.trim().length > 0) {
      onSend(inputText.trim());
      setInputText('');
    }
  };

  const processedMessages: ListItem[] = [];
  if (displayMessages.length > 0) {
    displayMessages.forEach((message, index) => {
      const nextMessage = displayMessages[index + 1];
      processedMessages.push(message);

      if (
        !nextMessage ||
        !isSameDay(parseISO(message.sentAt), parseISO(nextMessage.sentAt))
      ) {
        processedMessages.push({
          type: 'date',
          date: new Date(message.sentAt).toLocaleDateString('ko-KR', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          }),
        });
      }
    });
  }

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={processedMessages}
        renderItem={({ item }) => {
          if ('type' in item && item.type === 'date') {
            return <DateSeparator date={item.date} />;
          } else {
            const messageItem = item as ChatMessage;
            return (
              <MessageItem
                item={messageItem}
                isMyMessage={messageItem.senderId === currentUser._id}
                onLongPress={handleMessageLongPress}
              />
            );
          }
        }}
        keyExtractor={(item) => ('type' in item ? item.date : item.chatMessageId.toString())}
        className='flex-1 px-4 pt-4'
        inverted
        contentContainerStyle={{ paddingBottom: 10 }}
        onEndReached={onLoadEarlier}
        onEndReachedThreshold={0.5}
      />
      <MessageInputBar
        value={inputText}
        onChangeText={setInputText}
        onSend={handleSend}
      />
    </View>
  );
};

export default ChatView;
