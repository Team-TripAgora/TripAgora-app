import React from 'react';
import {
  KeyboardAvoidingView,
  KeyboardAvoidingViewProps,
  Platform,
  } from 'react-native';

interface CustomKeyboardAvoidingViewProps extends KeyboardAvoidingViewProps {
  children: React.ReactNode;
}

const CustomKeyboardAvoidingView: React.FC<CustomKeyboardAvoidingViewProps> = ({
  children,
  keyboardVerticalOffset,
  ...rest
}) => {
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className='flex-1'
      keyboardVerticalOffset={
        keyboardVerticalOffset ?? (Platform.OS === 'ios' ? 0 : 0)
      }
      {...rest}
    >
      {children}
    </KeyboardAvoidingView>
  );
};


export default CustomKeyboardAvoidingView;
