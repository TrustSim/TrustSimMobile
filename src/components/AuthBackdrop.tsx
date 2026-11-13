import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors } from '../constants/theme';

/** Quiet artwork behind the auth forms; never receives touches. */
export function AuthBackdrop() {
  return <View pointerEvents="none" style={styles.root} accessible={false}>
    <View style={styles.glow} />
    <View style={styles.orbit} />
    <View style={styles.shape} />
    <View style={styles.cut} />
    <View style={styles.smallDot} />
  </View>;
}

const styles = StyleSheet.create({
  root: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, overflow: 'hidden' },
  glow: { position: 'absolute', width: 390, height: 390, borderRadius: 195, top: -135, right: -175, backgroundColor: Colors.navy2, opacity: 0.75 },
  orbit: { position: 'absolute', width: 260, height: 180, borderRadius: 130, borderWidth: 1, borderColor: '#FFFFFF55', top: 115, left: -100, transform: [{ rotate: '-27deg' }] },
  shape: { position: 'absolute', width: 190, height: 160, borderRadius: 75, backgroundColor: Colors.periwinkle, opacity: 0.28, top: 120, left: -80, transform: [{ rotate: '-12deg' }] },
  cut: { position: 'absolute', width: 110, height: 180, borderRadius: 65, backgroundColor: '#07142D', top: 110, left: -35, transform: [{ rotate: '-28deg' }] },
  smallDot: { position: 'absolute', width: 20, height: 20, borderRadius: 10, backgroundColor: '#FFFFFF99', bottom: 65, right: 24 },
});
