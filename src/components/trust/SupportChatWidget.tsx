import React, { useState } from 'react';
import { ActivityIndicator, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { chatService } from '../../services/chatService';
import { Colors, Spacing } from '../../constants/theme';

export function SupportChatWidget() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const [open, setOpen] = useState(false);
  const [openingSupport, setOpeningSupport] = useState(false);
  if (!isAuthenticated) return null;
  const openSupport = async () => {
    setOpeningSupport(true);
    try { const conversation = await chatService.support(); setOpen(false); router.push({ pathname: '/messages/[id]', params: { id: conversation.id } }); }
    finally { setOpeningSupport(false); }
  };
  return <><TouchableOpacity style={styles.fab} onPress={() => setOpen(true)} accessibilityLabel="Mở hỗ trợ TrustSim"><MaterialCommunityIcons name="message-text-outline" size={23} color="#fff" /></TouchableOpacity><Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}><TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={() => setOpen(false)}><View style={styles.sheet}><View style={styles.handle} /><Text style={styles.title}>Bạn cần hỗ trợ?</Text><Text style={styles.copy}>Chọn hình thức tư vấn phù hợp với bạn.</Text><TouchableOpacity style={styles.option} onPress={() => { setOpen(false); router.push('/ai-assistant'); }}><View style={[styles.optionIcon, { backgroundColor: '#EEF1FF' }]}><MaterialCommunityIcons name="auto-fix" size={20} color={Colors.indigo} /></View><View style={{ flex: 1 }}><Text style={styles.optionTitle}>AI Chuyên Gia</Text><Text style={styles.optionCopy}>Tư vấn SIM, định giá và quy trình</Text></View><MaterialCommunityIcons name="chevron-right" size={20} color={Colors.textMuted} /></TouchableOpacity><TouchableOpacity style={styles.option} onPress={openSupport} disabled={openingSupport}><View style={[styles.optionIcon, { backgroundColor: Colors.cloud1 }]}><MaterialCommunityIcons name="headset" size={20} color={Colors.navy} /></View><View style={{ flex: 1 }}><Text style={styles.optionTitle}>Nhân viên hỗ trợ</Text><Text style={styles.optionCopy}>Tạo phiên chat riêng với TrustSim</Text></View>{openingSupport ? <ActivityIndicator color={Colors.navy} /> : <MaterialCommunityIcons name="chevron-right" size={20} color={Colors.textMuted} />}</TouchableOpacity></View></TouchableOpacity></Modal></>;
}
const styles = StyleSheet.create({ fab:{alignItems:'center',backgroundColor:Colors.navy,bottom:92,borderColor:'rgba(255,255,255,.9)',borderRadius:28,borderWidth:3,elevation:8,height:56,justifyContent:'center',position:'absolute',right:20,shadowColor:Colors.navy,shadowOpacity:.22,shadowRadius:12,width:56,zIndex:30},backdrop:{backgroundColor:'rgba(11,22,48,.28)',flex:1,justifyContent:'flex-end'},sheet:{backgroundColor:Colors.surface,borderTopLeftRadius:24,borderTopRightRadius:24,padding:Spacing.lg,paddingBottom:34},handle:{alignSelf:'center',backgroundColor:Colors.border,height:4,borderRadius:3,width:38},title:{color:Colors.navy,fontSize:19,fontWeight:'800',marginTop:18},copy:{color:Colors.textSecondary,fontSize:13,marginTop:5},option:{alignItems:'center',borderBottomColor:Colors.border,borderBottomWidth:1,flexDirection:'row',gap:12,paddingVertical:16},optionIcon:{alignItems:'center',borderRadius:13,height:42,justifyContent:'center',width:42},optionTitle:{color:Colors.navy,fontSize:14,fontWeight:'800'},optionCopy:{color:Colors.textSecondary,fontSize:12,marginTop:3} });
