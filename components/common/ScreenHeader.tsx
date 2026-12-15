import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';

interface ScreenHeaderProps {
  title?: string;
  /** 뒤로 가기 동작. 기본은 router.back() */
  onBack?: () => void;
  /** 오른쪽 글자 버튼 (예: '저장') */
  actionText?: string;
  onAction?: () => void;
  actionLoading?: boolean;
  actionDisabled?: boolean;
  /** 글자 버튼 대신 넣을 오른쪽 요소 (아이콘 버튼 등) */
  right?: React.ReactNode;
  /** 뒤로 가기 버튼까지 막기 (저장 중 등) */
  disabled?: boolean;
}

/**
 * 하위 화면 공통 상단바. 높이 56, 가운데 제목, 왼쪽 뒤로 가기, 오른쪽 선택 버튼.
 * 안전 영역(상태바) 여백은 넣지 않으므로 CustomSafeAreaView 안에서 쓴다.
 */
const ScreenHeader: React.FC<ScreenHeaderProps> = ({
  title,
  onBack,
  actionText,
  onAction,
  actionLoading,
  actionDisabled,
  right,
  disabled,
}) => {
  const router = useRouter();

  return (
    <View className='h-[56px] flex-row items-center justify-between px-[8px] bg-white border-b-[1px] border-b-[#F0F0F0]'>
      <TouchableOpacity
        className='w-[44px] h-[44px] items-center justify-center'
        onPress={onBack ?? (() => router.back())}
        disabled={disabled}
        accessibilityRole='button'
        accessibilityLabel='뒤로가기'
      >
        <Ionicons name='arrow-back' size={24} color='#111827' />
      </TouchableOpacity>

      {/* 제목은 양옆 버튼 폭과 상관없이 가운데에 둔다 */}
      <Text
        className='absolute left-[64px] right-[64px] text-center text-[17px] font-semibold text-[#111827]'
        numberOfLines={1}
        pointerEvents='none'
      >
        {title}
      </Text>

      {right ??
        (actionText ? (
          <TouchableOpacity
            className='min-w-[44px] h-[44px] px-[8px] items-center justify-center'
            onPress={onAction}
            disabled={actionDisabled || actionLoading || disabled}
          >
            {actionLoading ? (
              <ActivityIndicator color='#5B67F5' />
            ) : (
              <Text
                className={`text-[16px] font-semibold ${actionDisabled ? 'text-[#9CA3AF]' : 'text-primary'}`}
              >
                {actionText}
              </Text>
            )}
          </TouchableOpacity>
        ) : (
          <View className='w-[44px]' />
        ))}
    </View>
  );
};

export default ScreenHeader;
