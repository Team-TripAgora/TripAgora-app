import {
  InteractiveMapView,
  InteractiveMapViewRef,
} from '@/components/map/InteractiveMapView';
import { UserLocation } from '@/types/location-sharing';
import { getHaversineDistance } from '@/utils/coords';
import { Ionicons } from '@expo/vector-icons';
import { ClusterMarkerProp } from '@/components/map/types';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import React, {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useMemo,
  useRef,
} from 'react';
import {
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface LocationSharingProps {
  myLocation?: UserLocation;
  locations?: UserLocation[];
  user?: {
    _id: string | number;
  };
  onPressBack?: () => void;
}

export type LocationSharingViewRef = InteractiveMapViewRef;

const COLORS = ['blue', 'green', 'pink', 'lightblue', 'yellow', 'red'];
const COLOR_CODES = [
  '#4DB1FF',
  '#08DA76',
  '#E355A9',
  '#01C6D8',
  '#FFC801',
  '#FF4D60',
];

const LocationSharingView = forwardRef<
  LocationSharingViewRef,
  LocationSharingProps
>(({ myLocation, locations, user, onPressBack }, ref) => {
  const interactiveMapViewRef = useRef<InteractiveMapViewRef>(null);
  const insets = useSafeAreaInsets();
  const router = useRouter();

  useImperativeHandle(ref, () => ({
    animateCameraTo: (camera) => {
      interactiveMapViewRef.current?.animateCameraTo(camera);
    },
    fitPoints: (points) => {
      interactiveMapViewRef.current?.fitPoints(points);
    },
  }));

  const handlePressBack = () => {
    onPressBack?.();
    router.back();
  };

  const clusterMarkers = useMemo(() => {
    if (!locations || locations.length < 1) {
      return [];
    }

    // 실제 위치가 있는 것만 마커로 표시
    return locations
      .filter((loc) => loc.latitude !== 0 && loc.longitude !== 0)
      .map((loc, index) => {
        return {
          identifier: String(loc.userId),
          latitude: loc.latitude,
          longitude: loc.longitude,
          image: {
            httpUri: loc.profileImageUrl,
          },
          width: 40,
          height: 40,
        } as ClusterMarkerProp;
      });
  }, [locations]);

  const sortedLocations = useMemo(() => {
    if (!locations) return [];

    // 1. 거리 계산
    const locationsWithDistance = locations.map((loc) => ({
      ...loc,
      distance:
        myLocation && (loc.latitude !== 0 || loc.longitude !== 0)
          ? getHaversineDistance(myLocation, loc.latitude, loc.longitude)
          : null,
    }));

    // 2. 정렬
    locationsWithDistance.sort((a, b) => {
      // '나' 이면 맨 처음에 오게 설정
      if (a.userId === user?._id) return -1;
      if (b.userId === user?._id) return 1;

      if (a.distance !== null && b.distance === null) return -1;
      if (a.distance === null && b.distance !== null) return 1;

      if (a.distance === null && b.distance === null) return 0;

      // Sort by distance (will not be null here)
      return a.distance! - b.distance!;
    });

    return locationsWithDistance;
  }, [locations, user, myLocation]);

  const handleMemberItemPress = useCallback((location: UserLocation) => {
    // 위치가 확인되지 않은 경우 포커스하지 않음
    if (location.latitude === 0 && location.longitude === 0) {
      return;
    }

    interactiveMapViewRef.current?.animateCameraTo({
      latitude: location.latitude,
      longitude: location.longitude,
      zoom: 16,
    });
  }, []);

  return (
    <View className='flex-1 bg-white'>
      {/* 상단 바 */}
      <View className='flex-row items-center justify-between px-[20px] pb-[12px] border-b-[1px] border-b-[#E5E7EB] bg-white' style={{ paddingTop: insets.top - 8 }}>
        <TouchableOpacity className='w-[40px] h-[40px] rounded-[20px] items-center justify-center' onPress={handlePressBack}>
          <Ionicons name='arrow-back' size={24} color='#000' />
        </TouchableOpacity>
        <Text className='flex-1 text-[18px] font-bold text-[#111827] text-center mx-[12px]'>일행 위치 확인</Text>
        <View className='w-[40px]' />
      </View>

      <ScrollView
        contentContainerClassName='pt-0 pb-[20px]'
        showsVerticalScrollIndicator={false}
      >
        <View className='w-[100%] h-[317px] bg-[#F3F4F6] mb-[12px]'>
          <InteractiveMapView
            ref={interactiveMapViewRef}
            cameraPosition={{
              latitude: 37.5665,
              longitude: 126.978,
              zoom: 10,
            }}
            clusterMarkers={clusterMarkers}
          />
        </View>

        <View className='flex-row items-center px-[20px] py-[12px] mb-[8px] bg-[#F9FAFB] rounded-[8px] mx-[20px]'>
          <Ionicons
            name='information-circle-outline'
            size={16}
            color='#6B7280'
          />
          <Text className='text-[13px] text-[#6B7280] ml-[6px] flex-1 leading-[18px]'>
            위치 정보는 사용자가 이 화면을 열 때만 갱신됩니다.
          </Text>
        </View>

        <View className='px-[20px]'>
          {sortedLocations.map((loc, index) => {
            const colorCode = COLOR_CODES[index % COLOR_CODES.length];
            const hasValidLocation = loc.latitude !== 0 || loc.longitude !== 0;
            return (
              <TouchableOpacity
                className='flex-row items-center py-[12px] px-[16px] mb-[8px] bg-white rounded-[12px] border-[1px] border-[#E5E7EB]'
                key={loc.userId}
                onPress={() => handleMemberItemPress(loc)}
                activeOpacity={hasValidLocation ? 0.7 : 1}
                disabled={!hasValidLocation}
              >
                <View className='relative mr-[12px]'>
                  {loc.profileImageUrl ? (
                    <Image
                      source={{ uri: loc.profileImageUrl }}
                      style={{ width: 40, height: 40, borderRadius: 20 }}
                      contentFit='cover'
                    />
                  ) : (
                    <View className='w-[40px] h-[40px] rounded-[20px] bg-[#F3F4F6] items-center justify-center'>
                      <Ionicons
                        name='person-outline'
                        size={20}
                        color='#9CA3AF'
                      />
                    </View>
                  )}
                  <View
                    className='absolute bottom-[-2px] right-[-2px] w-[14px] h-[14px] rounded-[7px] border-[2px] border-white' style={{ backgroundColor: colorCode }}
                  />
                </View>
                <Text className='text-[16px] font-medium text-[#111827] flex-1'>{loc.nickname}</Text>
                <Text className='text-[14px] font-semibold text-[#6B7280]'>
                  {loc.userId === user?._id
                    ? myLocation
                      ? '나'
                      : '내 위치 확인 중...'
                    : loc.distance !== null
                    ? loc.distance < 1
                      ? `${Math.round(loc.distance * 1000)} m`
                      : `${loc.distance.toFixed(1)} km`
                    : '측정 불가'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
});


export default LocationSharingView;
