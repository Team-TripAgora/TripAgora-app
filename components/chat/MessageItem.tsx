import { format } from 'date-fns';
import { ko } from 'date-fns/locale';
import { toZonedTime } from 'date-fns-tz';
import { Image } from 'expo-image';
import * as Localization from 'expo-localization';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { ChatMessage } from '../../types/chat';

interface MessageItemProps {
  item: ChatMessage;
  isMyMessage: boolean;
  onLongPress?: (item: ChatMessage) => void;
}

const deviceTimeZone = Localization.getCalendars()[0].timeZone || 'UTC';

const MessageItem: React.FC<MessageItemProps> = ({ item, isMyMessage, onLongPress }) => {
  const zonedDate = toZonedTime(item.sentAt, deviceTimeZone);
  const formattedTime = format(
    toZonedTime(zonedDate, deviceTimeZone),
    'a h:mm',
    { locale: ko }
  );

  if (isMyMessage) {
    return (
      <View className='flex-row items-end my-2 justify-end'>
        <Text className='text-xs text-gray-400 mr-2 mb-1'>{formattedTime}</Text>
        <View
          className='max-w-[70%] rounded-2xl px-4 py-3 rounded-br-none bg-primary'
        >
          <Text className='text-white'>{item.content}</Text>
        </View>
      </View>
    );
  }

  return (
    <Pressable
      className='flex-row items-start my-2'
      onLongPress={() => onLongPress?.(item)}
    >
      <Image
        source={{ uri: item.senderImageUrl }}
        style={{ width: 32, height: 32, borderRadius: 16, marginRight: 8 }}
      />
      <View className='flex-1'>
        <View className='flex-row items-center mb-1'>
          <Text className='text-s text-gray-500'>
            {item.senderNickname}
          </Text>
          {item.senderRole === 'GUIDE' && (
            <View className='ml-2 px-2 py-1 bg-primary rounded-full'>
              <Text className='text-white text-xs font-bold'>가이드</Text>
            </View>
          )}
        </View>
        <View className='flex-row items-end'>
          <View className='max-w-[80%] rounded-2xl px-4 py-3 bg-white rounded-bl-none shadow-sm'>
            <Text className='text-gray-900'>{item.content}</Text>
          </View>
          <Text className='text-xs text-gray-400 ml-2 mb-1'>
            {formattedTime}
          </Text>
        </View>
      </View>
    </Pressable>
  );
};

export default MessageItem;
