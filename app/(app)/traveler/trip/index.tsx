import { errorReason } from '@/lib/errorMessage';
import Toast from 'react-native-toast-message';
import CustomSafeAreaView from '@/components/CustomSafeAreaView';
import TabHeader from '@/components/common/TabHeader';
import { REGION_ID_TO_NAME_MAP } from '@/constants/Regions';
import { useCompletedSessionList } from '@/hooks/sessions/useCompletedSessionList';
import { useParticipatingSessionList } from '@/hooks/sessions/useParticipatingSessionList';
import { cancelParticipation } from '@/services/sessions';
import { SessionCompletedInfo, SessionInfo } from '@/types/sessions';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  Text,
  TouchableOpacity,
  View,
  ScrollView,
} from 'react-native';

const TravelerTripListScreen: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'upcoming' | 'completed'>(
    'upcoming'
  );
  const router = useRouter();

  const {
    sessions: participatingSessions,
    isLoading: isLoadingParticipating,
    error: errorParticipating,
    loadMore: loadMoreParticipating,
    refetch: refetchParticipating,
  } = useParticipatingSessionList();

  const {
    sessions: completedSessions,
    isLoading: isLoadingCompleted,
    error: errorCompleted,
    loadMore: loadMoreCompleted,
    refetch: refetchCompleted,
  } = useCompletedSessionList();

  // 현재 탭에 따라 적절한 데이터 사용
  const sessions =
    activeTab === 'completed' ? completedSessions : participatingSessions;
  const isLoading =
    activeTab === 'completed' ? isLoadingCompleted : isLoadingParticipating;
  const error = activeTab === 'completed' ? errorCompleted : errorParticipating;

  // 탭 변경 시 데이터 새로고침
  const handleTabChange = useCallback(
    (tab: 'upcoming' | 'completed') => {
      setActiveTab(tab);
      if (tab === 'upcoming') {
        refetchParticipating([
          'RECRUITING',
          'RECRUITMENT_CLOSED',
          'IN_PROGRESS',
        ]);
      } else {
        // 완료 탭일 때도 진행 중인 여행을 조회하기 위해 participatingSessions도 새로고침
        refetchParticipating(['IN_PROGRESS']);
        refetchCompleted();
      }
    },
    [refetchParticipating, refetchCompleted]
  );

  // 현재 탭에 따른 데이터 필터링 및 정렬
  const filteredSessions = useMemo(() => {
    let filtered: (SessionInfo | SessionCompletedInfo)[] = [];

    if (activeTab === 'upcoming') {
      // 예정 탭에서는 진행 중인 여행(IN_PROGRESS) 제외
      filtered = sessions.filter(
        (session: SessionInfo | SessionCompletedInfo) =>
          ['RECRUITING', 'RECRUITMENT_CLOSED'].includes(session.status)
      );

      // 모집마감 > 모집 중 순서로 정렬
      filtered.sort(
        (
          a: SessionInfo | SessionCompletedInfo,
          b: SessionInfo | SessionCompletedInfo
        ) => {
          if (a.status === 'RECRUITMENT_CLOSED' && b.status === 'RECRUITING') {
            return -1; // a가 b보다 앞에 와야 함
          }
          if (a.status === 'RECRUITING' && b.status === 'RECRUITMENT_CLOSED') {
            return 1; // b가 a보다 앞에 와야 함
          }
          return 0; // 같은 상태면 순서 유지
        }
      );
    } else {
      // 완료 탭에서는 이미 완료된 세션만 반환되므로 필터링 불필요
      filtered = sessions;
    }

    return filtered;
  }, [sessions, activeTab]);

  // 현재 진행 중인 세션 (IN_PROGRESS 상태) - 탭과 관계없이 항상 표시
  const currentSession = useMemo(() => {
    // 탭과 관계없이 항상 participatingSessions에서 진행 중인 세션 찾기
    return participatingSessions.find(
      (session) => session.status === 'IN_PROGRESS'
    );
  }, [participatingSessions]);

  // 화면 포커스 시 데이터 새로고침
  useFocusEffect(
    useCallback(() => {
      if (activeTab === 'upcoming') {
        refetchParticipating([
          'RECRUITING',
          'RECRUITMENT_CLOSED',
          'IN_PROGRESS',
        ]);
      } else {
        // 완료 탭일 때도 진행 중인 여행을 조회하기 위해 participatingSessions도 새로고침
        refetchParticipating(['IN_PROGRESS']);
        refetchCompleted();
      }
    }, [activeTab, refetchParticipating, refetchCompleted])
  );

  /**
   * 세션 상태에 따른 배지 색상과 텍스트를 반환합니다.
   */
  const getStatusBadge = useCallback((status: string) => {
    const statusMap = {
      RECRUITING: {
        bg: 'bg-[#E6E9FF]',
        text: 'text-[#5B67F5]',
        label: '모집 중',
      },
      RECRUITMENT_CLOSED: {
        bg: 'bg-orange-100',
        text: 'text-orange-700',
        label: '모집마감',
      },
      IN_PROGRESS: {
        bg: 'bg-gray-100',
        text: 'text-gray-600',
        label: '진행중',
      },
      COMPLETED: { bg: 'bg-green-100', text: 'text-green-700', label: '완료' },
    };
    return statusMap[status as keyof typeof statusMap] || statusMap.IN_PROGRESS;
  }, []);

  /**
   * 리스트의 끝에 도달하여 추가 데이터를 로딩할 때 표시될 푸터 컴포넌트를 렌더링합니다.
   */
  const renderFooter = () => {
    // 추가 페이지 로딩 시에만 하단 로딩 아이콘 표시
    if (isLoading && filteredSessions.length > 0) {
      return <ActivityIndicator className='my-[20px]' />;
    }
    return null;
  };

  /**
   * 세션 삭제 핸들러
   */
  const handleDeleteSession = useCallback(
    async (sessionId: number) => {
      Alert.alert(
        '여행 기록 삭제',
        '이 여행을 목록에서 삭제하시겠습니까?\n삭제 후 복구가 불가능합니다.',
        [
          {
            text: '취소',
            style: 'cancel',
          },
          {
            text: '삭제',
            style: 'destructive',
            onPress: async () => {
              try {
                await cancelParticipation(sessionId);
                // 삭제 성공 시 목록 새로고침
                refetchCompleted();
              } catch (error) {
                Toast.show({ type: 'error', text1: '여행 기록을 지우지 못했어요', text2: errorReason(error) });
              }
            },
          },
        ]
      );
    },
    [refetchCompleted]
  );

  /**
   * 세션 아이템을 렌더링하는 함수
   */
  const renderSessionItem = ({
    item: session,
  }: {
    item: SessionInfo | SessionCompletedInfo;
  }) => {
    const badge = getStatusBadge(session.status);
    const isCompleted = session.status === 'COMPLETED';
    // 완료된 세션인 경우 hasWrittenReview 확인 (SessionCompletedInfo 타입)
    const hasWrittenReview =
      isCompleted && 'hasWrittenReview' in session
        ? session.hasWrittenReview
        : false;

    return (
      <View className='bg-white rounded-xl mb-2 border border-gray-100 overflow-hidden'>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => {
            // RECRUITING → 상세 / RECRUITMENT_CLOSED, IN_PROGRESS → 룸
            if (
              session.status === 'IN_PROGRESS' ||
              session.status === 'RECRUITMENT_CLOSED'
            ) {
              const roomIdParam = session.roomId
                ? `?roomId=${session.roomId}`
                : '';
              router.push(
                `/traveler/trip/${session.tripId}/session-room/${roomIdParam}` as any
              );
            } else {
              router.push(`/traveler/trip/${session.tripId}` as any);
            }
          }}
        >
          <View className='p-3'>
            <View className='flex-row items-center'>
              <Image
                source={{ uri: session.firstImageUrl }}
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 10,
                  marginRight: 12,
                  backgroundColor: '#F3F4F6',
                }}
                contentFit='cover'
              />
              <View className='flex-1'>
                <Text className='text-[15px] font-semibold text-gray-900 mb-1' numberOfLines={2}>
                  {session.title?.trim() || '제목 없음'}
                </Text>
                <Text className='text-[13px] text-gray-500 mb-1'>
                  {session.startDate} ~ {session.endDate}
                </Text>
                <View className='flex-row items-start'>
                  <MaterialIcons
                    name='person-outline'
                    size={14}
                    color='#9CA3AF'
                    style={{ marginTop: 2 }}
                  />
                  <Text className='text-[13px] text-gray-500 ml-1 mr-4'>
                    {session.currentParticipants}/{session.maxParticipants}명
                  </Text>
                  <Ionicons
                    name='location-outline'
                    size={14}
                    color='#9CA3AF'
                    style={{ marginTop: 2 }}
                  />
                  <Text
                    className='text-[13px] text-gray-500 ml-1 flex-1'
                    numberOfLines={2}
                    ellipsizeMode='tail'
                  >
                    {(Array.isArray(session.regionIds) &&
                    session.regionIds.length > 0
                      ? session.regionIds.map((id) => REGION_ID_TO_NAME_MAP[id])
                      : (session as any).regionNames || []
                    )
                      .filter(Boolean)
                      .join(', ') || '지역 정보 없음'}
                  </Text>
                </View>
              </View>
              <View className={`px-2 py-0.5 rounded-full ${badge.bg}`}>
                <Text className={`text-[12px] ${badge.text}`}>{badge.label}</Text>
              </View>
            </View>
          </View>
        </TouchableOpacity>

        {/* 완료된 세션 하단 버튼들 */}
        {isCompleted && (
          <View className='flex-row justify-end px-3 py-1 border-t border-gray-100'>
            {/* 리뷰를 작성한 적이 없는 경우 리뷰 버튼 표시 */}
            {!hasWrittenReview && (
              <TouchableOpacity
                className='flex-row items-center px-3 py-2'
                onPress={() =>
                  router.push({
                    pathname: '/ReviewWriteScreen',
                    params: { sessionId: session.tripId.toString() },
                  } as any)
                }
                activeOpacity={0.8}
              >
                <Ionicons name='star-outline' size={16} color='#5B67F5' />
                <Text className='text-primary font-semibold text-[14px] ml-1'>
                  리뷰 작성하기
                </Text>
              </TouchableOpacity>
            )}
            {/* 세션 삭제 버튼 */}
            <TouchableOpacity
              className='flex-row items-center px-3 py-2'
              onPress={() => handleDeleteSession(session.tripId)}
              activeOpacity={0.8}
            >
              <Ionicons name='trash-outline' size={16} color='#9CA3AF' />
              <Text className='text-gray-500 text-[14px] ml-1'>
                여행 기록 삭제
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  // 제목·진행 중 여행·탭도 목록과 함께 스크롤되게 목록 머리로 둔다
  const listHeader = (
    <View className='-mx-5'>
          <TabHeader title='나의 여행 목록' />

          {/* 현재 진행 중인 여행 섹션 */}
          {currentSession && (
            <View className='px-5 pt-1 pb-3'>
              <Text className='text-[15px] font-semibold text-gray-900 mb-2'>
                현재 진행 중인 여행
              </Text>

              <TouchableOpacity
                className='rounded-xl p-4 border border-primary/40 bg-[#F0F2FF]'
                onPress={() => {
                  // 진행 중인 여행은 세션 룸으로 이동
                  const roomIdParam = currentSession.roomId
                    ? `?roomId=${currentSession.roomId}`
                    : '';
                  router.push(
                    `/traveler/trip/${currentSession.tripId}/session-room/${roomIdParam}` as any
                  );
                }}
              >
                <View className='flex-row items-center'>
                  <Image
                    source={{ uri: currentSession.firstImageUrl }}
                    style={{
                      width: 64,
                      height: 64,
                      borderRadius: 10,
                      marginRight: 12,
                      backgroundColor: '#F3F4F6',
                    }}
                    contentFit='cover'
                  />
                  <View className='flex-1'>
                    <View className='flex-row items-center mb-2 gap-2'>
                      <View
                        className='px-2 py-0.5 rounded-full bg-[#E6E9FF]'
                      >
                        <Text
                          className='text-sm font-semibold text-[#5B67F5]'
                        >
                          진행중
                        </Text>
                      </View>
                      <View
                        className='px-2 py-0.5 rounded-full bg-[#EEF0FF]'
                      >
                        <Text
                          className='text-xs font-medium text-primary'
                        >
                          여행자
                        </Text>
                      </View>
                    </View>
                    <Text className='text-[16px] font-bold text-gray-900 mb-1' numberOfLines={2}>
                      {currentSession.title?.trim() || '제목 없음'}
                    </Text>
                    <Text className='text-[13px] text-gray-500 mb-1'>
                      {currentSession.startDate} ~ {currentSession.endDate}
                    </Text>
                    <View className='flex-row items-start'>
                      <MaterialIcons
                        name='person-outline'
                        size={16}
                        color='#5B67F5'
                        style={{ marginTop: 2 }}
                      />
                      <Text className='text-[13px] text-gray-600 ml-1 mr-4'>
                        {currentSession.currentParticipants}명
                      </Text>
                      <Ionicons
                        name='location-outline'
                        size={16}
                        color='#5B67F5'
                        style={{ marginTop: 2 }}
                      />
                      <Text
                        className='text-[13px] text-gray-600 ml-1 flex-1'
                        numberOfLines={2}
                        ellipsizeMode='tail'
                      >
                        {(Array.isArray(currentSession.regionIds) &&
                        currentSession.regionIds.length > 0
                          ? currentSession.regionIds.map(
                              (id) => REGION_ID_TO_NAME_MAP[id]
                            )
                          : (currentSession as any).regionNames || []
                        )
                          .filter(Boolean)
                          .join(', ') || '지역 정보 없음'}
                      </Text>
                    </View>
                  </View>
                </View>
              </TouchableOpacity>
            </View>
          )}

          {/* 탭 메뉴 */}
          <View className='px-5 pt-1 pb-3'>
            <View className='flex-row bg-gray-200/60 rounded-lg p-1'>
              <TouchableOpacity
                className={`flex-1 py-2 rounded-md ${
                  activeTab === 'upcoming' ? 'bg-white' : ''
                }`}
                onPress={() => handleTabChange('upcoming')}
              >
                <Text
                  className={`text-center text-[14px] font-medium ${
                    activeTab === 'upcoming' ? 'text-gray-900' : 'text-gray-500'
                  }`}
                >
                  예정
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                className={`flex-1 py-2 rounded-md ${
                  activeTab === 'completed' ? 'bg-white' : ''
                }`}
                onPress={() => handleTabChange('completed')}
              >
                <Text
                  className={`text-center text-[14px] font-medium ${
                    activeTab === 'completed' ? 'text-gray-900' : 'text-gray-500'
                  }`}
                >
                  완료
                </Text>
              </TouchableOpacity>
            </View>
          </View>
    </View>
  );

  return (
    <CustomSafeAreaView style={{ backgroundColor: '#F9FAFB' }}>
      <View className='flex-1'>
        {/* 여행 목록 */}
        <View className='flex-1'>
          {(() => {
            if (isLoading && filteredSessions.length === 0) {
              return (
                <ScrollView contentContainerStyle={{ paddingHorizontal: 20 }}>
                  {listHeader}
                  <View className='items-center justify-center py-20'>
                    <ActivityIndicator size='large' color='#5B67F5' />
                    <Text className='text-gray-500 text-lg mt-4'>로딩 중...</Text>
                  </View>
                </ScrollView>
              );
            }

            if (error && filteredSessions.length === 0) {
              return (
                <ScrollView contentContainerStyle={{ paddingHorizontal: 20 }}>
                  {listHeader}
                  <View className='items-center justify-center py-20'>
                    <Text className='text-red-500 text-lg'>
                      오류가 발생했습니다.
                    </Text>
                  </View>
                </ScrollView>
              );
            }

            if (filteredSessions.length === 0) {
              return (
                <ScrollView contentContainerStyle={{ paddingHorizontal: 20 }}>
                  {listHeader}
                  <View className='items-center justify-center py-20'>
                    <Text className='text-gray-500 text-lg'>
                      {activeTab === 'upcoming'
                        ? '예정된 여행이 없습니다.'
                        : '완료된 여행이 없습니다.'}
                    </Text>
                  </View>
                </ScrollView>
              );
            }

            return (
              <FlatList
                data={filteredSessions}
                renderItem={renderSessionItem}
                keyExtractor={(item) => item.tripId.toString()}
                showsVerticalScrollIndicator={false}
                onEndReached={() => {
                  if (activeTab === 'upcoming') {
                    loadMoreParticipating([
                      'RECRUITING',
                      'RECRUITMENT_CLOSED',
                      'IN_PROGRESS',
                    ]);
                  } else {
                    loadMoreCompleted();
                  }
                }}
                onEndReachedThreshold={0.5}
                ListHeaderComponent={listHeader}
                ListFooterComponent={renderFooter}
                refreshControl={
                  <RefreshControl
                    refreshing={isLoading && filteredSessions.length > 0}
                    onRefresh={() => {
                      if (activeTab === 'upcoming') {
                        refetchParticipating([
                          'RECRUITING',
                          'RECRUITMENT_CLOSED',
                          'IN_PROGRESS',
                        ]);
                      } else {
                        refetchCompleted();
                      }
                    }}
                  />
                }
                contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}
              />
            );
          })()}
        </View>
      </View>
    </CustomSafeAreaView>
  );
};

export default TravelerTripListScreen;
