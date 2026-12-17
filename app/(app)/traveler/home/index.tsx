import CustomSafeAreaView from '@/components/CustomSafeAreaView';
import TabHeader from '@/components/common/TabHeader';
import { useAuth } from '@/hooks/useAuth';
import { searchSessions } from '@/services/sessions';
import { SessionInfo } from '@/types/sessions';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Image as RNImage,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

const TravelerHomeScreen: React.FC = () => {
  const { user } = useAuth();
  const [recommendedSessions, setRecommendedSessions] = useState<SessionInfo[]>(
    []
  );
  const [isLoadingRecommended, setIsLoadingRecommended] = useState(false);
  const [hasError, setHasError] = useState(false);

  // 날짜를 표시용 형식으로 변환 (예: 2024.01.15)
  const formatDateForDisplay = (dateString: string): string => {
    const date = new Date(dateString);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}.${month}.${day}`;
  };

  // 사용자의 관심사 기반으로 맞춤 여행 조회
  const tagIds = user?.tagIds;
  const fetchRecommendedSessions = useCallback(async () => {
    if (!tagIds || tagIds.length === 0) {
      return;
    }

    setIsLoadingRecommended(true);
    try {
      const response = await searchSessions(
        undefined, // keyword
        undefined, // searchStartDate
        undefined, // searchEndDate
        undefined, // regionIds
        tagIds, // tagIds - 사용자의 관심사 태그
        0, // page
        4 // size - 최대 4개까지
      );

      if (response && response.trips) {
        // 최대 4개까지만 표시
        setRecommendedSessions(response.trips.slice(0, 4));
      }
      setHasError(false);
    } catch (error) {
      console.error('맞춤 여행 조회 에러:', error);
      setHasError(true);
    } finally {
      setIsLoadingRecommended(false);
    }
  }, [tagIds]);

  // 탭 화면은 계속 살아 있으므로, 들어올 때마다 새로 불러온다 (새 모집·참여 인원 반영)
  useFocusEffect(
    useCallback(() => {
      fetchRecommendedSessions();
    }, [fetchRecommendedSessions])
  );

  return (
    <CustomSafeAreaView style={{ backgroundColor: '#F9FAFB' }}>
      <View className='flex-1'>
        <TabHeader
          title={user?.nickname ? `${user.nickname}님, 반가워요` : '반가워요'}
          subtitle='태그와 일정으로 나에게 맞는 여행을 찾아보세요'
          right={
            <TouchableOpacity
              className='flex-row items-center'
              onPress={() => router.push('/traveler/my-page')}
              activeOpacity={0.7}
            >
              <View className='w-10 h-10 rounded-full bg-gray-200 justify-center items-center'>
                {user?.profileImageUrl ? (
                  <RNImage
                    source={{ uri: user.profileImageUrl }}
                    className='w-[40px] h-[40px] rounded-[20px]'
                  />
                ) : (
                  <Ionicons
                    name='person-circle-outline'
                    size={36}
                    color='#6B7280'
                  />
                )}
              </View>
            </TouchableOpacity>
          }
        />

        <ScrollView
          contentContainerClassName='pb-24'
          refreshControl={
            <RefreshControl
              refreshing={isLoadingRecommended && recommendedSessions.length > 0}
              onRefresh={fetchRecommendedSessions}
            />
          }
        >
          {/* 추천 여행 상품 섹션 */}
          <View className='mt-3'>
            <View className='flex-row items-center justify-between px-5 mb-3'>
              <Text className='text-[17px] font-bold text-gray-900'>
                맞춤 여행 추천
              </Text>
              <TouchableOpacity
                onPress={() => router.push('/traveler/explore')}
              >
                <Text className='text-[13px] font-medium text-gray-500'>더보기</Text>
              </TouchableOpacity>
            </View>

            {/* 처음 불러올 때만 로딩 표시: 다시 불러오는 동안은 기존 목록을 그대로 보여 준다 */}
            {isLoadingRecommended && recommendedSessions.length === 0 ? (
              <View className='py-8 items-center'>
                <ActivityIndicator size='large' color='#5B67F5' />
              </View>
            ) : recommendedSessions.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerClassName='px-5'
              >
                {/* 추천 상품 리스트 */}
                {recommendedSessions.map((session) => (
                  <TouchableOpacity
                    key={session.tripId}
                    className='bg-white rounded-2xl mr-3 overflow-hidden shadow-sm border border-gray-100 w-[160px]'
                    onPress={() =>
                      router.push(
                        `/traveler/explore/${session.tripId}` as any
                      )
                    }
                  >
                    <View
                      className='bg-gray-200 w-[100%] h-[108px]'
                    >
                      {session.firstImageUrl ? (
                        <Image
                          source={{ uri: session.firstImageUrl }}
                          style={{ width: '100%', height: 108 }}
                          contentFit='cover'
                        />
                      ) : (
                        <View className='w-full h-full items-center justify-center'>
                          <Ionicons
                            name='image-outline'
                            size={40}
                            color='#9CA3AF'
                          />
                        </View>
                      )}
                    </View>
                    <View className='p-3'>
                      <Text
                        className='text-[15px] font-semibold text-gray-900 mb-1.5'
                        numberOfLines={2}
                      >
                        {session.title}
                      </Text>
                      <View className='flex-row items-center'>
                        <Ionicons
                          name='calendar-outline'
                          size={13}
                          color='#6B7280'
                        />
                        <Text className='text-[12px] text-gray-500 ml-1'>
                          {formatDateForDisplay(session.startDate)}
                        </Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            ) : hasError ? (
              <View className='py-8 items-center'>
                <Text className='text-gray-500 text-[14px]'>
                  추천 여행을 불러오지 못했어요
                </Text>
                <TouchableOpacity
                  className='mt-3 px-4 py-2 rounded-full border border-gray-200'
                  onPress={fetchRecommendedSessions}
                >
                  <Text className='text-[13px] text-gray-700'>다시 시도</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View className='py-8 items-center'>
                <Text className='text-gray-500 text-base'>
                  관심사에 맞는 여행을 찾을 수 없습니다
                </Text>
              </View>
            )}
          </View>

        </ScrollView>
      </View>
    </CustomSafeAreaView>
  );
};

export default TravelerHomeScreen;
