import { errorReason } from '@/lib/errorMessage';
import Toast from 'react-native-toast-message';
import CustomSafeAreaView from '@/components/CustomSafeAreaView';
import TabHeader from '@/components/common/TabHeader';
import GuideSessionList from '@/components/guide/session/GuideSessionList';
import { REGION_ID_TO_NAME_MAP } from '@/constants/Regions';
import { useSessionList } from '@/hooks/sessions/useSessionList';
import { cancelParticipation } from '@/services/sessions';
import { SessionInfo } from '@/types/sessions';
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const GuideTripListScreen: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'ongoing' | 'completed'>(
    'ongoing'
  );
  const router = useRouter();

  const { sessions, isLoading, error, loadMore, refetch } = useSessionList();
  const { bottom } = useSafeAreaInsets();

  // 탭 변경 시 데이터 새로고침
  const handleTabChange = useCallback(
    (tab: 'ongoing' | 'completed') => {
      setActiveTab(tab);
      const statuses =
        tab === 'ongoing'
          ? ['RECRUITING', 'RECRUITMENT_CLOSED', 'IN_PROGRESS']
          : ['COMPLETED', 'IN_PROGRESS'];
      refetch(statuses);
    },
    [refetch]
  );

  // 현재 탭에 따른 데이터 필터링 및 정렬
  const filteredSessions = useMemo(() => {
    let filtered = [];

    if (activeTab === 'ongoing') {
      // 모집 중 탭에서는 진행 중인 여행(IN_PROGRESS) 제외
      filtered = sessions.filter((session) =>
        ['RECRUITING', 'RECRUITMENT_CLOSED'].includes(session.status)
      );

      // 모집마감 > 모집 중 순서로 정렬
      filtered.sort((a, b) => {
        if (a.status === 'RECRUITMENT_CLOSED' && b.status === 'RECRUITING') {
          return -1; // a가 b보다 앞에 와야 함
        }
        if (a.status === 'RECRUITING' && b.status === 'RECRUITMENT_CLOSED') {
          return 1; // b가 a보다 앞에 와야 함
        }
        return 0; // 같은 상태면 순서 유지
      });
    } else {
      filtered = sessions.filter((session) => session.status === 'COMPLETED');
    }

    return filtered;
  }, [sessions, activeTab]);

  // 현재 진행 중인 세션 (IN_PROGRESS 상태)
  const currentSession = useMemo(() => {
    return sessions.find((session) => session.status === 'IN_PROGRESS');
  }, [sessions]);

  // 화면 포커스 시 데이터 새로고침
  useFocusEffect(
    useCallback(() => {
      const statuses =
        activeTab === 'ongoing'
          ? ['RECRUITING', 'RECRUITMENT_CLOSED', 'IN_PROGRESS']
          : ['COMPLETED', 'IN_PROGRESS'];
      refetch(statuses);
    }, [activeTab, refetch])
  );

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
                refetch(['COMPLETED']);
              } catch (error) {
                Toast.show({ type: 'error', text1: '여행 기록을 지우지 못했어요', text2: errorReason(error) });
              }
            },
          },
        ]
      );
    },
    [refetch]
  );

  /**
   * 완료된 세션 아이템을 렌더링하는 함수
   */
  const renderCompletedSessionItem = useCallback(
    ({ item: session }: { item: SessionInfo }) => {
      const badgeStyle =
        session.status === 'COMPLETED'
          ? {
              backgroundColor: '#DCFCE7',
              textColor: '#15803D',
              label: '완료',
            }
          : {
              backgroundColor: '#F3F4F6',
              textColor: '#4B5563',
              label: '상태 미정',
            };

      const regionText =
        (Array.isArray(session.regionIds) && session.regionIds.length > 0
          ? session.regionIds.map((id: number) => REGION_ID_TO_NAME_MAP[id])
          : (session as any).regionNames || []
        )
          .filter(Boolean)
          .join(', ') || '지역 정보 없음';

      return (
        <View className='bg-white rounded-xl mb-2 border border-gray-100 overflow-hidden'>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => {
              router.push(`/guide/session/${session.tripId}` as any);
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
                      {regionText}
                    </Text>
                  </View>
                </View>
                <View
                  className='px-2 py-0.5 rounded-full'
                  style={{ backgroundColor: badgeStyle.backgroundColor }}
                >
                  <Text
                    className='text-[12px] font-medium'
                    style={{ color: badgeStyle.textColor }}
                  >
                    {badgeStyle.label}
                  </Text>
                </View>
              </View>
            </View>
          </TouchableOpacity>

          {/* 완료된 세션 하단 삭제 버튼 */}
          <View className='flex-row justify-end px-3 py-1 border-t border-gray-100'>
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
        </View>
      );
    },
    [handleDeleteSession, router]
  );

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
                  const roomIdParam = currentSession.roomId
                    ? `?roomId=${currentSession.roomId}`
                    : '';
                  router.push(
                    `/guide/session/${currentSession.tripId.toString()}/session-room/${roomIdParam}` as any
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
                          className='text-[12px] font-semibold text-primary'
                        >
                          진행중
                        </Text>
                      </View>
                      <View
                        className='px-2 py-0.5 rounded-full bg-[#E6E9FF]'
                      >
                        <Text
                          className='text-[12px] font-medium text-primary'
                        >
                          가이드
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
                        size={14}
                        color='#5B67F5'
                        style={{ marginTop: 2 }}
                      />
                      <Text className='text-[13px] text-gray-600 ml-1 mr-4'>
                        {currentSession.currentParticipants}명
                      </Text>
                      <Ionicons
                        name='location-outline'
                        size={14}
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
                              (id: number) => REGION_ID_TO_NAME_MAP[id]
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
                  activeTab === 'ongoing' ? 'bg-white' : ''
                }`}
                onPress={() => handleTabChange('ongoing')}
              >
                <Text
                  className={`text-center text-[14px] font-medium ${
                    activeTab === 'ongoing' ? 'text-gray-900' : 'text-gray-500'
                  }`}
                >
                  모집 중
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
          {isLoading && filteredSessions.length === 0 ? (
            <ScrollView contentContainerStyle={{ paddingHorizontal: 20 }}>
              {listHeader}
              <View className='items-center justify-center py-20'>
                <ActivityIndicator size='large' color='#5B67F5' />
                <Text className='text-gray-500 text-lg mt-4'>로딩 중...</Text>
              </View>
            </ScrollView>
          ) : error ? (
            <ScrollView contentContainerStyle={{ paddingHorizontal: 20 }}>
              {listHeader}
              <View className='items-center justify-center py-20'>
                <Text className='text-red-500 text-lg'>오류가 발생했습니다.</Text>
              </View>
            </ScrollView>
          ) : filteredSessions.length === 0 ? (
            <ScrollView contentContainerStyle={{ paddingHorizontal: 20 }}>
              {listHeader}
              <View className='items-center justify-center py-20'>
                <Text className='text-gray-500 text-lg'>
                  {activeTab === 'ongoing'
                    ? '모집 중인 여행이 없습니다.'
                    : '완료된 여행이 없습니다.'}
                </Text>
              </View>
            </ScrollView>
          ) : activeTab === 'completed' ? (
            // 완료 탭일 때는 삭제 버튼이 있는 직접 렌더링
            <FlatList
              data={filteredSessions}
              renderItem={renderCompletedSessionItem}
              keyExtractor={(item) => item.tripId.toString()}
              showsVerticalScrollIndicator={false}
              onEndReached={() => {
                loadMore(['COMPLETED']);
              }}
              onEndReachedThreshold={0.5}
              ListHeaderComponent={listHeader}
                ListFooterComponent={renderFooter}
              refreshControl={
                <RefreshControl
                  refreshing={isLoading && filteredSessions.length > 0}
                  onRefresh={() => {
                    refetch(['COMPLETED']);
                  }}
                />
              }
              contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: bottom }}
            />
          ) : (
            // 모집 중 탭일 때는 기존 GuideSessionList 사용
            <GuideSessionList
              userRole='GUIDE'
              sessions={filteredSessions}
              onEndReached={() => {
                loadMore(['RECRUITING', 'RECRUITMENT_CLOSED', 'IN_PROGRESS']);
              }}
              onEndReachedThreshold={0.5}
              ListHeaderComponent={listHeader}
                ListFooterComponent={renderFooter}
              refreshControl={
                <RefreshControl
                  refreshing={isLoading && filteredSessions.length > 0}
                  onRefresh={() => {
                    refetch([
                      'RECRUITING',
                      'RECRUITMENT_CLOSED',
                      'IN_PROGRESS',
                    ]);
                  }}
                />
              }
              contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: bottom }}
            />
          )}
        </View>
      </View>
    </CustomSafeAreaView>
  );
};

export default GuideTripListScreen;
