import React, { useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  type LayoutChangeEvent,
  Platform,
  type StyleProp,
  View,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface ChatKeyboardViewProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onKeyboardShow?: () => void;
}

/**
 * Cross-platform keyboard-safe container for chat screens.
 * - iOS: uses KeyboardAvoidingView behavior="padding".
 * - Android: detects whether OS adjustResize already shrank the root layout
 *   (to prevent double padding) and applies exact keyboard height padding
 *   when edge-to-edge / adjustPan leaves the root view full-height.
 */
export function ChatKeyboardView({ children, style, onKeyboardShow }: ChatKeyboardViewProps) {
  const insets = useSafeAreaInsets();
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [containerHeight, setContainerHeight] = useState(0);
  const baseHeightRef = useRef(0);
  const keyboardVisibleRef = useRef(false);
  const onKeyboardShowRef = useRef(onKeyboardShow);
  onKeyboardShowRef.current = onKeyboardShow;

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (event) => {
      keyboardVisibleRef.current = true;
      setKeyboardHeight(event.endCoordinates?.height ?? 0);
      requestAnimationFrame(() => onKeyboardShowRef.current?.());
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      keyboardVisibleRef.current = false;
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const handleLayout = (event: LayoutChangeEvent) => {
    const nextHeight = event.nativeEvent.layout.height;
    setContainerHeight(nextHeight);
    if (!keyboardVisibleRef.current && nextHeight > 0) {
      baseHeightRef.current = Math.max(baseHeightRef.current, nextHeight);
    }
  };

  if (Platform.OS === 'ios') {
    return (
      <KeyboardAvoidingView
        style={[{ flex: 1 }, style]}
        behavior="padding"
        keyboardVerticalOffset={0}
      >
        <View
          style={{
            flex: 1,
            paddingBottom: keyboardHeight > 0 ? 0 : insets.bottom,
          }}
        >
          {children}
        </View>
      </KeyboardAvoidingView>
    );
  }

  // Android: if window already resized by > 60px, OS handled keyboard height.
  const osResized =
    keyboardHeight > 0 &&
    baseHeightRef.current > 0 &&
    containerHeight > 0 &&
    baseHeightRef.current - containerHeight > 60;

  const bottomPadding =
    keyboardHeight > 0
      ? osResized
        ? 0
        : keyboardHeight
      : insets.bottom;

  return (
    <View style={[{ flex: 1 }, style]} onLayout={handleLayout}>
      <View style={{ flex: 1, paddingBottom: bottomPadding }}>
        {children}
      </View>
    </View>
  );
}
