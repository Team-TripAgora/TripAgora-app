import InterestTag from '@/components/InterestTag';
import React, { useState } from 'react';
import BottomCTA from '@/components/common/BottomCTA';
import { ScrollView, View } from 'react-native';
import Toast from 'react-native-toast-message';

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

  const handleToggleTag = (tagId: number) => {
    setSelectedTags((prev) =>
      prev.includes(tagId) ? prev.filter((t) => t !== tagId) : [...prev, tagId]
    );
  };

  const handleSubmit = () => {
    if (isSaving) return;

    if (minSelection && selectedTags.length < minSelection) {
      Toast.show({
        type: 'error',
        text1: `태그를 ${minSelection}개 이상 선택해 주세요.`,
      });
      return;
    }
    if (maxSelection && selectedTags.length > maxSelection) {
      Toast.show({
        type: 'error',
        text1: `태그는 ${maxSelection}개까지 선택할 수 있습니다.`,
      });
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

      <BottomCTA label={buttonText} onPress={handleSubmit} loading={isSaving} />
    </View>
  );
};

export default InterestSelector;
