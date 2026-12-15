import CustomSafeAreaView from '@/components/CustomSafeAreaView';
import TabHeader from '@/components/common/TabHeader';
import InterestTag from '@/components/InterestTag';
import SearchWithAutoComplete from '@/components/search-bar/SearchWithAutoComplete';
import TravelerProductList from '@/components/traveler/explore/TravelerProductList';
import { REGION_DATA, REGION_ID_TO_NAME_MAP } from '@/constants/Regions';
import { INTEREST_TAGS } from '@/constants/Tags';
import { usePaginatedList } from '@/hooks/usePaginatedList';
import { searchSessions } from '@/services/sessions';
import { SessionInfo } from '@/types/sessions';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  SafeAreaView,
} from 'react-native-safe-area-context';

const TravelerExploreScreen: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [submittedQuery, setSubmittedQuery] = useState<string>('');

  // 필터 상태
  const [searchStartDate, setSearchStartDate] = useState<Date | undefined>(
    undefined
  );
  const [searchEndDate, setSearchEndDate] = useState<Date | undefined>(
    undefined
  );
  const [selectedRegionIds, setSelectedRegionIds] = useState<number[]>([]);
  const [selectedTagIds, setSelectedTagIds] = useState<number[]>([]);

  // 모달 상태
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showRegionModal, setShowRegionModal] = useState(false);
  const [showTagModal, setShowTagModal] = useState(false);
  const [datePickerMode, setDatePickerMode] = useState<'start' | 'end'>(
    'start'
  );

  // 날짜를 yyyy-MM-dd 형식으로 변환 (API용)
  const formatDateForAPI = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // 날짜를 UI 표시용 형식으로 변환 (예: 1월 1일)
  const formatDateForDisplay = (date: Date): string => {
    const month = date.getMonth() + 1;
    const day = date.getDate();
    return `${month}월 ${day}일`;
  };

  // 검색어·필터가 바뀌면 fetcher 가 바뀌고, 그때 첫 페이지부터 다시 불러온다
  const fetcher = useCallback(
    async (page: number) => {
      const response = await searchSessions(
        submittedQuery.trim() || undefined,
        searchStartDate ? formatDateForAPI(searchStartDate) : undefined,
        searchEndDate ? formatDateForAPI(searchEndDate) : undefined,
        selectedRegionIds.length > 0 ? selectedRegionIds : undefined,
        selectedTagIds.length > 0 ? selectedTagIds : undefined,
        page
      );
      return response ? { data: response.trips, hasNext: response.hasNext } : null;
    },
    [submittedQuery, searchStartDate, searchEndDate, selectedRegionIds, selectedTagIds]
  );
  const { items: sessions, isLoading, error, loadMore, refetch } =
    usePaginatedList<SessionInfo, []>(fetcher);

  useEffect(() => {
    refetch();
  }, [refetch]);

  // 세션 데이터를 Product 형태로 변환
  const products = useMemo(() => {
    return sessions.map((session) => ({
      id: session.tripId.toString(),
      title: session.title,
      date: `${session.startDate} - ${session.endDate}`,
      participants: `${session.currentParticipants}/${session.maxParticipants}명`,
      location:
        session.regionIds && session.regionIds.length > 0
          ? session.regionIds
              .map((id) => REGION_ID_TO_NAME_MAP[id])
              .filter(Boolean)
              .join(', ')
          : '',
      guide: '가이드',
      rating: '-' as const,
      imageUrl: session.firstImageUrl,
    }));
  }, [sessions]);

  const handleFetchSuggestions = async (query: string) => {
    return [];
  };

  const handleSearch = (query: string) => {
    setSubmittedQuery(query);
  };

  const handleQueryChange = (query: string) => {
    setSearchQuery(query);
    if (query.trim() === '' && submittedQuery.trim() !== '') {
      setSubmittedQuery('');
    }
  };

  // 날짜 선택 핸들러
  const handleDateChange = (
    event: { type: string },
    selectedDate?: Date,
    mode: 'start' | 'end' = datePickerMode
  ) => {
    // Android에서 취소 버튼을 누른 경우
    if (Platform.OS === 'android') {
      if (event.type === 'dismissed') {
        setShowDatePicker(false);
        return;
      }
      setShowDatePicker(false);
    }

    // 선택된 날짜가 있고, 취소가 아닌 경우에만 날짜 설정
    if (selectedDate && event.type !== 'dismissed') {
      if (mode === 'start') {
        setSearchStartDate(selectedDate);
        // 시작일이 종료일보다 나중이면 종료일도 초기화
        if (searchEndDate && selectedDate > searchEndDate) {
          setSearchEndDate(undefined);
        }
      } else {
        // 종료일은 시작일보다 이전이면 안 됨
        if (searchStartDate && selectedDate < searchStartDate) {
          return;
        }
        setSearchEndDate(selectedDate);
      }
    }

    // iOS는 spinner 방식이므로 계속 표시
    if (Platform.OS === 'ios') {
      setShowDatePicker(true);
    }
  };

  const openDatePicker = (mode: 'start' | 'end') => {
    setDatePickerMode(mode);
    setShowDatePicker(true);
  };

  // 지역 선택 핸들러
  const toggleRegion = (regionId: number) => {
    setSelectedRegionIds((prev) =>
      prev.includes(regionId)
        ? prev.filter((id) => id !== regionId)
        : [...prev, regionId]
    );
  };

  const clearRegions = () => {
    setSelectedRegionIds([]);
  };

  // 태그 선택 핸들러 - 최대 5개까지 선택 가능
  const toggleTag = (tagId: number) => {
    setSelectedTagIds((prev) => {
      if (prev.includes(tagId)) {
        return prev.filter((id) => id !== tagId);
      } else {
        // 최대 5개까지만 선택 가능
        if (prev.length >= 5) {
          return prev;
        }
        return [...prev, tagId];
      }
    });
  };

  const clearTags = () => {
    setSelectedTagIds([]);
  };

  // 상위 지역 목록
  const parentRegions = useMemo(() => Object.keys(REGION_DATA), []);
  const [selectedParentRegion, setSelectedParentRegion] = useState<string>(
    () => parentRegions[0] || ''
  );

  // 선택된 상위 지역의 하위 지역 목록
  const childRegions = useMemo(() => {
    return selectedParentRegion ? REGION_DATA[selectedParentRegion] : [];
  }, [selectedParentRegion]);

  return (
    <CustomSafeAreaView style={{ backgroundColor: '#F9FAFB' }}>
      <View className='flex-1 relative'>
        <TabHeader title='여행 찾기' />
        <SearchWithAutoComplete
          query={searchQuery}
          onQueryChange={handleQueryChange}
          fetchSuggestions={handleFetchSuggestions}
          onSearch={handleSearch}
          placeholder='여행을 검색해보세요!'
        />

        {/* 필터: 한 줄 칩 */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerClassName='px-5 pb-3 gap-2'
          className='grow-0'
        >
          <FilterChip
            icon='calendar-outline'
            label={searchStartDate ? `${formatDateForDisplay(searchStartDate)}부터` : '시작일'}
            active={!!searchStartDate}
            onPress={() => openDatePicker('start')}
            onClear={() => setSearchStartDate(undefined)}
          />
          <FilterChip
            icon='calendar-outline'
            label={searchEndDate ? `${formatDateForDisplay(searchEndDate)}까지` : '종료일'}
            active={!!searchEndDate}
            onPress={() => openDatePicker('end')}
            onClear={() => setSearchEndDate(undefined)}
          />
          <FilterChip
            icon='location-outline'
            label={selectedRegionIds.length > 0 ? `지역 ${selectedRegionIds.length}` : '지역'}
            active={selectedRegionIds.length > 0}
            onPress={() => setShowRegionModal(true)}
          />
          <FilterChip
            icon='pricetag-outline'
            label={selectedTagIds.length > 0 ? `관심사 ${selectedTagIds.length}` : '관심사'}
            active={selectedTagIds.length > 0}
            onPress={() => setShowTagModal(true)}
          />
        </ScrollView>

        {/* 날짜 선택 모달 */}
        {showDatePicker && (
          <DateTimePicker
            value={
              datePickerMode === 'start' && searchStartDate
                ? searchStartDate
                : datePickerMode === 'end' && searchEndDate
                ? searchEndDate
                : new Date()
            }
            mode='date'
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            onChange={(event, date) =>
              handleDateChange(event, date, datePickerMode)
            }
            minimumDate={
              datePickerMode === 'end' && searchStartDate
                ? searchStartDate
                : new Date()
            }
          />
        )}

        {/* 지역 선택 모달 */}
        <Modal
          visible={showRegionModal}
          animationType='slide'
          transparent={true}
          onRequestClose={() => setShowRegionModal(false)}
        >
          <View className='flex-1 bg-black/50 justify-end'>
            <SafeAreaView
              edges={['bottom']}
              className='bg-white rounded-t-3xl'
              style={{ maxHeight: '80%', height: '80%' }}
            >
              <View className='flex-row justify-between items-center p-5 border-b border-gray-200'>
                <Text className='text-xl font-bold'>지역 선택</Text>
                <View className='flex-row'>
                  {selectedRegionIds.length > 0 && (
                    <TouchableOpacity onPress={clearRegions} className='mr-4'>
                      <Text className='text-primary text-base'>초기화</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity onPress={() => setShowRegionModal(false)}>
                    <Ionicons name='close' size={24} color='#111827' />
                  </TouchableOpacity>
                </View>
              </View>

              {/* 선택된 지역 표시 */}
              {selectedRegionIds.length > 0 && (
                <View className='flex-row flex-wrap px-5 py-3 gap-2 border-b border-gray-200'>
                  {selectedRegionIds.map((regionId) => {
                    const regionName = REGION_ID_TO_NAME_MAP[regionId];
                    return (
                      <View
                        key={regionId}
                        className='flex-row items-center px-3 py-1 rounded-full bg-primary/20'
                      >
                        <Text className='text-primary text-sm mr-1'>
                          {regionName}
                        </Text>
                        <TouchableOpacity
                          onPress={() => toggleRegion(regionId)}
                        >
                          <Ionicons
                            name='close-circle'
                            size={16}
                            color='#5B67F5'
                          />
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                </View>
              )}

              {/* 지역 선택 영역 */}
              <View className='flex-row flex-1 min-h-0'>
                {/* 상위 지역 목록 */}
                <ScrollView
                  className='border-r border-gray-200 w-[33.333%]'
                >
                  <View className='py-2'>
                    {parentRegions.map((parent) => {
                      const isActive = parent === selectedParentRegion;
                      return (
                        <TouchableOpacity
                          key={parent}
                          className={`px-4 py-3 ${
                            isActive ? 'bg-primary/10' : 'bg-white'
                          }`}
                          onPress={() => setSelectedParentRegion(parent)}
                        >
                          <Text
                            className={`text-sm ${
                              isActive
                                ? 'text-primary font-semibold'
                                : 'text-gray-700'
                            }`}
                          >
                            {parent.length > 2 ? parent.slice(0, -2) : parent}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </ScrollView>

                {/* 하위 지역 목록 */}
                <ScrollView className='w-[66.667%]'>
                  <View className='py-2'>
                    {childRegions.map((region) => {
                      const isSelected = selectedRegionIds.includes(region.id);
                      return (
                        <TouchableOpacity
                          key={region.id}
                          className={`px-5 py-3 ${
                            isSelected ? 'bg-primary/10' : 'bg-white'
                          }`}
                          onPress={() => toggleRegion(region.id)}
                        >
                          <Text
                            className={`text-sm ${
                              isSelected
                                ? 'text-primary font-semibold'
                                : 'text-gray-700'
                            }`}
                          >
                            {region.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </ScrollView>
              </View>
            </SafeAreaView>
          </View>
        </Modal>

        {/* 태그 선택 모달 */}
        <Modal
          visible={showTagModal}
          animationType='slide'
          transparent={true}
          onRequestClose={() => setShowTagModal(false)}
        >
          <View className='flex-1 bg-black/50 justify-end'>
            <SafeAreaView
              edges={['bottom']}
              className='bg-gray-50 rounded-t-3xl max-h-[80%]'
            >
              <View className='flex-row justify-between items-center p-5 border-b border-gray-200'>
                <View>
                  <Text className='text-xl font-bold'>관심사 선택</Text>
                  <Text className='text-xs text-gray-500 mt-1'>
                    최대 5개까지 선택 가능 ({selectedTagIds.length}/5)
                  </Text>
                </View>
                <View className='flex-row'>
                  {selectedTagIds.length > 0 && (
                    <TouchableOpacity onPress={clearTags} className='mr-4'>
                      <Text className='text-primary text-base'>초기화</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity onPress={() => setShowTagModal(false)}>
                    <Ionicons name='close' size={24} color='#111827' />
                  </TouchableOpacity>
                </View>
              </View>
              <ScrollView className='p-5'>
                <View className='flex-row flex-wrap'>
                  {INTEREST_TAGS.map((tag) => (
                    <InterestTag
                      key={tag.id}
                      tag={tag.name}
                      isSelected={selectedTagIds.includes(tag.id)}
                      onPress={() => toggleTag(tag.id)}
                    />
                  ))}
                </View>
              </ScrollView>
            </SafeAreaView>
          </View>
        </Modal>

        <View className='flex-1 px-5'>
          {error ? (
            <View className='flex-1 items-center justify-center py-20'>
              <Ionicons name='alert-circle-outline' size={48} color='#EF4444' />
              <Text className='text-red-500 text-lg mt-4'>
                세션 목록을 불러오는데 실패했습니다.
              </Text>
              <TouchableOpacity
                className='mt-4 px-6 py-3 bg-primary rounded-lg'
                onPress={refetch}
              >
                <Text className='text-white font-semibold'>다시 시도</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TravelerProductList
              products={products}
              onEndReached={loadMore}
              refreshControl={
                <RefreshControl
                  refreshing={isLoading && sessions.length === 0}
                  onRefresh={refetch}
                  colors={['#5B67F5']}
                  tintColor='#5B67F5'
                />
              }
              ListEmptyComponent={
                !isLoading ? (
                  <View className='flex-1 items-center justify-center py-20'>
                    <Ionicons name='search-outline' size={48} color='#9CA3AF' />
                    <Text className='text-gray-500 text-lg mt-4'>
                      {submittedQuery.trim() ||
                      searchStartDate ||
                      searchEndDate ||
                      selectedRegionIds.length > 0 ||
                      selectedTagIds.length > 0
                        ? '검색 결과가 없습니다.'
                        : '모집 중인 여행이 없습니다.'}
                    </Text>
                    {!submittedQuery.trim() &&
                      !searchStartDate &&
                      !searchEndDate &&
                      selectedRegionIds.length === 0 &&
                      selectedTagIds.length === 0 && (
                        <Text className='text-gray-400 text-sm mt-2'>
                          다른 조건으로 검색해보세요!
                        </Text>
                      )}
                  </View>
                ) : null
              }
              ListFooterComponent={
                isLoading && sessions.length > 0 ? (
                  <View className='py-4 items-center'>
                    <ActivityIndicator size='small' color='#5B67F5' />
                    <Text className='text-gray-500 text-sm mt-2'>
                      더 많은 여행을 불러오는 중...
                    </Text>
                  </View>
                ) : undefined
              }
              contentContainerStyle={{ paddingBottom: 24 }}
            />
          )}
        </View>
      </View>
    </CustomSafeAreaView>
  );
};

const FilterChip: React.FC<{
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  active: boolean;
  onPress: () => void;
  onClear?: () => void;
}> = ({ icon, label, active, onPress, onClear }) => (
  <TouchableOpacity
    className={`flex-row items-center h-[34px] px-3 rounded-full border ${
      active ? 'border-primary bg-[#EEF0FF]' : 'border-gray-200 bg-white'
    }`}
    onPress={onPress}
    activeOpacity={0.7}
  >
    <Ionicons name={icon} size={15} color={active ? '#5B67F5' : '#6B7280'} />
    <Text className={`text-[13px] ml-1 ${active ? 'text-primary font-medium' : 'text-gray-700'}`}>
      {label}
    </Text>
    {active && onClear && (
      <TouchableOpacity onPress={onClear} hitSlop={8} className='ml-1'>
        <Ionicons name='close-circle' size={15} color='#5B67F5' />
      </TouchableOpacity>
    )}
  </TouchableOpacity>
);

export default TravelerExploreScreen;
