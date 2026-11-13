import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../constants/theme';
import { chatService, type ChatConversation } from '../../services/chatService';
import { extractErrorMessage } from '../../services/apiClient';

export default function MessagesScreen() {
  const router = useRouter();
  const [items, setItems] = useState<ChatConversation[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (silent = false) => {
    try { setItems((await chatService.list()).items.filter((item) => item.type === 'DIRECT')); }
    catch (error) { if (!silent) Alert.alert('Không thể tải tin nhắn', extractErrorMessage(error)); }
    finally { setLoading(false); }
  }, []);

  useFocusEffect(useCallback(() => { void load(); const timer = setInterval(() => void load(true), 12000); return () => clearInterval(timer); }, [load]));

  return <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
    <View style={styles.header}><TouchableOpacity onPress={() => router.back()} accessibilityLabel="Quay lại"><MaterialCommunityIcons name="arrow-left" size={24} color={Colors.navy} /></TouchableOpacity><Text style={styles.title}>Tin nhắn</Text><View style={{ width: 24 }} /></View>
    <Text style={styles.introText}>Trao đổi với người mua hoặc người bán sau khi hai bên ký hợp đồng.</Text>
    <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">{loading ? <ActivityIndicator color={Colors.navy} style={{ marginTop: 32 }} /> : items.length === 0 ? <View style={styles.empty}><MaterialCommunityIcons name="message-text-outline" size={32} color={Colors.periwinkle} /><Text style={styles.emptyText}>Chưa có hội thoại giao dịch</Text></View> : items.map((item) => <TouchableOpacity key={item.id} style={styles.row} onPress={() => router.push({ pathname: '/messages/[id]', params: { id: item.id } })} accessibilityRole="button"><View style={styles.avatar}><Text style={styles.avatarText}>{item.displayTitle?.charAt(0) || '?'}</Text></View><View style={styles.rowContent}><View style={styles.rowHead}><Text numberOfLines={1} style={styles.name}>{item.displayTitle}</Text><Text style={styles.time}>{item.lastMessageAt ? new Date(item.lastMessageAt).toLocaleDateString('vi-VN') : ''}</Text></View><Text numberOfLines={1} style={styles.preview}>{item.lastMessagePreview || 'Chưa có tin nhắn'}</Text></View>{item.unreadCount > 0 && <View style={styles.unread}><Text style={styles.unreadText}>{item.unreadCount}</Text></View>}</TouchableOpacity>)}</ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  header: { height: 56, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 19, fontWeight: '700', color: Colors.navy, letterSpacing: -0.5 },
  introText: { color: Colors.textSecondary, fontSize: 13, lineHeight: 20, marginHorizontal: 20, marginTop: 10, marginBottom: 14 },
  list: { paddingHorizontal: 20, paddingBottom: 24, flexGrow: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 16, borderBottomWidth: 1, borderColor: Colors.line },
  avatar: { height: 42, width: 42, borderRadius: 21, backgroundColor: '#E6EBFF', alignItems: 'center', justifyContent: 'center' }, avatarText: { color: Colors.navy, fontSize: 16, fontWeight: '700' },
  rowContent: { flex: 1 }, rowHead: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 }, name: { flex: 1, fontSize: 14, fontWeight: '700', color: Colors.ink }, time: { fontSize: 10, color: Colors.textMuted }, preview: { fontSize: 12, color: Colors.textSecondary, marginTop: 4 },
  unread: { backgroundColor: Colors.navy, borderRadius: 10, minWidth: 20, height: 20, alignItems: 'center', justifyContent: 'center' }, unreadText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  empty: { marginTop: 65, alignItems: 'center', gap: 10 }, emptyText: { color: Colors.textMuted, fontSize: 14 },
});
