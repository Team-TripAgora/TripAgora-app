import React from 'react';
import { Text, View } from 'react-native';

interface TabHeaderProps {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}

/**
 * 탭 첫 화면 공통 제목. 배경을 따로 칠하지 않아 상태바·화면 배경과 이어진다.
 */
const TabHeader: React.FC<TabHeaderProps> = ({ title, subtitle, right }) => (
  <View className='flex-row items-center justify-between px-5 pt-4 pb-3'>
    <View className='flex-1'>
      <Text className='text-[22px] font-bold text-gray-900' numberOfLines={1}>
        {title}
      </Text>
      {subtitle ? (
        <Text className='text-[13px] text-gray-500 mt-1'>{subtitle}</Text>
      ) : null}
    </View>
    {right}
  </View>
);

export default TabHeader;
