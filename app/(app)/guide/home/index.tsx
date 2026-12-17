import CustomSafeAreaView from '@/components/CustomSafeAreaView';
import TabHeader from '@/components/common/TabHeader';
import { useAuth } from '@/hooks/useAuth';
import { useSessionList } from '@/hooks/sessions/useSessionList';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const GuideHomeScreen: React.FC = () => {
  const { user } = useAuth();
  const { bottom } = useSafeAreaInsets();
  const { sessions, isLoading, refetch } = useSessionList();

  // 탭 화면은 계속 살아 있으므로, 들어올 때마다 새로 불러온다 (다른 탭에서 모집을 만들거나 지운 뒤)
  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch])
  );

  // 날짜를 표시용 형식으로 변환 (예: 2024.01.15)
  const formatDateForDisplay = (dateString: string): string => {
    const date = new Date(dateString);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}.${month}.${day}`;
  };

  // 모집 중인 세션만 필터링하고, 모집 인원이 가득 찬 순서대로 정렬한 후 최대 4개만 선택
  const displayedSessions = useMemo(() => {
    // 모집 중인 세션만 필터링 (RECRUITING, RECRUITMENT_CLOSED 상태)
    const recruitingSessions = sessions.filter((session) =>
      ['RECRUITING', 'RECRUITMENT_CLOSED'].includes(session.status)
    );

    // 모집 인원이 가득 찬 순서대로 정렬
    const sortedSessions = [...recruitingSessions].sort((a, b) => {
      const aIsFull = a.currentParticipants === a.maxParticipants;
      const bIsFull = b.currentParticipants === b.maxParticipants;

      // 가득 찬 세션이 먼저 오도록
      if (aIsFull && !bIsFull) return -1;
      if (!aIsFull && bIsFull) return 1;

      // 둘 다 가득 찬 경우 또는 둘 다 가득 차지 않은 경우, 참여율이 높은 순서대로
      const aRatio = a.currentParticipants / a.maxParticipants;
      const bRatio = b.currentParticipants / b.maxParticipants;
      return bRatio - aRatio;
    });

    // 최대 4개만 반환
    return sortedSessions.slice(0, 4);
  }, [sessions]);
  return (
    <CustomSafeAreaView style={{ backgroundColor: '#F9FAFB' }}>
      <View className='flex-1'>
        <TabHeader
          title={user?.nickname ? `${user.nickname}님, 반가워요` : '반가워요'}
          subtitle='일정과 모집글을 작성해 여행객을 모집해 보세요'
          right={
            <TouchableOpacity
              className='flex-row items-center'
              onPress={() => router.push('/guide/my-page')}
              activeOpacity={0.7}
            >
              <View className='w-10 h-10 rounded-full bg-gray-200 justify-center items-center'>
                {user?.profileImageUrl ? (
                  <Image
                    source={{ uri: user.profileImageUrl }}
                    style={{ width: 40, height: 40, borderRadius: 20 }}
                    contentFit='cover'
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
          contentContainerStyle={{ paddingBottom: 70 + bottom + 24 }}
          refreshControl={
            <RefreshControl
              refreshing={isLoading && sessions.length > 0}
              onRefresh={() => refetch()}
            />
          }
        >
          {/* 내 여행 상품 섹션 */}
          <View className='mt-3'>
            <View className='flex-row items-center justify-between px-5 mb-3'>
              <Text className='text-[17px] font-bold text-gray-900'>
                내 여행 모집
              </Text>
              <TouchableOpacity
                onPress={() => router.push('/guide/session')}
              >
                <Text className='text-[13px] font-medium text-gray-500'>더보기</Text>
              </TouchableOpacity>
            </View>

            {/* 처음 불러올 때만 로딩 표시: 다시 불러오는 동안은 기존 목록을 그대로 보여 준다 */}
            {isLoading && sessions.length === 0 ? (
              <View className='py-8 items-center'>
                <ActivityIndicator size='large' color='#5B67F5' />
              </View>
            ) : displayedSessions.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerClassName='px-5'
              >
                {/* 가이드 상품 리스트 */}
                {displayedSessions.map((session) => (
                  <TouchableOpacity
                    key={session.tripId}
                    className='bg-white rounded-2xl mr-3 overflow-hidden shadow-sm border border-gray-100 w-[160px]'
                    onPress={() =>
                      router.push(
                        `/guide/session/${session.tripId}` as any
                      )
                    }
                  >
                    <View className='bg-gray-200 w-[100%] h-[108px]'>
                      {session.firstImageUrl ? (
                        <Image
                          source={{ uri: session.firstImageUrl }}
                          style={{ width: '100%', height: 108 }}
                          contentFit='cover'
                        />
                      ) : (
                        <View className='w-full h-full items-center justify-center'>
                          <Ionicons name='image-outline' size={40} color='#9CA3AF' />
                        </View>
                      )}
                    </View>
                    <View className='p-3'>
                      <Text
                        className='text-[15px] font-semibold text-gray-900 mb-1.5'
                        numberOfLines={2}
                      >
                        {session.title || '제목 없음'}
                      </Text>
                      <View className='flex-row items-center justify-between'>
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
                        {session.currentParticipants === session.maxParticipants && (
                          <View className='px-2 py-0.5 rounded-full bg-[#EEF0FF]'>
                            <Text className='text-xs font-semibold text-primary'>
                              모집완료
                            </Text>
                          </View>
                        )}
                      </View>
                    </View>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            ) : (
              <View className='py-8 items-center'>
                <Text className='text-gray-500 text-base'>
                  모집 중인 여행이 없습니다
                </Text>
              </View>
            )}
          </View>

        </ScrollView>
      </View>
    </CustomSafeAreaView>
  );
};

export default GuideHomeScreen;
