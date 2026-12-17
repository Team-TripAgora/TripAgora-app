import { errorReason } from '@/lib/errorMessage';
import Toast from 'react-native-toast-message';
import {
  InteractiveMapView,
  InteractiveMapViewRef,
} from '@/components/map/InteractiveMapView';
import FullScreenLoader from '@/components/ui/FullScreenLoader';
import ScreenHeader from '@/components/common/ScreenHeader';
import { useSessionDetails } from '@/hooks/sessions/useSessionDetails';
import { sendSOS } from '@/services/sos';
import { SessionItinerary } from '@/types/sessions';
import { Ionicons } from '@expo/vector-icons';
import { toItineraryMarkers } from '@/components/map/itineraryMarkers';
import { useLocalSearchParams, useRouter, useSegments } from 'expo-router';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Alert,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

type SessionRoomUserType = 'guide' | 'traveler';

interface SessionRoomContentProps {
  userType: SessionRoomUserType;
}

type UpcomingItinerary = {
  dayNumber: number;
  itinerary: SessionItinerary;
  timestamp: number;
};

const SessionRoomContent: React.FC<SessionRoomContentProps> = ({
  userType,
}) => {
  const router = useRouter();
  const segments = useSegments();
  const { id, roomId: roomIdParam } = useLocalSearchParams<{
    id: string;
    roomId?: string;
  }>();

  const isGuide = userType === 'guide';

  const sessionDetails = useSessionDetails();
  const {
    title = '',
    startDate = '',
    endDate = '',
    maxParticipants = 0,
    currentParticipants = 0,
    roomId: roomIdFromDetails,
    itineraries = {},
    isLoading = true,
  } = sessionDetails || {};

  const roomId = roomIdParam ? parseInt(roomIdParam) : roomIdFromDetails;

  const availableDays = useMemo(
    () =>
      Object.keys(itineraries)
        .map(Number)
        .sort((a, b) => a - b),
    [itineraries]
  );

  const [selectedDay, setSelectedDay] = useState<number | null>(
    availableDays.length > 0 ? availableDays[0] : null
  );
  const [selectedItineraryId, setSelectedItineraryId] = useState<number | null>(
    null
  );
  const mapViewRef = useRef<InteractiveMapViewRef>(null);
  const autoFocusInitializedRef = useRef(false);

  const focusItineraryOnMap = useCallback((itinerary?: SessionItinerary) => {
    if (!itinerary?.latitude || !itinerary?.longitude) return;

    mapViewRef.current?.animateCameraTo({
      latitude: itinerary.latitude,
      longitude: itinerary.longitude,
      zoom: 16,
    });
  }, []);

  const getItineraryDateTime = useCallback(
    (dayNumber: number, time?: string) => {
      if (!startDate || !time) return null;
      const baseDate = new Date(startDate);
      if (Number.isNaN(baseDate.getTime())) return null;

      const [hourStr, minuteStr] = time.split(':');
      if (hourStr === undefined || minuteStr === undefined) return null;
      const hours = parseInt(hourStr, 10);
      const minutes = parseInt(minuteStr, 10);
      if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;

      const date = new Date(baseDate);
      date.setDate(baseDate.getDate() + (dayNumber - 1));
      date.setHours(hours, minutes, 0, 0);
      return date;
    },
    [startDate]
  );

  useEffect(() => {
    if (availableDays.length === 0) {
      setSelectedDay(null);
      return;
    }

    setSelectedDay((prev) => {
      if (prev !== null && availableDays.includes(prev)) {
        return prev;
      }
      return availableDays[0];
    });
  }, [availableDays]);

  useEffect(() => {
    setSelectedItineraryId(null);
  }, [selectedDay]);

  useEffect(() => {
    if (autoFocusInitializedRef.current) return;
    if (!startDate || availableDays.length === 0) return;

    const now = new Date();

    let upcoming: UpcomingItinerary | null = null;

    availableDays.forEach((dayNumber) => {
      const sortedItineraries = [...(itineraries[dayNumber] || [])].sort(
        (a, b) => a.startTime.localeCompare(b.startTime)
      );

      sortedItineraries.forEach((itinerary) => {
        const itineraryDate = getItineraryDateTime(
          dayNumber,
          itinerary.startTime
        );
        if (!itineraryDate) return;
        const timestamp = itineraryDate.getTime();
        if (timestamp < now.getTime()) return;

        if (!upcoming || timestamp < upcoming.timestamp) {
          upcoming = { dayNumber, itinerary, timestamp };
        }
      });
    });

    if (upcoming !== null) {
      const upcomingItinerary = upcoming as UpcomingItinerary;
      setSelectedDay(upcomingItinerary.dayNumber);
      setSelectedItineraryId(upcomingItinerary.itinerary.id);
      autoFocusInitializedRef.current = true;
      return;
    }

    const fallbackDay = availableDays[0];
    const fallbackItineraries = [...(itineraries[fallbackDay] || [])].sort(
      (a, b) => a.startTime.localeCompare(b.startTime)
    );

    if (fallbackItineraries.length > 0) {
      setSelectedDay(fallbackDay);
      setSelectedItineraryId(fallbackItineraries[0].id);
    }

    autoFocusInitializedRef.current = true;
  }, [availableDays, itineraries, startDate, getItineraryDateTime]);

  const selectedDayItineraries = useMemo(() => {
    if (selectedDay === null) {
      return [];
    }
    const dayList = itineraries[selectedDay] || [];
    return [...dayList].sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [itineraries, selectedDay]);

  // 날짜를 바꾸거나 일정을 다시 불러오면 그날 일정이 모두 보이게 지도를 맞춘다.
  // 선택된 일정이 있으면 바로 아래 effect 가 그 일정으로 다시 옮긴다.
  useEffect(() => {
    mapViewRef.current?.fitPoints(selectedDayItineraries);
  }, [selectedDayItineraries, isLoading]);

  useEffect(() => {
    if (selectedItineraryId == null) return;
    const itinerary = selectedDayItineraries.find(
      (item) => item.id === selectedItineraryId
    );
    if (itinerary) {
      focusItineraryOnMap(itinerary);
    }
  }, [selectedItineraryId, selectedDayItineraries, focusItineraryOnMap]);

  // 지도 마커 생성
  const clusterMarkers = useMemo(
    () => toItineraryMarkers(selectedDayItineraries, selectedItineraryId),
    [selectedDayItineraries, selectedItineraryId]
  );

  // 카메라 초기 위치
  const cameraPosition = useMemo(
    () => ({
      latitude: 37.5665,
      longitude: 126.978,
      zoom: 10,
    }),
    []
  );

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return `${date.getMonth() + 1}.${date
      .getDate()
      .toString()
      .padStart(2, '0')}`;
  };

  const handleCheckLocations = () => {
    if (!roomId || !id) {
      Toast.show({ type: 'error', text1: '여행 정보를 불러오지 못했어요', text2: '화면을 나갔다가 다시 들어와 주세요.' });
      return;
    }

    if (isGuide) {
      router.push(
        `/guide/session/${id}/view-location?roomId=${roomId.toString()}` as any
      );
    } else {
      // 여행자의 경우 현재 경로에 따라 trip 또는 explore 결정
      const pathSegments = segments.join('/');
      const isTripPath = pathSegments.includes('/trip/');
      const basePath = isTripPath ? 'trip' : 'explore';

      router.push(
        `/traveler/${basePath}/${id}/view-location?roomId=${roomId.toString()}` as any
      );
    }
  };

  const handleAnnounce = () => {
    if (roomId) {
      router.push(
        `/guide/session/${id}/announce?roomId=${roomId.toString()}` as any
      );
    }
  };

  const handleEditItinerary = () => {
    if (!id) return;
    router.push(`/guide/session/${id}/edit-itineraries` as any);
  };

  const handleNoticeList = () => {
    if (!roomId) return;
    router.push(
      `/traveler/trip/${id}/notice?roomId=${roomId.toString()}` as any
    );
  };

  const handleChat = () => {
    if (!roomId || !id) {
      Toast.show({ type: 'error', text1: '채팅방 정보를 불러오지 못했어요', text2: '화면을 나갔다가 다시 들어와 주세요.' });
      return;
    }

    if (isGuide) {
      router.push(
        `/guide/session/${id}/chat?roomId=${roomId.toString()}` as any
      );
    } else {
      // 여행자의 경우 현재 경로에 따라 trip 또는 explore 결정
      const pathSegments = segments.join('/');
      const isTripPath = pathSegments.includes('/trip/');
      const basePath = isTripPath ? 'trip' : 'explore';

      router.push(
        `/traveler/${basePath}/${id}/chat?roomId=${roomId.toString()}` as any
      );
    }
  };

  const handleSendSOS = () => {
    Alert.alert('SOS 보내기', '긴급 상황을 일행에게 알리시겠습니까?', [
      { text: '취소', style: 'cancel' },
      {
        text: '보내기',
        style: 'destructive',
        onPress: async () => {
          if (!roomId) return;
          // 위급 기능이라 전달 여부를 꼭 알린다
          try {
            const ok = await sendSOS(roomId);
            Toast.show(
              ok
                ? { type: 'success', text1: '일행에게 SOS를 보냈어요' }
                : { type: 'error', text1: 'SOS를 보내지 못했어요', text2: '연결을 확인하고 다시 시도해 주세요.' }
            );
          } catch (error) {
            Toast.show({ type: 'error', text1: 'SOS를 보내지 못했어요', text2: errorReason(error) });
          }
        },
      },
    ]);
  };

  const handleGoToDetail = () => {
    if (!id) return;
    if (isGuide) {
      router.push(`/guide/session/${id}` as any);
    } else {
      router.push(`/traveler/trip/${id}` as any);
    }
  };

  // 마커 클릭 핸들러
  const handleMarkerClick = (markerIdentifier: string) => {
    const clickedId = parseInt(markerIdentifier, 10);
    if (!Number.isNaN(clickedId)) {
      setSelectedItineraryId(clickedId);
    }
  };

  // 일정 항목 클릭 핸들러 (지도 포커스)
  const handleItemPress = (item: SessionItinerary) => {
    setSelectedItineraryId(item.id);
  };

  if (isLoading) {
    return <FullScreenLoader />;
  }

  const summaryMeta = !isGuide
    ? `${currentParticipants}/${maxParticipants}명 참여 중`
    : undefined;

  const actionCards = isGuide
    ? [
        {
          title: '일행 위치',
          subtitle: '참여자들의 현재 위치를 확인하세요',
          icon: 'location' as const,
          disabled: false,
          onPress: handleCheckLocations,
          variant: 'primary' as const,
        },
        {
          title: '채팅',
          subtitle: '일행과 채팅을 나눠보세요',
          icon: 'chatbubbles' as const,
          disabled: !roomId,
          onPress: handleChat,
          variant: 'primary' as const,
        },
        {
          title: '공지',
          subtitle: '일행에게 공지를 발송할 수 있어요',
          icon: 'notifications' as const,
          disabled: !roomId,
          onPress: handleAnnounce,
          variant: 'secondary' as const,
        },
      ]
    : [
        {
          title: '일행 위치',
          subtitle: '참여자들의 현재 위치를 확인하세요',
          icon: 'location' as const,
          disabled: false,
          onPress: handleCheckLocations,
          variant: 'primary' as const,
        },
        {
          title: '채팅',
          subtitle: '일행과 채팅을 나눠보세요',
          icon: 'chatbubbles' as const,
          disabled: !roomId,
          onPress: handleChat,
          variant: 'primary' as const,
        },
        {
          title: '공지',
          subtitle: '가이드가 보낸 공지를 확인하세요',
          icon: 'megaphone' as const,
          disabled: !roomId,
          onPress: handleNoticeList,
          variant: 'secondary' as const,
        },
      ];

  return (
    <View className='flex-1 bg-white'>
      <ScreenHeader
        title='여행 룸'
        right={
          <TouchableOpacity
            className='w-[44px] h-[44px] items-center justify-center'
            onPress={handleGoToDetail}
            accessibilityLabel='여행 상세 보기'
          >
            <Ionicons name='information-circle-outline' size={24} color='#111827' />
          </TouchableOpacity>
        }
      />

      <ScrollView
        className='flex-1'
        contentContainerClassName='pt-[16px] pb-[40px]'
        showsVerticalScrollIndicator={false}
      >
        <View className='mx-[20px] mb-[16px] p-[16px] rounded-[14px] bg-[#F5F6FF]'>
          <Text className='text-[12px] font-semibold text-primary mb-[4px]'>
            {isGuide ? '현재 진행 중' : '나의 여행'}
          </Text>
          <Text className='text-[18px] font-bold text-[#111827] mb-[2px]' numberOfLines={2}>{title || '여행 일정'}</Text>
          <Text className='text-[14px] text-[#6B7280] mb-[2px]'>
            {formatDate(startDate)} - {formatDate(endDate)}
          </Text>
          {summaryMeta && <Text className='text-[13px] text-[#4B5563]'>{summaryMeta}</Text>}
          <TouchableOpacity
            className='mt-[12px] bg-white rounded-[10px] py-[10px] items-center'
            onPress={isGuide ? handleEditItinerary : handleGoToDetail}
          >
            <Text className='text-[14px] font-semibold text-primary'>
              {isGuide ? '일정 편집하기' : '여행 상세 보기'}
            </Text>
          </TouchableOpacity>
        </View>

        <View className='flex-row px-[20px] gap-[8px] mb-[16px]'>
          {actionCards.map((card) => (
            <TouchableOpacity
              key={card.title}
              className={`flex-1 items-center py-[14px] rounded-[14px] bg-[#F9FAFB] border-[1px] border-[#E5E7EB] ${card.disabled ? 'opacity-50' : ''}`}
              onPress={card.onPress}
              disabled={card.disabled}
              activeOpacity={0.85}
            >
              <View className='w-[40px] h-[40px] rounded-full items-center justify-center bg-[#EEF0FF] mb-[6px]'>
                <Ionicons name={card.icon} size={20} color='#5B67F5' />
              </View>
              <Text className='text-[13px] font-semibold text-[#111827]'>{card.title}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {!isGuide && (
          <View className='px-[20px] mb-[20px]'>
            <TouchableOpacity
              className='flex-row items-center justify-center bg-[#EF4444] py-[16px] px-[24px] rounded-[16px] border-[2px] border-[#DC2626]' style={{ shadowColor: '#EF4444', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 6 }}
              onPress={handleSendSOS}
              activeOpacity={0.8}
            >
              <Ionicons name='alert-circle' size={20} color='#fff' />
              <Text className='text-white text-[16px] font-semibold ml-[6px]'>SOS 보내기</Text>
            </TouchableOpacity>
          </View>
        )}

        <View className='mx-[20px] mb-[16px]'>
          <View className='flex-row items-center justify-between mb-[10px]'>
            <Text className='text-[16px] font-bold text-[#111827]'>다음 일정 미리보기</Text>
            <Text className='text-[14px] text-[#6B7280]'>
              {selectedDayItineraries.length > 0
                ? `${selectedDayItineraries.length}개의 일정`
                : '일정 없음'}
            </Text>
          </View>
          <View className='h-[220px] rounded-[14px] overflow-hidden bg-[#F9FAFB]'>
            {selectedDayItineraries.length > 0 ? (
              <InteractiveMapView
                ref={mapViewRef}
                cameraPosition={cameraPosition}
                clusterMarkers={clusterMarkers}
                options={{
                  drawPath: true,
                }}
                onMarkerClick={handleMarkerClick}
              />
            ) : (
              <View className='flex-1 items-center justify-center bg-[#F3F4F6]'>
                <Ionicons name='map-outline' size={32} color='#9CA3AF' />
                <Text className='text-[13px] text-[#9CA3AF] mt-[6px]'>표시할 일정이 없어요</Text>
              </View>
            )}
          </View>
        </View>

        {availableDays.length > 0 && (
          <View className='px-[20px] mb-[20px]'>
            <View className='flex-row items-center justify-between mb-[10px]'>
              <Text className='text-[16px] font-bold text-[#111827]'>일정 보기</Text>
              <Text className='text-[14px] text-[#6B7280]'>
                {`총 ${selectedDayItineraries.length}개의 일정`}
              </Text>
            </View>
            <View className='flex-row gap-[8px] flex-wrap'>
              {availableDays.map((dayNumber) => (
                <TouchableOpacity
                  key={dayNumber}
                  className={selectedDay === dayNumber ? 'py-[6px] px-[14px] rounded-full border-[1px] border-primary bg-primary' : 'py-[6px] px-[14px] rounded-full border-[1px] border-[#C5CCFF] bg-white'}
                  onPress={() => setSelectedDay(dayNumber)}
                >
                  <Text
                    className={selectedDay === dayNumber ? 'text-[14px] text-white font-medium' : 'text-[14px] text-gray-700'}
                  >
                    {dayNumber}일차
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        <View className='px-[20px] mb-[20px] gap-[12px]'>
          {selectedDayItineraries.length > 0 ? (
            selectedDayItineraries.map((item) => {
              const isSelected = item.id === selectedItineraryId;
              return (
                <View key={item.id} className='flex-row items-start gap-[12px]'>
                  <View className='w-[56px] pt-[12px]'>
                    <Text className='text-[14px] font-semibold text-primary'>
                      {item.startTime.substring(0, 5)}
                    </Text>
                  </View>
                  <TouchableOpacity
                    className={`flex-1 p-[12px] rounded-[12px] border-[1px] bg-white ${isSelected ? 'border-primary' : 'border-[#E5E7EB]'}`}
                    onPress={() => handleItemPress(item)}
                    activeOpacity={0.8}
                  >
                    <Text className='text-[15px] font-semibold text-[#111827] mb-[2px]'>{item.location}</Text>
                    {item.content ? (
                      <Text className='text-[14px] text-[#6B7280] leading-[20px]'>
                        {item.content}
                      </Text>
                    ) : null}
                  </TouchableOpacity>
                </View>
              );
            })
          ) : (
            <View className='items-center justify-center py-[40px] gap-[8px] border-[1px] border-[#E5E7EB] rounded-[16px] bg-white'>
              <Ionicons name='calendar-outline' size={28} color='#9CA3AF' />
              <Text className='text-[14px] text-[#6B7280]'>
                등록된 일정이 없습니다.
              </Text>
              {!isGuide && (
                <Text className='text-[13px] text-[#9CA3AF] text-center'>
                  가이드가 일정을 추가하면 이곳에서 확인할 수 있어요.
                </Text>
              )}
            </View>
          )}
        </View>

              </ScrollView>
    </View>
  );
};


export default SessionRoomContent;
