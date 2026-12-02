import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  Modal,
  PanResponder,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { chatService } from '../../services/chatService';
import { extractErrorMessage } from '../../services/apiClient';
import { Colors, Spacing } from '../../constants/theme';

export function SupportChatWidget() {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated } = useAuth();
  const [open, setOpen] = useState(false);
  const [openingSupport, setOpeningSupport] = useState(false);
  const { width, height } = Dimensions.get('window');
  const fabPosition = useRef(new Animated.ValueXY({ x: width - 76, y: height - 180 })).current;
  const lastPosition = useRef({ x: width - 76, y: height - 180 });
  const moved = useRef(false);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dx) > 2 || Math.abs(gesture.dy) > 2,
      onPanResponderGrant: () => {
        moved.current = false;
        fabPosition.setOffset(lastPosition.current);
        fabPosition.setValue({ x: 0, y: 0 });
      },
      onPanResponderMove: (_, gesture) => {
        if (Math.abs(gesture.dx) > 4 || Math.abs(gesture.dy) > 4) moved.current = true;
        fabPosition.setValue({ x: gesture.dx, y: gesture.dy });
      },
      onPanResponderRelease: (_, gesture) => {
        const x = Math.max(8, Math.min(width - 64, lastPosition.current.x + gesture.dx));
        const y = Math.max(48, Math.min(height - 76, lastPosition.current.y + gesture.dy));
        fabPosition.flattenOffset();
        fabPosition.setValue({ x, y });
        lastPosition.current = { x, y };
        if (!moved.current) setOpen(true);
      },
    })
  ).current;

  // Hide floating button inside chat screens so it never blocks input or send button
  const inChatScreen = pathname?.startsWith('/ai-assistant') || pathname?.startsWith('/messages');
  if (!isAuthenticated || inChatScreen) return null;

  const openSupport = async () => {
    setOpeningSupport(true);
    try {
      const existing = await chatService.list('SUPPORT').catch(() => null);
      const activeSupport = existing?.items.find(
        (c) => c.supportStatus === 'PENDING' || c.supportStatus === 'CLAIMED'
      );
      const conversation = activeSupport || (await chatService.support());
      setOpen(false);
      router.push({ pathname: '/messages/[id]', params: { id: conversation.id } });
    } catch (error) {
      Alert.alert('Không thể mở hỗ trợ', extractErrorMessage(error));
    } finally {
      setOpeningSupport(false);
    }
  };

  return (
    <>
      <Animated.View
        {...panResponder.panHandlers}
        style={[styles.fab, { transform: fabPosition.getTranslateTransform() }]}
        accessibilityLabel="Kéo hoặc mở hỗ trợ TrustSim"
      >
        <MaterialCommunityIcons name="message-text-outline" size={23} color="#fff" />
      </Animated.View>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={() => setOpen(false)}>
          <View style={styles.sheet}>
            <View style={styles.handle} />
            <Text style={styles.title}>Bạn cần hỗ trợ?</Text>
            <Text style={styles.copy}>Chọn hình thức tư vấn hoặc xem lại lịch sử trò chuyện.</Text>

            <TouchableOpacity
              style={styles.option}
              onPress={() => {
                setOpen(false);
                router.push('/ai-assistant');
              }}
            >
              <View style={[styles.optionIcon, { backgroundColor: '#EEF1FF' }]}>
                <MaterialCommunityIcons name="auto-fix" size={20} color={Colors.indigo} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.optionTitle}>AI Chuyên Gia</Text>
                <Text style={styles.optionCopy}>Tư vấn SIM, định giá và quy trình đấu giá</Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={20} color={Colors.textMuted} />
            </TouchableOpacity>

            <TouchableOpacity style={styles.option} onPress={openSupport} disabled={openingSupport}>
              <View style={[styles.optionIcon, { backgroundColor: Colors.cloud1 }]}>
                <MaterialCommunityIcons name="headset" size={20} color={Colors.navy} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.optionTitle}>Nhân viên hỗ trợ</Text>
                <Text style={styles.optionCopy}>Mở phiên chat riêng với đội ngũ TrustSim</Text>
              </View>
              {openingSupport ? (
                <ActivityIndicator color={Colors.navy} />
              ) : (
                <MaterialCommunityIcons name="chevron-right" size={20} color={Colors.textMuted} />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.option, { borderBottomWidth: 0 }]}
              onPress={() => {
                setOpen(false);
                router.push('/messages');
              }}
            >
              <View style={[styles.optionIcon, { backgroundColor: '#ECFDF5' }]}>
                <MaterialCommunityIcons name="history" size={20} color={Colors.success} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.optionTitle}>Lịch sử trò chuyện</Text>
                <Text style={styles.optionCopy}>Xem lại toàn bộ hội thoại AI, nhân viên & giao dịch</Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={20} color={Colors.textMuted} />
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  fab: {
    alignItems: 'center',
    backgroundColor: Colors.navy,
    borderColor: 'rgba(255,255,255,.9)',
    borderRadius: 28,
    borderWidth: 3,
    elevation: 8,
    height: 56,
    justifyContent: 'center',
    left: 0,
    position: 'absolute',
    shadowColor: Colors.navy,
    shadowOpacity: 0.22,
    shadowRadius: 12,
    top: 0,
    width: 56,
    zIndex: 30,
  },
  backdrop: { backgroundColor: 'rgba(11,22,48,.28)', flex: 1, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: Spacing.lg,
    paddingBottom: 34,
  },
  handle: { alignSelf: 'center', backgroundColor: Colors.border, height: 4, borderRadius: 3, width: 38 },
  title: { color: Colors.navy, fontSize: 19, fontWeight: '800', marginTop: 18 },
  copy: { color: Colors.textSecondary, fontSize: 13, marginTop: 5, marginBottom: 4 },
  option: {
    alignItems: 'center',
    borderBottomColor: Colors.border,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 15,
  },
  optionIcon: { alignItems: 'center', borderRadius: 13, height: 42, justifyContent: 'center', width: 42 },
  optionTitle: { color: Colors.navy, fontSize: 14, fontWeight: '800' },
  optionCopy: { color: Colors.textSecondary, fontSize: 12, marginTop: 3 },
});
