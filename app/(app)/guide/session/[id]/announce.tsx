import CustomKeyboardAvoidingView from '@/components/CustomKeyboardAvoidingView';
import CustomSafeAreaView from '@/components/CustomSafeAreaView';
import {
  createNotice,
  deleteNotice,
  getNoticeDetail,
  getNoticeList,
  updateNotice,
} from '@/services/notices';
import { NoticeInfo } from '@/types/notices';
import { Ionicons } from '@expo/vector-icons';
import { usePaginatedList } from '@/hooks/usePaginatedList';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

interface AnnounceScreenProps {
  userType?: 'guide' | 'traveler';
}

/**
 * 일행에게 공지를 발송하고 이전 공지 목록을 보여주는 화면입니다.
 * 가이드가 세션 참여자들에게 공지사항을 전달할 수 있습니다.
 * userType이 traveler인 경우 공지 작성 및 수정/삭제 기능이 숨겨집니다.
 */
const AnnounceScreen: React.FC<AnnounceScreenProps> = ({
  userType = 'guide',
}) => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id, roomId } = useLocalSearchParams<{
    id: string;
    roomId?: string;
  }>();
  const isTraveler = userType === 'traveler';

  // roomId가 쿼리 파라미터로 전달된 경우 사용, 없으면 id(sessionId)를 사용 (하위 호환성)
  const effectiveRoomId = roomId
    ? parseInt(roomId)
    : id
    ? parseInt(id)
    : undefined;

  const [announcementTitle, setAnnouncementTitle] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [expandedNoticeId, setExpandedNoticeId] = useState<number | null>(null);
  const [noticeDetails, setNoticeDetails] = useState<Record<number, string>>(
    {}
  );
  const [loadingDetails, setLoadingDetails] = useState<Set<number>>(new Set());
  const [editingNoticeId, setEditingNoticeId] = useState<number | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // 공지 목록 조회 (10개씩, 아래 '이전 공지 더보기' 로 이어서 불러옴)
  const noticeFetcher = useCallback(
    async (page: number) => {
      if (!effectiveRoomId) return null;
      const data = await getNoticeList(effectiveRoomId, page);
      if (!data) return null;
      return {
        data: data.notices,
        hasNext: data.currentPage + 1 < data.totalPages,
      };
    },
    [effectiveRoomId]
  );
  const {
    items: notices,
    isLoading: isListLoading,
    isLoaded,
    error: listError,
    hasNextPage,
    loadMore,
    refetch: fetchNotices,
  } = usePaginatedList<NoticeInfo, []>(noticeFetcher);
  const isLoading = !isLoaded || (isListLoading && notices.length === 0);
  const error = listError ? '공지 목록을 불러오는데 실패했습니다.' : null;

  useEffect(() => {
    fetchNotices();
  }, [fetchNotices]);

  // 공지 상세 조회
  const fetchNoticeDetail = useCallback(
    async (noticeId: number) => {
      if (!effectiveRoomId || noticeDetails[noticeId]) return; // 이미 로드된 경우 스킵

      try {
        setLoadingDetails((prev) => new Set(prev).add(noticeId));
        const data = await getNoticeDetail(effectiveRoomId, noticeId);
        setNoticeDetails((prev) => ({
          ...prev,
          [noticeId]: data?.content || '',
        }));
      } catch (err) {
        console.error('공지 상세 조회 에러:', err);
        Toast.show({
          type: 'error',
          text1: '공지 상세 조회 실패',
          text2: '다시 시도해주세요.',
        });
      } finally {
        setLoadingDetails((prev) => {
          const newSet = new Set(prev);
          newSet.delete(noticeId);
          return newSet;
        });
      }
    },
    [effectiveRoomId, noticeDetails]
  );

  // 공지 항목 토글
  const toggleNotice = useCallback(
    (noticeId: number) => {
      if (expandedNoticeId === noticeId) {
        setExpandedNoticeId(null);
      } else {
        setExpandedNoticeId(noticeId);
        fetchNoticeDetail(noticeId);
      }
    },
    [expandedNoticeId, fetchNoticeDetail]
  );

  // 공지 발송 처리
  const handleSendAnnouncement = async () => {
    if (!announcementTitle.trim()) {
      Toast.show({
        type: 'error',
        text1: '공지 제목을 입력해주세요',
      });
      return;
    }

    if (!announcement.trim()) {
      Toast.show({
        type: 'error',
        text1: '공지 내용을 입력해주세요',
      });
      return;
    }

    if (!id) {
      Toast.show({
        type: 'error',
        text1: '여행 정보를 찾을 수 없습니다',
      });
      return;
    }

    // 수정 모드인 경우
    if (editingNoticeId) {
      Alert.alert('공지 수정', '공지를 수정하시겠습니까?', [
        {
          text: '취소',
          style: 'cancel',
        },
        {
          text: '수정',
          onPress: async () => {
            try {
              setIsUpdating(true);

              if (!effectiveRoomId) return;
              await updateNotice(
                effectiveRoomId,
                editingNoticeId,
                announcementTitle.trim(),
                announcement.trim()
              );

              // 공지 수정 후 목록 새로고침
              await fetchNotices();
              setAnnouncementTitle('');
              setAnnouncement('');
              setEditingNoticeId(null);

              Toast.show({
                type: 'success',
                text1: '공지가 수정되었습니다',
              });
            } catch (error) {
              console.error('공지 수정 에러:', error);
              Toast.show({
                type: 'error',
                text1: '공지 수정 실패',
                text2: '다시 시도해주세요.',
              });
            } finally {
              setIsUpdating(false);
            }
          },
        },
      ]);
      return;
    }

    // 새 공지 작성
    Alert.alert('공지 발송', '일행에게 공지를 발송하시겠습니까?', [
      {
        text: '취소',
        style: 'cancel',
      },
      {
        text: '발송',
        onPress: async () => {
          try {
            setIsSubmitting(true);

            // 공지 작성 API 호출
            if (!effectiveRoomId) return;
            const result = await createNotice(
              effectiveRoomId,
              announcementTitle.trim(),
              announcement.trim()
            );

            if (result) {
              // 공지 발송 후 목록 새로고침
              await fetchNotices();
              setAnnouncementTitle('');
              setAnnouncement('');

              Toast.show({
                type: 'success',
                text1: '공지가 발송되었습니다',
                text2: '일행들에게 공지사항이 전달되었습니다.',
              });
            }
          } catch (error) {
            console.error('공지 발송 에러:', error);
            Toast.show({
              type: 'error',
              text1: '공지 발송 실패',
              text2: '다시 시도해주세요.',
            });
          } finally {
            setIsSubmitting(false);
          }
        },
      },
    ]);
  };

  // 공지 수정 모드로 전환
  const handleEditNotice = async (noticeId: number) => {
    if (!effectiveRoomId) return;
    try {
      const data = await getNoticeDetail(effectiveRoomId, noticeId);
      if (data) {
        setAnnouncementTitle(data.title);
        setAnnouncement(data.content);
        setEditingNoticeId(noticeId);
        // 수정할 공지로 스크롤
        // 이 부분은 필요시 구현 가능
      }
    } catch (error) {
      console.error('공지 상세 조회 에러:', error);
      Toast.show({
        type: 'error',
        text1: '공지 정보를 불러오는데 실패했습니다',
      });
    }
  };

  // 공지 수정 취소
  const handleCancelEdit = () => {
    setAnnouncementTitle('');
    setAnnouncement('');
    setEditingNoticeId(null);
  };

  // 공지 삭제
  const handleDeleteNotice = (noticeId: number) => {
    Alert.alert('공지 삭제', '정말 이 공지를 삭제하시겠습니까?', [
      {
        text: '취소',
        style: 'cancel',
      },
      {
        text: '삭제',
        style: 'destructive',
        onPress: async () => {
          if (!effectiveRoomId) return;
          try {
            setIsDeleting(true);
            await deleteNotice(effectiveRoomId, noticeId);
            await fetchNotices();
            Toast.show({
              type: 'success',
              text1: '공지가 삭제되었습니다',
            });
          } catch (error) {
            console.error('공지 삭제 에러:', error);
            Toast.show({
              type: 'error',
              text1: '공지 삭제 실패',
              text2: '다시 시도해주세요.',
            });
          } finally {
            setIsDeleting(false);
          }
        },
      },
    ]);
  };

  return (
    <CustomSafeAreaView>
      <CustomKeyboardAvoidingView>
        <View className='flex-1 bg-white'>
          {/* 상단 네비게이션 바 */}
          <View className='absolute left-0 right-0 flex-row justify-between items-center px-[20px] z-[10]' style={{ paddingTop: insets.top + 10 }}>
            <TouchableOpacity
              className='w-[40px] h-[40px] rounded-[20px] bg-[rgba(255,255,255,0.9)] items-center justify-center'
              onPress={() => router.back()}
            >
              <Ionicons name='arrow-back' size={24} color='#000' />
            </TouchableOpacity>
            <Text className='text-[20px] font-bold text-black flex-1 text-center mx-[20px]'>일행에게 공지하기</Text>
            <View className='w-[40px]' />
          </View>

          <ScrollView
            className='flex-1'
            contentContainerClassName='grow'
            showsVerticalScrollIndicator={false}
          >
            {/* 공지 작성 영역 - 가이드만 표시 */}
            {!isTraveler && (
              <View className='px-[20px] pt-[100px] pb-[20px] border-b-[8px] border-b-[#F4F4F4]'>
                {/* 제목 입력 */}
                <View className='bg-white rounded-[12px] border-[1px] border-[#E5E5E5] px-[16px] py-[12px] mb-[12px] relative min-h-[48px]'>
                  <TextInput
                    className='text-[16px] leading-[22px] text-black pr-[60px]'
                    value={announcementTitle}
                    onChangeText={setAnnouncementTitle}
                    placeholder='제목을 입력하세요'
                    placeholderTextColor='#999999'
                    maxLength={50}
                  />
                  <Text className='absolute bottom-[8px] right-[12px] text-[12px] text-[#9CA3AF]'>
                    {announcementTitle.length}/50
                  </Text>
                </View>

                {/* 내용 입력 */}
                <View className='bg-white rounded-[12px] border-[1px] border-[#E5E5E5] p-[16px] min-h-[120px] relative'>
                  <TextInput
                    className='text-[16px] leading-[22px] text-black flex-1 min-h-[80px]'
                    value={announcement}
                    onChangeText={setAnnouncement}
                    placeholder='내용을 입력하세요...'
                    placeholderTextColor='#999999'
                    multiline
                    textAlignVertical='top'
                    maxLength={500}
                  />
                  <Text className='absolute bottom-[8px] right-[12px] text-[12px] text-[#9CA3AF]'>
                    {announcement.length}/500
                  </Text>
                </View>

                {/* 발송/수정 버튼 */}
                <View className='mt-[16px] px-0'>
                  {editingNoticeId && (
                    <TouchableOpacity
                      className='bg-[#F3F4F6] rounded-[8px] py-[16px] items-center justify-center mb-[8px]'
                      onPress={handleCancelEdit}
                    >
                      <Text className='text-[#374151] text-[16px] font-bold'>수정 취소</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    className={(!announcementTitle.trim() ||
                        !announcement.trim() ||
                        isSubmitting ||
                        isUpdating) ? 'bg-[#E5E5E5] rounded-[8px] py-[16px] items-center justify-center' : 'bg-primary rounded-[8px] py-[16px] items-center justify-center'}
                    onPress={handleSendAnnouncement}
                    disabled={
                      !announcementTitle.trim() ||
                      !announcement.trim() ||
                      isSubmitting ||
                      isUpdating
                    }
                  >
                    <Text
                      className={(!announcementTitle.trim() ||
                          !announcement.trim() ||
                          isSubmitting ||
                          isUpdating) ? 'text-[#9CA3AF] text-[16px] font-bold' : 'text-white text-[16px] font-bold'}
                    >
                      {isUpdating
                        ? '수정 중...'
                        : isSubmitting
                        ? '발송 중...'
                        : editingNoticeId
                        ? '공지 수정하기'
                        : '공지 발송하기'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* 공지 목록 */}
            <View
              className={isTraveler ? 'px-[20px] pt-[100px] pb-[40px]' : 'px-[20px] pt-[20px] pb-[40px]'}
            >
              {isLoading ? (
                <View className='p-[40px] items-center'>
                  <Text className='text-[16px] text-[#9CA3AF]'>
                    공지 목록을 불러오는 중...
                  </Text>
                </View>
              ) : error ? (
                <View className='p-[40px] items-center'>
                  <Text className='text-[16px] text-[#EF4444] mb-[16px] text-center'>{error}</Text>
                  <TouchableOpacity
                    className='bg-primary px-[20px] py-[10px] rounded-[8px]'
                    onPress={() => fetchNotices()}
                  >
                    <Text className='text-white text-[14px] font-bold'>다시 시도</Text>
                  </TouchableOpacity>
                </View>
              ) : notices.length === 0 ? (
                <View className='p-[40px] items-center'>
                  <Text className='text-[16px] text-[#9CA3AF]'>
                    아직 발송된 공지가 없습니다.
                  </Text>
                </View>
              ) : (
                notices.map((notice) => (
                  <View key={notice.noticeId} className='bg-white rounded-[12px] mb-[12px] border-[1px] border-[#E5E5E5] overflow-hidden'>
                    <View className='flex-row items-center justify-between'>
                      <TouchableOpacity
                        className='flex-row items-center p-[16px] flex-1'
                        onPress={() => toggleNotice(notice.noticeId)}
                        activeOpacity={0.7}
                      >
                        <View className='mr-[12px] w-[40px] h-[40px] rounded-[20px] bg-[#F3F4F6] items-center justify-center'>
                          <Ionicons
                            name='megaphone'
                            size={20}
                            color='#5B67F5'
                          />
                        </View>
                        <View className='flex-1 justify-center'>
                          <Text className='text-[16px] leading-[22px] text-black'>
                            {notice.title}
                          </Text>
                          <Text className='text-[12px] text-[#9CA3AF] mt-[4px]'>
                            {new Date(notice.createdAt + 'Z').toLocaleString(
                              'ko-KR',
                              {
                                year: 'numeric',
                                month: '2-digit',
                                day: '2-digit',
                                hour: '2-digit',
                                minute: '2-digit',
                              }
                            )}
                          </Text>
                        </View>
                        <View className='ml-[8px]'>
                          <Ionicons
                            name={
                              expandedNoticeId === notice.noticeId
                                ? 'chevron-up'
                                : 'chevron-down'
                            }
                            size={20}
                            color='#9CA3AF'
                          />
                        </View>
                      </TouchableOpacity>
                      {/* 수정/삭제 버튼 - 가이드만 표시 */}
                      {!isTraveler && (
                        <View className='flex-row items-center pr-[8px] gap-[8px]'>
                          <TouchableOpacity
                            className='w-[36px] h-[36px] rounded-[18px] bg-[#F3F4F6] items-center justify-center mx-[4px]'
                            onPress={() => handleEditNotice(notice.noticeId)}
                            disabled={isDeleting || !!editingNoticeId}
                          >
                            <Ionicons
                              name='create-outline'
                              size={18}
                              color='#5B67F5'
                            />
                          </TouchableOpacity>
                          <TouchableOpacity
                            className='w-[36px] h-[36px] rounded-[18px] bg-[#F3F4F6] items-center justify-center mx-[4px]'
                            onPress={() => handleDeleteNotice(notice.noticeId)}
                            disabled={isDeleting || !!editingNoticeId}
                          >
                            <Ionicons
                              name='trash-outline'
                              size={18}
                              color='#EF4444'
                            />
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>

                    {expandedNoticeId === notice.noticeId && (
                      <View className='border-t-[1px] border-t-[#F3F4F6] p-[16px] bg-[#FAFAFA]'>
                        {loadingDetails.has(notice.noticeId) ? (
                          <View className='p-[20px] items-center'>
                            <Text className='text-[14px] text-[#9CA3AF]'>
                              상세 내용을 불러오는 중...
                            </Text>
                          </View>
                        ) : (
                          <Text className='text-[16px] leading-[24px] text-[#374151]' style={{ includeFontPadding: false, textAlignVertical: 'top' }} numberOfLines={0}>
                            {noticeDetails[notice.noticeId] ||
                              '상세 내용을 불러올 수 없습니다.'}
                          </Text>
                        )}
                      </View>
                    )}
                  </View>
                ))
              )}
              {!isLoading && !error && hasNextPage && (
                <TouchableOpacity
                  className='py-[12px] items-center'
                  onPress={() => loadMore()}
                  disabled={isListLoading}
                >
                  <Text className='text-[14px] text-[#6B7280]'>
                    {isListLoading ? '불러오는 중...' : '이전 공지 더보기'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </ScrollView>
        </View>
      </CustomKeyboardAvoidingView>
    </CustomSafeAreaView>
  );
};


export default AnnounceScreen;
