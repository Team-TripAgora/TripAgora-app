import MyTagsScreen from "@/components/common/MyTagsScreen";
import CustomSafeAreaView from "@/components/CustomSafeAreaView";

const TravelerMyPageEditTagsScreen = () => {
  return (
    <CustomSafeAreaView edges={['top', 'left', 'right', 'bottom']}>
      <MyTagsScreen />
    </CustomSafeAreaView>
  );
}

export default TravelerMyPageEditTagsScreen;