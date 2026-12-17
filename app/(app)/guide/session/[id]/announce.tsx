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
import { useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { errorReason } from '@/lib/errorMessage';
import Toast from 'react-native-toast-message';
import ScreenHeader from '@/components/common/ScreenHeader';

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
  // 작성 칸은 '공지 쓰기'를 눌렀을 때(또는 수정할 때)만 펼친다
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  // 입력 확인은 토스트 대신 칸 아래 빨간 글씨로
  const [fieldError, setFieldError] = useState<{ title?: string; content?: string }>({});
  const showComposer = isComposerOpen || editingNoticeId !== null;
  // 발송·수정이 끝나 입력칸이 비면 작성 칸을 접는다
  useEffect(() => {
    if (!isSubmitting && !isUpdating && !announcementTitle && !announcement) {
      setIsComposerOpen(false);
    }
  }, [isSubmitting, isUpdating]); // eslint-disable-line react-hooks/exhaustive-deps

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
          text1: '공지 내용을 불러오지 못했어요',
          text2: errorReason(err),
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
    const nextError = {
      title: announcementTitle.trim() ? undefined : '제목을 입력해 주세요',
      content: announcement.trim() ? undefined : '내용을 입력해 주세요',
    };
    setFieldError(nextError);
    if (nextError.title || nextError.content) {
      return;
    }

    if (!id) {
      Toast.show({
        type: 'error',
        text1: '여행 정보를 불러오지 못했어요',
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
                text1: '공지를 고쳤어요',
              });
            } catch (error) {
              console.error('공지 수정 에러:', error);
              Toast.show({
                type: 'error',
                text1: '공지를 고치지 못했어요',
                text2: errorReason(error),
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
                text1: '공지를 보냈어요',
                text2: '일행 모두에게 전달됐어요.',
              });
            }
          } catch (error) {
            console.error('공지 발송 에러:', error);
            Toast.show({
              type: 'error',
              text1: '공지를 보내지 못했어요',
              text2: errorReason(error),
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
        text1: '공지를 불러오지 못했어요',
        text2: errorReason(error),
      });
    }
  };

  // 공지 수정 취소
  const handleCancelEdit = () => {
    setAnnouncementTitle('');
    setAnnouncement('');
    setEditingNoticeId(null);
    setIsComposerOpen(false);
    setFieldError({});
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
              text1: '공지를 지웠어요',
            });
          } catch (error) {
            console.error('공지 삭제 에러:', error);
            Toast.show({
              type: 'error',
              text1: '공지를 지우지 못했어요',
              text2: errorReason(error),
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
          <ScreenHeader title='공지' />

          <ScrollView
            className='flex-1'
            contentContainerClassName='grow'
            showsVerticalScrollIndicator={false}
          >
            {/* 공지 작성 영역 - 가이드만 표시 */}
            {!isTraveler && !showComposer && (
              <View className='px-[20px] pt-[16px]'>
                <TouchableOpacity
                  className='h-[48px] rounded-xl border-[1px] border-primary flex-row items-center justify-center'
                  onPress={() => setIsComposerOpen(true)}
                  activeOpacity={0.8}
                >
                  <Ionicons name='create-outline' size={18} color='#5B67F5' />
                  <Text className='text-primary text-[15px] font-semibold ml-[6px]'>공지 쓰기</Text>
                </TouchableOpacity>
              </View>
            )}
            {!isTraveler && showComposer && (
              <View className='px-[20px] pt-[16px] pb-[16px] border-b-[8px] border-b-[#F3F4F6]'>
                {/* 제목 입력 */}
                <View className='bg-gray-50 rounded-[12px] px-[14px] py-[12px] mb-[10px] relative min-h-[48px]'>
                  <TextInput
                    className='text-[15px] leading-[22px] text-gray-900 pr-[60px]'
                    value={announcementTitle}
                    onChangeText={(text) => {
                      setAnnouncementTitle(text);
                      if (fieldError.title) setFieldError((e) => ({ ...e, title: undefined }));
                    }}
                    placeholder='제목을 입력하세요'
                    placeholderTextColor='#999999'
                    maxLength={50}
                  />
                  <Text className='absolute bottom-[8px] right-[12px] text-[12px] text-[#9CA3AF]'>
                    {announcementTitle.length}/50
                  </Text>
                </View>
                {fieldError.title && (
                  <Text className='text-[12px] text-red-500 -mt-[6px] mb-[10px]'>{fieldError.title}</Text>
                )}

                {/* 내용 입력 */}
                <View className='bg-gray-50 rounded-[12px] p-[14px] min-h-[120px] relative'>
                  <TextInput
                    className='text-[15px] leading-[22px] text-gray-900 flex-1 min-h-[80px]'
                    value={announcement}
                    onChangeText={(text) => {
                      setAnnouncement(text);
                      if (fieldError.content) setFieldError((e) => ({ ...e, content: undefined }));
                    }}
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
                {fieldError.content && (
                  <Text className='text-[12px] text-red-500 mt-[4px]'>{fieldError.content}</Text>
                )}

                {/* 발송/수정 버튼 */}
                <View className='mt-[12px] flex-row gap-[8px]'>
                  <TouchableOpacity
                    className='w-[96px] h-[48px] rounded-xl border-[1px] border-gray-200 items-center justify-center'
                    onPress={handleCancelEdit}
                  >
                    <Text className='text-gray-700 text-[15px] font-semibold'>취소</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    className={(isSubmitting || isUpdating) ? 'flex-1 bg-gray-200 rounded-xl h-[48px] items-center justify-center' : 'flex-1 bg-primary rounded-xl h-[48px] items-center justify-center'}
                    onPress={handleSendAnnouncement}
                    disabled={isSubmitting || isUpdating}
                  >
                    <Text
                      className={(isSubmitting || isUpdating) ? 'text-gray-400 text-[15px] font-semibold' : 'text-white text-[15px] font-semibold'}
                    >
                      {isUpdating
                        ? '수정 중...'
                        : isSubmitting
                        ? '발송 중...'
                        : editingNoticeId
                        ? '수정하기'
                        : '발송하기'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* 공지 목록 */}
            <View
              className={'px-[20px] pt-[20px] pb-[40px]'}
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
                  <View key={notice.noticeId} className='bg-white rounded-[12px] mb-[8px] border-[1px] border-[#E5E7EB] overflow-hidden'>
                    <View className='flex-row items-center justify-between'>
                      <TouchableOpacity
                        className='flex-row items-center p-[14px] flex-1'
                        onPress={() => toggleNotice(notice.noticeId)}
                        activeOpacity={0.7}
                      >
                        <View className='mr-[10px] w-[32px] h-[32px] rounded-full bg-[#EEF0FF] items-center justify-center'>
                          <Ionicons
                            name='megaphone'
                            size={16}
                            color='#5B67F5'
                          />
                        </View>
                        <View className='flex-1 justify-center'>
                          <Text className='text-[15px] leading-[21px] font-medium text-gray-900' numberOfLines={2}>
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
                    </View>

                    {expandedNoticeId === notice.noticeId && (
                      <View className='border-t-[1px] border-t-[#F3F4F6] p-[14px] bg-[#F9FAFB]'>
                        {loadingDetails.has(notice.noticeId) ? (
                          <View className='p-[20px] items-center'>
                            <Text className='text-[14px] text-[#9CA3AF]'>
                              상세 내용을 불러오는 중...
                            </Text>
                          </View>
                        ) : (
                          <Text className='text-[15px] leading-[23px] text-[#374151]' style={{ includeFontPadding: false, textAlignVertical: 'top' }} numberOfLines={0}>
                            {noticeDetails[notice.noticeId] ||
                              '상세 내용을 불러올 수 없습니다.'}
                          </Text>
                        )}
                        {/* 수정/삭제 - 가이드만, 펼친 공지에서 */}
                        {!isTraveler && (
                          <View className='flex-row justify-end mt-[8px] -mb-[6px]'>
                            <TouchableOpacity
                              className='px-[10px] py-[6px]'
                              onPress={() => handleEditNotice(notice.noticeId)}
                              disabled={isDeleting || !!editingNoticeId}
                            >
                              <Text className='text-[14px] text-gray-600'>수정</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              className='px-[10px] py-[6px]'
                              onPress={() => handleDeleteNotice(notice.noticeId)}
                              disabled={isDeleting || !!editingNoticeId}
                            >
                              <Text className='text-[14px] text-red-500'>삭제</Text>
                            </TouchableOpacity>
                          </View>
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
