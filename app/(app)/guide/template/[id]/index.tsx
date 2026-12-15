import CustomKeyboardAvoidingView from '@/components/CustomKeyboardAvoidingView';
import FullScreenLoader from '@/components/ui/FullScreenLoader';
import MultipleImagePicker from '@/components/ui/MultipleImagePicker';
import { REGION_ID_TO_NAME_MAP } from '@/constants/Regions';
import { TAG_ID_TO_NAME_MAP } from '@/constants/Tags';
import { useTemplateDetails } from '@/hooks/templates/useTemplateDetails';
import {
  deleteTemplate,
  setTemplateContent,
  setTemplateImageUrls,
  setTemplateTitle,
} from '@/services/templates';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

/**
 * 특정 여행 템플릿의 모든 상세 정보를 보여주는 화면입니다.
 * 제목, 소개, 지역, 태그, 일정 등을 확인하고 각 항목의 편집 화면으로 이동하는 기능을 제공합니다.
 */
const ProductDetailScreen: React.FC = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const { id } = useLocalSearchParams<{ id: string }>();

  const {
    title,
    content,
    regionIds,
    tagIds,
    imageUrls,
    setTitle,
    setContent,
    setImageUrls,
    itineraries,
    isLoading,
    refetch,
  } = useTemplateDetails();

  // 로딩 상태 추가
  const [isSavingTitle, setIsSavingTitle] = useState(false);
  const [isSavingContent, setIsSavingContent] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isUploadingImages, setIsUploadingImages] = useState(false);

  // 이미지 뷰어 상태
  const [isImageViewerVisible, setIsImageViewerVisible] = useState(false);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);

  // 이미지 캐러셀 상태
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const screenWidth = Dimensions.get('window').width;

  // Local title and description
  const [localTitle, setLocalTitle] = useState<string>(title);
  const [localContent, setLocalContent] = useState<string>(content);

  // 초기 로딩과 새로고침을 구분하기 위한 변수
  // 데이터가 전혀 없을 때의 로딩만 전체 화면 로딩으로 간주
  const isInitialLoading = isLoading && Object.keys(itineraries).length === 0;

  const availableDays = useMemo(
    () =>
      Object.entries(itineraries)
        .filter(([, items]) => Array.isArray(items) && items.length > 0)
        .map(([day]) => Number(day))
        .sort((a, b) => a - b),
    [itineraries]
  );

  const [selectedDay, setSelectedDay] = useState<number | null>(
    availableDays.length > 0 ? availableDays[0] : null
  );

  useEffect(() => {
    setLocalTitle(title);
    setLocalContent(content);
  }, [title, content]);

  useEffect(() => {
    if (availableDays.length === 0) {
      setSelectedDay(null);
      return;
    }

    if (selectedDay === null || !availableDays.includes(selectedDay)) {
      setSelectedDay(availableDays[0]);
    }
  }, [availableDays, selectedDay]);

  // 이미지가 변경될 때 현재 인덱스 초기화
  useEffect(() => {
    if (imageUrls.length > 0) {
      setCurrentImageIndex(0);
    }
  }, [imageUrls]);

  // 스크롤 이벤트 핸들러
  const handleMomentumScrollEnd = (event: any) => {
    if (imageUrls.length <= 1) return;

    const contentOffsetX = event.nativeEvent.contentOffset.x;
    const index = Math.round(contentOffsetX / screenWidth);

    setCurrentImageIndex(index);
  };

  // 이미지 뷰어 열기
  const openImageViewer = (index: number) => {
    setSelectedImageIndex(index);
    setIsImageViewerVisible(true);
  };

  // 이미지 뷰어 닫기
  const closeImageViewer = () => {
    setIsImageViewerVisible(false);
  };

  // 이미지 뷰어 스크롤 이벤트 핸들러
  const handleImageViewerMomentumScrollEnd = (event: any) => {
    if (imageUrls.length <= 1) return;
    const contentOffsetX = event.nativeEvent.contentOffset.x;
    const index = Math.round(contentOffsetX / screenWidth);
    setSelectedImageIndex(index);
  };

  useFocusEffect(
    useCallback(() => {
      // The id check is still useful here before refetching
      if (id) {
        refetch();
      }
    }, [id, refetch])
  );

  const _id: number = +id;

  const titleInputRef = useRef<TextInput>(null);
  const [isTitleFocused, setIsTitleFocused] = useState(false);
  // 저장이 끝난 칸에 2초 동안 초록 '저장됨' 을 보여 준다 (토스트 대신 그 자리에서)
  const [savedField, setSavedField] = useState<'title' | 'content' | null>(null);
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flashSaved = (field: 'title' | 'content') => {
    if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
    setSavedField(field);
    savedTimerRef.current = setTimeout(() => setSavedField(null), 2000);
  };
  useEffect(() => () => {
    if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
  }, []);

  const showErrorToast = (error: unknown) => {
    const message =
      error instanceof Error && typeof error.message === 'string'
        ? error.message
        : '오류가 발생했습니다.';

    Toast.show({
      type: 'error',
      text1: '요청 실패',
      text2: message,
    });
  };

  const navigation = useNavigation();
  const saveOnLeaveRef = useRef<() => void>(() => {});
  saveOnLeaveRef.current = () => {
    handleEditTitle();
    handleEditContent();
  };
  useEffect(
    () =>
      navigation.addListener('beforeRemove', () => saveOnLeaveRef.current()),
    [navigation]
  );

  /**
   * 템플릿 제목의 편집 모드를 토글하고, 편집 완료 시 서버에 변경사항을 저장합니다.
   */
  const handleEditTitle = async () => {
    if (isSavingTitle || localTitle === title) {
      return;
    }
    if (!localTitle.trim()) {
      setLocalTitle(title);
      return;
    }

    setIsSavingTitle(true);
    try {
      await setTemplateTitle(_id, localTitle);
      setTitle(localTitle);
      flashSaved('title');
    } catch (error) {
      console.error(error);
      showErrorToast(error);
    } finally {
      setIsSavingTitle(false);
    }
  };

  /**
   * 템플릿 소개 내용의 편집 모드를 토글하고, 편집 완료 시 서버에 변경사항을 저장합니다.
   */
  const handleEditContent = async () => {
    if (isSavingContent || localContent === content) {
      return;
    }

    setIsSavingContent(true);
    try {
      await setTemplateContent(_id, localContent);
      setContent(localContent);
      flashSaved('content');
    } catch (error) {
      console.error(error);
      showErrorToast(error);
    } finally {
      setIsSavingContent(false);
    }
  };

  // Location and Tags will navigate to separate edit screens; no local edit state needed

  /**
   * 현재 템플릿을 삭제할지 확인하는 경고창을 띄우고, 확인 시 삭제 API를 호출합니다.
   */
  const handleDeleteTemplate = () => {
    Alert.alert(
      '여행 계획 삭제',
      '정말 여행 계획을 삭제하시겠습니까? \n삭제 후엔 복구할 수 없습니다.',
      [
        {
          text: '취소',
          style: 'cancel',
        },
        {
          text: '삭제',
          style: 'destructive',
          onPress: async () => {
            setIsDeleting(true);
            try {
              await deleteTemplate(_id);
              router.back();
            } catch (error) {
              console.error(error);
              showErrorToast(error);
            } finally {
              setIsDeleting(false);
            }
          },
        },
      ]
    );
  };

  const handleSetImages = useCallback(
    async (uris: string[]) => {
      setIsUploadingImages(true);
      try {
        const newImageUrls = await setTemplateImageUrls(_id, uris);
        if (newImageUrls) {
          setImageUrls(newImageUrls);
          console.log(newImageUrls);
          Toast.show({
            type: 'success',
            text1: '이미지가 업로드되었습니다.',
          });
        }
      } catch (error) {
        console.error(error);
        showErrorToast(error);
      } finally {
        setIsUploadingImages(false);
      }
    },
    [_id, setImageUrls]
  );

  const handleOpenCoverImageEditor = useCallback(async () => {
    if (Platform.OS !== 'web') {
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        alert('Sorry, we need camera roll permissions to make this work!');
        return;
      }
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 1,
    });

    if (!result.canceled) {
      const uris = result.assets.map((asset) => asset.uri);
      await handleSetImages(uris);
    } else {
      await handleSetImages([]);
    }
  }, [handleSetImages]);

  if (isInitialLoading) {
    return <FullScreenLoader />;
  }

  return (
    <>
      <CustomKeyboardAvoidingView>
        <View className='flex-1 bg-white'>
          <ScrollView
            contentContainerClassName='pb-[120px]'
            refreshControl={
              <RefreshControl refreshing={isLoading} onRefresh={refetch} />
            }
          >
            <View className='w-[100%] h-[280px] bg-secondary'>
              {/* 배경 이미지 캐러셀 */}
              {imageUrls.length > 0 ? (
                <>
                  <ScrollView
                    horizontal
                    pagingEnabled
                    showsHorizontalScrollIndicator={false}
                    onMomentumScrollEnd={handleMomentumScrollEnd}
                    className='w-[100%] h-[100%]'
                    decelerationRate='fast'
                    bounces={false}
                  >
                    {imageUrls.map((imageUrl, index) => (
                      <Pressable
                        key={index}
                        className='h-[100%]'
                        style={{ width: screenWidth }}
                        onPress={handleOpenCoverImageEditor}
                      >
                        <Image
                          source={{ uri: imageUrl }}
                          style={{ width: screenWidth, height: '100%' }}
                        />
                      </Pressable>
                    ))}
                  </ScrollView>

                </>
              ) : (
                <Pressable
                  className='w-[100%] h-[100%] items-center justify-center bg-[#F3F4F6]'
                  onPress={handleOpenCoverImageEditor}
                >
                  <Ionicons name='image-outline' size={32} color='#9CA3AF' />
                  <Text className='mt-[6px] text-[13px] text-[#9CA3AF]'>눌러서 대표 이미지 추가</Text>
                </Pressable>
              )}

              {/* 페이지 인디케이터 */}
              {imageUrls.length > 1 && (
                <View className='absolute bottom-[16px] left-0 right-0 flex-row justify-center items-center'>
                  {imageUrls.map((_, index) => (
                    <View
                      key={index}
                      className={currentImageIndex === index ? 'w-[12px] h-[12px] rounded-[6px] bg-[rgba(255,255,255,0.9)] mx-[4px]' : 'w-[8px] h-[8px] rounded-[4px] bg-[rgba(255,255,255,0.4)] mx-[4px]'}
                    />
                  ))}
                </View>
              )}
            </View>

            <View className='px-[20px] pt-[20px]'>
              {/* 밑줄과 연필로 고칠 수 있는 칸임을 보여 준다 */}
              <View
                className={`flex-row items-center justify-between border-b-[1px] ${savedField === 'title' ? 'border-b-[#10B981]' : isTitleFocused ? 'border-b-primary' : 'border-b-gray-200'}`}
              >
                <TextInput
                  ref={titleInputRef}
                  value={localTitle}
                  onChangeText={setLocalTitle}
                  onFocus={() => setIsTitleFocused(true)}
                  onBlur={() => setIsTitleFocused(false)}
                  onEndEditing={handleEditTitle}
                  className='flex-1 text-[22px] font-bold py-[4px] px-0 text-gray-900'
                  placeholder='제목을 입력하세요'
                  placeholderTextColor='#9CA3AF'
                  editable={!isSavingTitle}
                  multiline
                  blurOnSubmit
                />
                {!isSavingTitle && (
                  !isTitleFocused && (
                    <TouchableOpacity
                      className='p-[6px]'
                      onPress={() => titleInputRef.current?.focus()}
                      accessibilityLabel='제목 고치기'
                    >
                      <Ionicons name='pencil' size={18} color='#9CA3AF' />
                    </TouchableOpacity>
                  )
                )}
              </View>
              {isSavingTitle ? (
                <Text className='text-[12px] text-gray-400 mt-[4px]'>저장 중…</Text>
              ) : savedField === 'title' ? (
                <Text className='text-[12px] text-[#10B981] mt-[4px]'>✓ 저장됨</Text>
              ) : null}
              <TouchableOpacity
                className='flex-row items-center mt-[8px] py-[4px]'
                onPress={() => router.push(`/guide/template/${id}/edit-regions`)}
              >
                <Ionicons name='location-outline' size={16} color='#6B7280' />
                <Text className='flex-1 text-[14px] ml-[4px] text-gray-500'>
                  {regionIds
                    .map((regionId) => REGION_ID_TO_NAME_MAP[regionId])
                    .join(', ') || '지역을 선택해 주세요'}
                </Text>
                <Text className='text-[13px] text-primary font-medium'>지역 편집</Text>
              </TouchableOpacity>
              <TouchableOpacity
                className='flex-row flex-wrap items-center mt-[8px]'
                onPress={() => router.push(`/guide/template/${id}/edit-tags`)}
              >
                {tagIds.map((tagId) => (
                  <View key={tagId} className='bg-gray-100 rounded-full px-[10px] py-[4px] mr-[6px] mb-[6px]'>
                    <Text className='text-[13px] text-gray-700'>
                      #{TAG_ID_TO_NAME_MAP[tagId]}
                    </Text>
                  </View>
                ))}
                <Text className='text-[13px] text-primary font-medium mb-[6px] ml-[2px]'>
                  {tagIds.length > 0 ? '관심사 편집' : '관심사를 선택해 주세요'}
                </Text>
              </TouchableOpacity>
            </View>

            <View className='h-[8px] bg-[#F3F4F6] mt-[20px]' />

            <View className='px-[20px] pt-[20px]'>
              <View className='flex-row items-center justify-between'>
                <Text
                  className='text-[17px] font-bold flex-1 mb-0 text-gray-900'
                >
                  여행 소개
                </Text>
              </View>
              <TextInput
                value={localContent}
                onChangeText={setLocalContent}
                onEndEditing={handleEditContent}
                className={`mt-[8px] min-h-[100px] bg-gray-50 rounded-[10px] p-[12px] text-[15px] text-gray-900 border-[1px] ${savedField === 'content' ? 'border-[#10B981]' : 'border-transparent'}`}
                multiline
                textAlignVertical='top'
                placeholder='여행 소개를 입력하세요'
                placeholderTextColor='#9CA3AF'
                editable={!isSavingContent}
              />
              {isSavingContent ? (
                <Text className='text-[12px] text-gray-400 mt-[6px]'>저장 중…</Text>
              ) : savedField === 'content' ? (
                <Text className='text-[12px] text-[#10B981] mt-[6px]'>✓ 저장됨</Text>
              ) : (
                <Text className='text-[12px] text-gray-400 mt-[6px]'>
                  제목과 소개는 입력을 마치면 자동으로 저장돼요
                </Text>
              )}
            </View>

            <View className='h-[8px] bg-[#F3F4F6] mt-[20px]' />

            {/* 사진 섹션 */}
            <View className='px-[20px] pt-[20px]'>
              <View className='flex-row items-center justify-between'>
                <Text
                  className='text-[17px] font-bold flex-1 mb-0 text-gray-900'
                >
                  사진
                </Text>
                <MultipleImagePicker
                  onImagesSelected={handleSetImages}
                  disabled={isUploadingImages}
                >
                  <View
                    className={`px-[4px] py-[4px] ${isUploadingImages ? 'opacity-[0.6]' : ''}`}
                  >
                    {isUploadingImages ? (
                      <View
                        className='flex-row items-center'
                      >
                        <ActivityIndicator
                          size='small'
                          color='#5B67F5'
                          className='mr-[8px]'
                        />
                        <Text className='text-primary text-[14px] font-semibold'>업로드 중...</Text>
                      </View>
                    ) : (
                      <Text className='text-primary text-[14px] font-medium'>편집</Text>
                    )}
                  </View>
                </MultipleImagePicker>
              </View>

              {/* 한 줄에 3개씩 이미지 표시 */}
              {imageUrls.length > 0 ? (
                <View className='flex-row flex-wrap mt-[16px]'>
                  {imageUrls.map((imageUrl, index) => (
                    <TouchableOpacity
                      key={index}
                      className='w-[33.33%] aspect-[1] p-[4px]'
                      onPress={() => openImageViewer(index)}
                    >
                      <Image
                        source={{ uri: imageUrl }}
                        style={{ width: '100%', height: '100%', borderRadius: 8, resizeMode: 'cover' }}
                      />
                    </TouchableOpacity>
                  ))}
                </View>
              ) : (
                <View className='items-center justify-center py-[28px] bg-[#F9FAFB] rounded-[12px] mt-[12px]'>
                  <Ionicons name='images-outline' size={32} color='#9CA3AF' />
                  <Text className='mt-[6px] text-[13px] text-[#9CA3AF]'>사진을 추가해 보세요</Text>
                </View>
              )}
            </View>

            <View className='h-[8px] bg-[#F3F4F6] mt-[20px]' />

            <View className='px-[20px] pt-[20px]'>
              <View className='flex-row items-center justify-between'>
                <Text
                  className='text-[17px] font-bold flex-1 mb-0 text-gray-900'
                >
                  일정
                </Text>
                <TouchableOpacity
                  className='px-[4px] py-[4px]'
                  onPress={() =>
                    router.push(`/guide/template/${id}/edit-itineraries`)
                  }
                >
                  <Text className='text-primary text-[14px] font-medium'>편집</Text>
                </TouchableOpacity>
              </View>
            </View>

            {availableDays.length === 0 ? (
              <View className='items-center justify-center py-[48px] px-[24px] gap-[8px]'>
                <Ionicons
                  name='calendar-clear-outline'
                  size={40}
                  color='#9CA3AF'
                />
                <Text className='text-[16px] font-semibold text-[#4B5563]'>
                  등록된 일정이 없어요
                </Text>
                <Text className='text-[14px] text-[#9CA3AF] text-center'>
                  편집 버튼을 눌러 일정을 추가해보세요.
                </Text>
              </View>
            ) : (
              <>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerClassName='flex-row py-[10px] bg-white px-[20px]'
                >
                  {availableDays.map((dayNumber) => (
                    <TouchableOpacity
                      key={dayNumber}
                      className={selectedDay === dayNumber ? 'py-[6px] px-[14px] rounded-full border-primary border-[1px] mx-[5px] bg-primary' : 'py-[6px] px-[14px] rounded-full border-lightgray border-[1px] mx-[5px]'}
                      onPress={() => setSelectedDay(dayNumber)}
                    >
                      <Text
                        className={selectedDay === dayNumber ? 'text-[14px] text-white font-medium' : 'text-[14px] text-gray-700'}
                      >
                        {dayNumber}일차
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                <View className='px-[20px] pt-0'>
                  {(selectedDay !== null ? itineraries[selectedDay] || [] : [])
                    .sort((a, b) => a.startTime.localeCompare(b.startTime))
                    .map((item) => (
                      <View key={item.id} className='flex-row items-start py-[12px]'>
                        <View className='w-[70px]'>
                          <Text className='text-[14px] text-primary font-bold'>
                            {item.startTime.substring(0, 5)}
                          </Text>
                        </View>
                        <View className='flex-1'>
                          <Text className='text-[16px] font-semibold mb-[4px]'>
                            {item.location}
                          </Text>
                          {item.content ? (
                            <Text className='text-[14px] text-[#444] leading-[20px]'>
                              {item.content}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                    ))}
                </View>
              </>
            )}

            <View className='h-[40px]' />
          </ScrollView>

          {/* Fixed top action bar */}
          <View className='absolute top-[50px] left-[20px] right-[20px] flex-row items-center justify-between' style={{ top: insets.top + 10 }}>
            <TouchableOpacity
              className='w-[40px] h-[40px] rounded-[20px] bg-[rgba(255,255,255,0.9)] items-center justify-center'
              onPress={() => router.back()}
            >
              <Ionicons name='arrow-back' size={24} color='#000' />
            </TouchableOpacity>
            {/** 공유 및 찜 버튼은 여행자 쪽에서 세션을 볼 때 있어야 하는 아이콘입니다.
             * 여행자 쪽에서 보는 양식을 참고하기 위해 추가해 둔 것으로, 이후 여행자 쪽 화면으로 옮길 예정입니다.
             */}
            {/* <View className='flex-row items-center gap-[8px]'>
          <TouchableOpacity className='w-[36px] h-[36px] rounded-[18px] bg-[rgba(255,255,255,0.9)] items-center justify-center ml-[8px]'>
            <Ionicons name='share-outline' size={20} color='#000' />
          </TouchableOpacity>
          <TouchableOpacity className='w-[36px] h-[36px] rounded-[18px] bg-[rgba(255,255,255,0.9)] items-center justify-center ml-[8px]'>
            <Ionicons name='heart-outline' size={20} color='#000' />
          </TouchableOpacity>
        </View> */}

            {/* 삭제 버튼 */}
            <View className='flex-row items-center gap-[8px]'>
              <TouchableOpacity
                className={`w-[36px] h-[36px] rounded-[18px] bg-[rgba(255,255,255,0.9)] items-center justify-center ml-[8px] ${isDeleting ? 'opacity-[0.5]' : ''}`}
                onPress={handleDeleteTemplate}
                disabled={isDeleting}
              >
                {isDeleting ? (
                  <ActivityIndicator size='small' color='#FF3B30' />
                ) : (
                  <Ionicons name='trash-outline' size={20} color='#374151' />
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* 이미지 뷰어 모달 */}
          <Modal
            visible={isImageViewerVisible}
            transparent={true}
            animationType='fade'
            onRequestClose={closeImageViewer}
          >
            <View className='flex-1 bg-[rgba(0,0,0,0.9)] justify-center items-center'>
              <TouchableOpacity
                className='absolute top-[50px] right-[20px] z-[10] w-[44px] h-[44px] rounded-[22px] bg-[rgba(0,0,0,0.5)] items-center justify-center'
                onPress={closeImageViewer}
              >
                <Ionicons name='close' size={30} color='#fff' />
              </TouchableOpacity>

              <ScrollView
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                contentOffset={{ x: selectedImageIndex * screenWidth, y: 0 }}
                className='flex-1 w-[100%]'
                onMomentumScrollEnd={handleImageViewerMomentumScrollEnd}
              >
                {imageUrls.map((imageUrl, index) => (
                  <View
                    key={index}
                    className='h-[100%] justify-center items-center'
                    style={{ width: screenWidth }}
                  >
                    <Image
                      source={{ uri: imageUrl }}
                      style={{ width: screenWidth, height: '100%' }}
                      contentFit='contain'
                    />
                  </View>
                ))}
              </ScrollView>

              {/* 이미지 인덱스 표시 */}
              {imageUrls.length > 1 && (
                <View className='absolute bottom-[50px] left-0 right-0 items-center'>
                  <Text className='text-white text-[16px] bg-[rgba(0,0,0,0.5)] px-[12px] py-[6px] rounded-[16px]'>
                    {selectedImageIndex + 1} / {imageUrls.length}
                  </Text>
                </View>
              )}
            </View>
          </Modal>
        </View>
      </CustomKeyboardAvoidingView>

      {/* 하단 버튼 - KeyboardAvoidingView 밖에 배치하여 키보드가 올라와도 고정 */}
      <View
        className='absolute bottom-0 left-0 right-0 px-5 py-3 bg-white border-t border-[#E5E7EB] flex-row items-center'
      >
        <TouchableOpacity
          className='h-[52px] rounded-xl items-center justify-center flex-row flex-1 bg-primary'
          onPress={() => router.push(`/guide/template/${id}/start-recruitment`)}
        >
          <Text className='text-white text-[16px] font-semibold'>
            이 계획으로 모집 시작하기
          </Text>
        </TouchableOpacity>
      </View>
    </>
  );
};


export default ProductDetailScreen;
