import React from 'react';
import { ActivityIndicator, View } from 'react-native';

interface FullScreenLoaderProps {
  size?: 'large' | 'small';
  color?: string;
}

/**
 * 화면 전체를 덮는 로딩 인디케이터를 표시하는 재사용 가능한 컴포넌트입니다.
 */
const FullScreenLoader: React.FC<FullScreenLoaderProps> = ({
  size = 'large',
  color = '#5B67F5',
}) => {
  return (
    <View className='flex-1 justify-center items-center bg-white'>
      <ActivityIndicator size={size} color={color} />
    </View>
  );
};


export default FullScreenLoader;
