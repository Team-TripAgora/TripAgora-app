import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface ChatHeaderProps {
  title: string;
}

const ChatHeader: React.FC<ChatHeaderProps> = ({ title }) => {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View className='flex-row items-center justify-between px-[20px] pb-[12px] border-b-[1px] border-b-[#E5E7EB] bg-white' style={{ paddingTop: insets.top - 8 }}>
      <TouchableOpacity className='w-[40px] h-[40px] rounded-[20px] items-center justify-center' onPress={() => router.back()}>
        <Ionicons name='arrow-back' size={24} color='#000' />
      </TouchableOpacity>
      <Text className='flex-1 text-[18px] font-bold text-[#111827] text-center mx-[12px]' numberOfLines={1}>
        {title || '채팅방'}
      </Text>
      <View className='w-[40px] h-[40px] rounded-[20px] items-center justify-center' />
    </View>
  );
};


export default ChatHeader;
