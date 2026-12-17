import React from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';

interface BottomCTAProps {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  /** 왼쪽에 함께 둘 보조 버튼 (예: 여행 룸, 삭제) */
  secondary?: { label: string; onPress: () => void; danger?: boolean };
}

/**
 * 화면 맨 아래 주요 버튼. 높이 52, 모서리 12, 좌우 20.
 * 스크롤 영역 다음 형제로 두면 아래에 고정된다 (안전 영역은 CustomSafeAreaView 가 처리).
 */
const BottomCTA: React.FC<BottomCTAProps> = ({
  label,
  onPress,
  loading,
  disabled,
  secondary,
}) => {
  const isDisabled = disabled || loading;
  return (
    <View className='flex-row px-5 py-3 bg-white border-t border-[#E5E7EB]'>
      {secondary && (
        <TouchableOpacity
          className={`flex-1 h-[52px] rounded-xl items-center justify-center mr-2 border ${
            secondary.danger ? 'border-red-200' : 'border-gray-200'
          }`}
          onPress={secondary.onPress}
          activeOpacity={0.8}
        >
          <Text
            className={`text-[16px] font-semibold ${
              secondary.danger ? 'text-red-500' : 'text-gray-700'
            }`}
          >
            {secondary.label}
          </Text>
        </TouchableOpacity>
      )}
      <TouchableOpacity
        className={`flex-1 h-[52px] rounded-xl items-center justify-center ${
          isDisabled ? 'bg-gray-200' : 'bg-primary'
        }`}
        onPress={onPress}
        disabled={isDisabled}
        activeOpacity={0.8}
      >
        {loading ? (
          <ActivityIndicator color='#fff' />
        ) : (
          <Text
            className={`text-[16px] font-semibold ${
              isDisabled ? 'text-gray-400' : 'text-white'
            }`}
          >
            {label}
          </Text>
        )}
      </TouchableOpacity>
    </View>
  );
};

export default BottomCTA;
