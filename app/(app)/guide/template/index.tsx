import { errorReason } from '@/lib/errorMessage';
import Toast from 'react-native-toast-message';
import CustomSafeAreaView from '@/components/CustomSafeAreaView';
import TabHeader from '@/components/common/TabHeader';
import GuideTemplateList from '@/components/guide/template/GuideTemplateList';
import SearchWithAutoComplete from '@/components/search-bar/SearchWithAutoComplete';
import FullScreenLoader from '@/components/ui/FullScreenLoader';
import { useTemplateList } from '@/hooks/templates/useTemplateList';
import { createBlankTemplate } from '@/services/templates';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * 가이드가 생성한 자신의 상품 템플릿 목록을 보여주는 화면 컴포넌트입니다.
 * 템플릿 목록을 조회, 검색하고 새로 생성하는 기능을 제공합니다.
 */
const MyTemplatesScreen: React.FC = () => {
  const { templates, isLoading, error, loadMore, refetch } = useTemplateList();
  const { bottom } = useSafeAreaInsets();

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [submittedQuery, setSubmittedQuery] = useState<string>('');

  const filteredTemplates = useMemo(() => {
    if (!submittedQuery.trim()) {
      return templates;
    }
    const lowercasedQuery = submittedQuery.toLowerCase();
    return templates.filter((info) =>
      info.title.toLowerCase().includes(lowercasedQuery)
    );
  }, [templates, submittedQuery]);

  // 자동완성 비활성화
  const handleFetchSuggestions = async (query: string) => {
    return [];
  };

  const handleSearch = (query: string) => {
    setSubmittedQuery(query);
  };

  // 검색어가 비워졌을 때 자동으로 전체 조회
  React.useEffect(() => {
    if (searchQuery.trim() === '' && submittedQuery.trim() !== '') {
      setSubmittedQuery('');
    }
  }, [searchQuery, submittedQuery]);

  useFocusEffect(
    useCallback(() => {
      refetch();
      setSearchQuery('');
      setSubmittedQuery('');
    }, [refetch])
  );

  /**
   * 새로운 빈 템플릿을 생성하고, 생성된 템플릿의 상세 편집 화면으로 이동합니다.
   */
  const handleCreateTemplate = async () => {
    try {
      const newTemplateId = await createBlankTemplate();
      router.push(`/guide/template/${newTemplateId}`);
    } catch (error) {
      console.error('여행 계획 생성 실패: ', error);
      Toast.show({
        type: 'error',
        text1: '새 계획을 만들지 못했어요',
        text2: errorReason(error),
      });
    }
  };

  /**
   * 리스트의 끝에 도달하여 추가 데이터를 로딩할 때 표시될 푸터 컴포넌트를 렌더링합니다.
   */
  const renderFooter = () => {
    // 추가 페이지 로딩 시에만 하단 로딩 아이콘 표시
    if (isLoading && templates.length > 0) {
      return <ActivityIndicator className='my-[20px]' />;
    }
    return null;
  };

  // Wrap loadMore and refetch to ensure no arguments are passed
  const handleLoadMore = useCallback(() => {
    loadMore();
  }, [loadMore]);

  const handleRefetch = useCallback(() => {
    refetch();
  }, [refetch]);

  return (
    <CustomSafeAreaView style={{ backgroundColor: '#F9FAFB' }}>
      <View className='flex-1'>
        {/* 초기 로딩 처리 */}
        {isLoading && templates.length === 0 ? (
          <FullScreenLoader />
        ) : error ? (
          <Text className='text-center mt-[50px]'>
            오류가 발생했습니다.
          </Text>
        ) : (
          <>
            <TabHeader
              title='나의 여행 계획'
              right={
                <TouchableOpacity
                  className='flex-row items-center bg-primary rounded-full pl-3 pr-4 py-2'
                  onPress={handleCreateTemplate}
                  activeOpacity={0.8}
                >
                  <Ionicons name='add' size={18} color='#fff' />
                  <Text className='text-white text-[14px] font-semibold ml-0.5'>새 계획</Text>
                </TouchableOpacity>
              }
            />
            <SearchWithAutoComplete
              query={searchQuery}
              onQueryChange={setSearchQuery}
              fetchSuggestions={handleFetchSuggestions}
              onSearch={handleSearch}
              placeholder='제목으로 여행 계획 찾기'
            />
            <View className='flex-1 px-5 pt-1'>
              <GuideTemplateList
                templates={filteredTemplates}
                userRole='GUIDE'
                onEndReached={handleLoadMore}
                onEndReachedThreshold={0.5}
                ListFooterComponent={renderFooter}
                ListEmptyComponent={
                  <View className='flex-1 items-center justify-center py-20'>
                    <Ionicons
                      name='document-outline'
                      size={48}
                      color='#9CA3AF'
                    />
                    <Text className='text-gray-500 text-lg mt-4'>
                      {submittedQuery.trim()
                        ? '검색 결과가 없습니다.'
                        : '등록된 여행 계획이 없습니다.'}
                    </Text>
                    {!submittedQuery.trim() && (
                      <Text className='text-gray-400 text-sm mt-2'>
                        오른쪽 위 새 계획 버튼으로 여행 계획을 만들어 보세요
                      </Text>
                    )}
                  </View>
                }
                onRefresh={handleRefetch}
                refreshing={isLoading}
                contentContainerStyle={{ paddingBottom: 70 + bottom }}
              />
            </View>
          </>
        )}
      </View>
    </CustomSafeAreaView>
  );
};

export default MyTemplatesScreen;
