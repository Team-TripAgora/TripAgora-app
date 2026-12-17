import React from 'react';
import { Text, TouchableOpacity } from 'react-native';

interface InterestTagProps {
  tag: string;
  isSelected: boolean;
  onPress: () => void;
}

const InterestTag: React.FC<InterestTagProps> = ({
  tag,
  isSelected,
  onPress,
}) => {
  return (
    <TouchableOpacity
      className={`h-[36px] px-4 justify-center rounded-full border m-1 ${
        isSelected ? 'bg-primary border-primary' : 'bg-white border-gray-200'
      }`}
      onPress={onPress}
    >
      <Text className={`text-[14px] ${isSelected ? 'text-white font-medium' : 'text-gray-700'}`}>
        {tag}
      </Text>
    </TouchableOpacity>
  );
};

export default InterestTag;
