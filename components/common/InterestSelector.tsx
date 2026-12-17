import InterestTag from '@/components/InterestTag';
import React, { useState } from 'react';
import BottomCTA from '@/components/common/BottomCTA';
import { ScrollView, Text, View } from 'react-native';

interface InterestSelectorProps {
  header?: React.ReactNode;
  buttonText: string;
  availableTags: { id: number; name: string }[];
  onSubmit: (selectedTags: number[]) => Promise<void> | void;
  isSaving?: boolean;
  minSelection?: number;
  maxSelection?: number;
  initialSelectedTags?: number[];
  noTopPadding?: boolean;
}

const InterestSelector: React.FC<InterestSelectorProps> = ({
  header,
  buttonText,
  availableTags,
  onSubmit,
  isSaving = false,
  minSelection,
  maxSelection,
  initialSelectedTags = [],
  noTopPadding = false,
}) => {
  const [selectedTags, setSelectedTags] =
    useState<number[]>(initialSelectedTags);
  // 개수 확인은 토스트 대신 버튼 바로 위 빨간 글씨로
  const [countError, setCountError] = useState('');

  const handleToggleTag = (tagId: number) => {
    setCountError('');
    setSelectedTags((prev) =>
      prev.includes(tagId) ? prev.filter((t) => t !== tagId) : [...prev, tagId]
    );
  };

  const handleSubmit = () => {
    if (isSaving) return;

    if (minSelection && selectedTags.length < minSelection) {
      setCountError(`${minSelection}개 이상 골라 주세요`);
      return;
    }
    if (maxSelection && selectedTags.length > maxSelection) {
      setCountError(`${maxSelection}개까지만 고를 수 있어요`);
      return;
    }
    onSubmit(selectedTags);
  };

  return (
    <View className='flex-1 bg-white'>
      <ScrollView
        className='flex-1'
        contentContainerClassName={`px-5 pb-6 ${noTopPadding ? 'pt-4' : 'pt-12'}`}
      >
      {header}

      <View className='flex-row flex-wrap -mx-1'>
        {availableTags.map((tag) => (
          <InterestTag
            key={tag.id}
            tag={tag.name}
            isSelected={selectedTags.includes(tag.id)}
            onPress={() => handleToggleTag(tag.id)}
          />
        ))}
      </View>
      </ScrollView>

      {!!countError && (
        <Text className='text-[13px] text-red-500 text-center pt-[8px] bg-white'>
          {countError} (지금 {selectedTags.length}개)
        </Text>
      )}
      <BottomCTA label={buttonText} onPress={handleSubmit} loading={isSaving} />
    </View>
  );
};

export default InterestSelector;
