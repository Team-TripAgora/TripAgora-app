import { Feather } from '@expo/vector-icons';
import React from 'react';
import { TextInput, TouchableOpacity, View } from 'react-native';

/**
 * @interface SearchBarRenderProps
 * @description `AutoComplete` 로직 컴포넌트가 `SearchBar` UI 컴포넌트에 전달하는 props입니다.
 */
export interface SearchBarRenderProps {
  /** 현재 검색어 문자열 */
  query: string;
  /** 검색어 문자열을 업데이트하는 함수 */
  setQuery: (query: string) => void;
  /** 검색 실행 함수 */
  onSearch: () => void;
}

interface SearchBarProps extends SearchBarRenderProps {
  /** 입력 필드에 표시될 플레이스홀더 텍스트 */
  placeholder?: string;
}

/**
 * 검색창의 UI를 담당하는 순수한 프레젠테이션 컴포넌트입니다.
 * 상태나 로직을 직접 갖지 않으며, 모든 데이터와 핸들러는 props를 통해 전달받습니다.
 * @param {SearchBarProps} props - 컴포넌트에 전달되는 props입니다.
 * @returns {React.ReactElement} 검색창 UI 엘리먼트입니다.
 */
const SearchBar: React.FC<SearchBarProps> = ({
  query,
  setQuery,
  onSearch,
  placeholder = '검색어를 입력하세요...',
}) => {
  const inputRef = React.useRef<TextInput>(null);
  const [isFocused, setIsFocused] = React.useState(false);

  const handleClear = () => {
    setQuery('');
    // 검색어를 지울 때는 검색을 트리거하지 않음
    // (템플릿 검색의 경우 useEffect에서 처리하고, 지도 검색의 경우 빈 쿼리 검색을 방지)
  };

  const handleSearchPress = () => {
    onSearch();
    inputRef.current?.blur();
  };

  return (
    <View
      className={`flex-row items-center bg-white rounded-[24px] px-[16px] py-[12px] mx-[16px] mt-[4px] mb-[8px] border-[1.5px] ${isFocused ? 'border-primary' : 'border-[#E5E7EB]'}`}
      style={{
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: isFocused ? 0.1 : 0.05,
        shadowRadius: isFocused ? 4 : 2,
        elevation: isFocused ? 3 : 2,
      }}
    >
      <TouchableOpacity
        onPress={handleSearchPress}
        className='mr-[8px] p-[4px]'
        activeOpacity={0.7}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        <Feather
          name='search'
          size={20}
          color={isFocused ? '#5B67F5' : '#6B7280'}
        />
      </TouchableOpacity>
      <TextInput
        ref={inputRef}
        className='flex-1 text-[16px] text-[#111827] py-0 px-0'
        placeholder={placeholder}
        placeholderTextColor='#9CA3AF'
        value={query}
        onChangeText={setQuery}
        onSubmitEditing={onSearch}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        returnKeyType='search'
        autoCapitalize='none'
        autoCorrect={false}
        clearButtonMode='never'
      />
      {query.length > 0 && (
        <TouchableOpacity
          onPress={handleClear}
          className='ml-[8px] p-[4px]'
          activeOpacity={0.7}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Feather name='x-circle' size={20} color='#9CA3AF' />
        </TouchableOpacity>
      )}
    </View>
  );
};


export default SearchBar;
