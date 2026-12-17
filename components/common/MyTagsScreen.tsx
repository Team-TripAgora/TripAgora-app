import { useAuth } from '@/hooks/useAuth';
import React from 'react';
import { Text, View } from 'react-native';

import { usersApi } from '@/api/users';
import InterestSelector from '@/components/common/InterestSelector';
import { INTEREST_TAGS } from '@/constants/Tags';
import { RelativePathString, router } from 'expo-router';
import ScreenHeader from '@/components/common/ScreenHeader';
import { errorReason } from '@/lib/errorMessage';
import Toast from 'react-native-toast-message';

const MyTagsScreen: React.FC = () => {
  const { user, refreshUser } = useAuth();

  const handleStart = async (selectedTags: number[]) => {
    try {
      await usersApi.setTags(selectedTags);
      await refreshUser();
      Toast.show({ type: 'success', text1: '관심사를 저장했어요' });
      router.replace(
        `/(app)/${user?.role.toLowerCase()}/my-page` as RelativePathString
      );
    } catch (error) {
      console.error('태그 업데이트 실패:', error);
      Toast.show({ type: 'error', text1: '관심사를 저장하지 못했어요', text2: errorReason(error) });
    }
  };

  return (
    <View className='flex-1 bg-white'>
      {/* 상단 네비게이션 */}
      <ScreenHeader title='관심사 설정' />

      <View className='flex-1'>
        <InterestSelector
          header={
            <>
              <Text className='text-[22px] font-bold text-gray-900 leading-[30px]'>
                좋아하는 컨텐츠나{'\n'}분위기를 골라 주세요
              </Text>
              <Text className='text-[14px] text-gray-500 mt-2 mb-6'>
                3개 이상 선택해 주세요
              </Text>
            </>
          }
          buttonText='저장'
          availableTags={INTEREST_TAGS}
          minSelection={3}
          onSubmit={handleStart}
          initialSelectedTags={user?.tagIds}
          noTopPadding={true}
        />
      </View>
    </View>
  );
};

export default MyTagsScreen;
