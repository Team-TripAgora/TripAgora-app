import CustomSafeAreaView from '@/components/CustomSafeAreaView';
import {
  InteractiveMapView,
  InteractiveMapViewRef,
} from '@/components/map/InteractiveMapView';
import FullScreenLoader from '@/components/ui/FullScreenLoader';
import { useSessionDetails } from '@/hooks/sessions/useSessionDetails';
import { SessionItinerary } from '@/types/sessions';
import { Ionicons } from '@expo/vector-icons';
import { toItineraryMarkers } from '@/components/map/itineraryMarkers';
import { useFocusEffect, useRouter } from 'expo-router';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * 세션 일정 상세보기 화면 컴포넌트
 * SessionDetailsProvider로 감싸져 있어야 합니다.
 */
export const SessionItineraryDetailsContent: React.FC = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { itineraries, isLoading, refetch } = useSessionDetails();

  const [selectedDay, setSelectedDay] = useState<number>(1);
  const [selectedItineraryId, setSelectedItineraryId] = useState<number | null>(
    null
  );
  const mapViewRef = useRef<InteractiveMapViewRef>(null);

  const availableDays = useMemo(() => {
    return Object.keys(itineraries)
      .map(Number)
      .sort((a, b) => a - b);
  }, [itineraries]);

  useEffect(() => {
    if (availableDays.length === 0) {
      setSelectedDay(1);
      return;
    }

    if (!availableDays.includes(selectedDay)) {
      setSelectedDay(availableDays[0]);
    }
  }, [availableDays, selectedDay]);

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch])
  );

  const dayItineraries: SessionItinerary[] = useMemo(() => {
    const list = itineraries[selectedDay] || [];
    return [...list].sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [itineraries, selectedDay]);

  const clusterMarkers = useMemo(
    () => toItineraryMarkers(dayItineraries, selectedItineraryId),
    [dayItineraries, selectedItineraryId]
  );

  const cameraPosition = useMemo(
    () => ({
      latitude: 37.5665,
      longitude: 126.978,
      zoom: 10,
    }),
    []
  );

  // 날짜를 바꾸거나 일정을 다시 불러오면 그날 일정이 모두 보이게 지도를 맞춘다
  // (불러오는 동안은 지도가 없으므로 isLoading 이 끝날 때도 다시 맞춘다)
  useEffect(() => {
    mapViewRef.current?.fitPoints(dayItineraries);
  }, [dayItineraries, isLoading]);

  const handleMarkerClick = (markerIdentifier: string) => {
    const clickedId = parseInt(markerIdentifier, 10);
    if (!Number.isNaN(clickedId)) {
      setSelectedItineraryId(clickedId);
    }
  };

  const handleItemPress = (item: SessionItinerary) => {
    setSelectedItineraryId(item.id);
    if (item.latitude && item.longitude) {
      mapViewRef.current?.animateCameraTo({
        latitude: item.latitude,
        longitude: item.longitude,
        zoom: 16,
      });
    }
  };

  if (isLoading) {
    return <FullScreenLoader />;
  }

  return (
    <CustomSafeAreaView style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      <View className='flex-row items-center justify-between px-[20px] py-[16px] border-b-[1px] border-b-[#E5E7EB] bg-white'>
        <TouchableOpacity
          className='w-[40px] h-[40px] rounded-[20px] items-center justify-center bg-[rgba(0,0,0,0.05)]'
          onPress={() => router.back()}
        >
          <Ionicons name='arrow-back' size={24} color='#000' />
        </TouchableOpacity>
        <Text className='text-[18px] font-bold text-[#111827]'>일정 상세보기</Text>
        <View className='w-[40px]' />
      </View>

      <ScrollView
        contentContainerClassName='grow'
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
      >
        <View className='w-[100%] h-[260px] bg-secondary'>
          <InteractiveMapView
            ref={mapViewRef}
            cameraPosition={cameraPosition}
            clusterMarkers={clusterMarkers}
            options={{
              drawPath: true,
            }}
            onMarkerClick={handleMarkerClick}
          />
        </View>

        {availableDays.length > 0 ? (
          <>
            <View className='bg-white pt-[16px]'>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerClassName='flex-row px-[20px] pb-[4px]'
              >
                {availableDays.map((dayNumber) => (
                  <TouchableOpacity
                    key={dayNumber}
                    className={selectedDay === dayNumber ? 'py-[10px] px-[20px] rounded-[25px] border-primary border-[1px] mr-[12px] bg-primary' : 'py-[10px] px-[20px] rounded-[25px] border-lightgray border-[1px] mr-[12px]'}
                    onPress={() => {
                      setSelectedDay(dayNumber);
                      setSelectedItineraryId(null);
                    }}
                  >
                    <Text
                      className={selectedDay === dayNumber ? 'text-[16px] text-white font-semibold' : 'text-[16px] text-primary font-semibold'}
                    >
                      {dayNumber}일차
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            <Text className='text-[18px] font-bold text-[#111827] px-[20px] pt-[16px] pb-[12px]'>상세 일정</Text>

            {dayItineraries.length > 0 ? (
              <View className='px-[20px]'>
                {dayItineraries.map((item) => {
                  const isSelected = item.id === selectedItineraryId;
                  return (
                    <View key={item.id} className='flex-row items-start mb-[16px]'>
                      <View className='w-[64px] items-center justify-center mr-[12px]'>
                        <Text className='text-[13px] font-bold text-primary bg-[#E6E9FF] py-[6px] px-[10px] rounded-[12px]'>
                          {item.startTime.substring(0, 5)}
                        </Text>
                      </View>
                      <TouchableOpacity
                        className={`flex-1 bg-white rounded-[16px] border-[1px] p-[16px] ${isSelected ? 'border-primary' : 'border-[#E5E7EB]'}`}
                        style={{ shadowColor: '#000', shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 2, shadowOpacity: isSelected ? 0.15 : 0.05 }}
                        onPress={() => handleItemPress(item)}
                        activeOpacity={0.8}
                      >
                        <Text className='text-[16px] font-semibold text-[#111827] mb-[6px]'>
                          {item.location}
                        </Text>
                        {item.content ? (
                          <Text className='text-[14px] text-[#4B5563] leading-[20px]'>
                            {item.content}
                          </Text>
                        ) : null}
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </View>
            ) : (
              <View className='items-center justify-center py-[40px]'>
                <Ionicons name='calendar-outline' size={32} color='#9CA3AF' />
                <Text className='mt-[12px] text-[16px] text-[#9CA3AF]'>
                  선택한 일차에 등록된 일정이 없습니다.
                </Text>
              </View>
            )}
          </>
        ) : (
          <View className='items-center justify-center py-[40px]'>
            <Ionicons name='calendar-outline' size={32} color='#9CA3AF' />
            <Text className='mt-[12px] text-[16px] text-[#9CA3AF]'>등록된 일정이 없습니다.</Text>
          </View>
        )}
      </ScrollView>
    </CustomSafeAreaView>
  );
};
