import MyPageScreen from '@/components/common/MyPageScreen';
import CustomSafeAreaView from '@/components/CustomSafeAreaView';
import React from 'react';

const TravelerMyPageScreen: React.FC = () => {
  return (
    <CustomSafeAreaView style={{ backgroundColor: '#F9FAFB' }}>
      <MyPageScreen />
    </CustomSafeAreaView>
  )
};

export default TravelerMyPageScreen;
