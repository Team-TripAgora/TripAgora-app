import { ViewProps } from "react-native";
import { Edge, SafeAreaView } from "react-native-safe-area-context";

interface SafeViewProps {
  children: React.ReactNode;
  style?: ViewProps['style'];
  edges?: Edge[];
}

const CustomSafeAreaView = ({ children, style, edges } : SafeViewProps) => {
  return (
    <SafeAreaView
      style={[{ flex: 1, backgroundColor: '#F9FAFB' }, style]}
      edges={edges}
    >
      { children }
    </SafeAreaView>
  )
}


export default CustomSafeAreaView;