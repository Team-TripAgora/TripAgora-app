import SignupStep from '@/components/common/SignupStep';
import CustomSafeAreaView from '@/components/CustomSafeAreaView';
import { useAuth } from '@/hooks/useAuth';
import React from 'react';
import { Text } from 'react-native';

import { usersApi } from '@/api/users';
import InterestSelector from '@/components/common/InterestSelector';
import { INTEREST_TAGS } from '@/constants/Tags';
import { getPendingLink } from '@/lib/pendingLink';
import { Href, router } from 'expo-router';
import { errorReason } from '@/lib/errorMessage';
import Toast from 'react-native-toast-message';

const SetInterestsScreen: React.FC = () => {
  const { refreshUser } = useAuth();

  const handleStart = async (selectedTags: number[]) => {
    try {
      await usersApi.setTags(selectedTags);
      await refreshUser();
      // 공유 링크로 들어와 가입한 경우 그 여행 화면으로 보낸다
      router.replace((getPendingLink() ?? '/(app)/traveler/home') as Href);
    } catch (error) {
      console.error('태그 업데이트 실패:', error);
      Toast.show({ type: 'error', text1: '관심사를 저장하지 못했어요', text2: errorReason(error) });
    }
  };

  return (
    <CustomSafeAreaView edges={['top', 'left', 'right', 'bottom']}>
      <InterestSelector
        header={
          <>
            <SignupStep step={2} />
            <Text className='text-[22px] font-bold text-gray-900 leading-[30px]'>
              좋아하는 컨텐츠나{'\n'}분위기를 골라 주세요
            </Text>
            <Text className='text-[14px] text-gray-500 mt-2 mb-6'>
              3개 이상 선택해 주세요
            </Text>
          </>
        }
        buttonText='시작하기'
        availableTags={INTEREST_TAGS}
        minSelection={3}
        onSubmit={handleStart}
      />
    </CustomSafeAreaView>
  );
};

export default SetInterestsScreen;
