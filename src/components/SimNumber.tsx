import React from 'react';
import { Text } from 'react-native';
import { Colors } from '../constants/theme';

export default function SimNumber({ value }: { value: string }) {
  const digits = value.replace(/\D/g, '');
  if (digits.length !== 10) return <Text>{value}</Text>;
  return <Text accessibilityLabel={digits}>{digits.slice(0, 4)} <Text style={{ backgroundColor: Colors.cardNumberHighlight, color: Colors.cardNumberInk }}>{digits.slice(4, 7)} {digits.slice(7)}</Text></Text>;
}
