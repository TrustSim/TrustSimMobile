import React, { useEffect, useRef } from 'react';
import { Animated, Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Colors } from '../constants/theme';

export default function WelcomeScreen() {
  const router = useRouter();
  const motion = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const animation = Animated.loop(Animated.sequence([
      Animated.timing(motion, { toValue: 1, duration: 3400, useNativeDriver: true }),
      Animated.timing(motion, { toValue: 0, duration: 3400, useNativeDriver: true }),
    ]));
    animation.start();
    return () => animation.stop();
  }, [motion]);
  const drift = motion.interpolate({ inputRange: [0, 1], outputRange: [-8, 9] });
  return <SafeAreaView style={s.page}>
    <StatusBar style="light" />
    <Image source={require('../../assets/images/logo/Asset 14.png')} style={s.brandLogo} resizeMode="contain" accessibilityLabel="TrustSim" />
    <View style={s.art} accessible={false}>
      <Animated.View style={[s.orbit, { transform: [{ rotate: '-27deg' }, { translateY: drift }] }]} />
      <Animated.View style={[s.blob, { transform: [{ translateY: drift }, { rotate: '-10deg' }] }]} />
      <View style={s.cut} /><View style={s.spark} /><View style={s.dot} />
    </View>
    <View style={s.copy}>
      <Text style={s.title}>Số đẹp của bạn.{"\n"}Giao dịch an tâm.</Text>
      <Text style={s.lede}>SIM chính chủ, ký quỹ độc lập và hợp đồng điện tử — rõ ràng ở từng bước.</Text>
      <View style={s.actions}>
        <TouchableOpacity style={s.primary} onPress={() => router.push('/register')} accessibilityRole="button"><Text style={s.primaryText}>Đăng ký</Text></TouchableOpacity>
        <TouchableOpacity style={s.secondary} onPress={() => router.push('/login')} accessibilityRole="button"><Text style={s.secondaryText}>Đăng nhập</Text></TouchableOpacity>
      </View>
    </View>
  </SafeAreaView>;
}

const s = StyleSheet.create({
  page:{ flex:1, paddingHorizontal:22, paddingTop:18, paddingBottom:28, backgroundColor:'#07142D' },
  brandLogo:{ width:155, height:42 },
  art:{ flex:1, minHeight:250, maxHeight:480, alignItems:'center', justifyContent:'center' },
  orbit:{ width:250, height:190, borderRadius:130, borderWidth:1, borderColor:'#FFFFFF', position:'absolute' },
  blob:{ width:220, height:190, borderRadius:75, backgroundColor:Colors.periwinkle, position:'absolute' },
  cut:{ width:122, height:205, borderRadius:80, backgroundColor:'#07142D', transform:[{rotate:'-30deg'}] },
  spark:{ width:16, height:16, backgroundColor:'#FFFFFF', position:'absolute', left:'12%', top:'35%', transform:[{rotate:'45deg'}] },
  dot:{ width:22, height:22, backgroundColor:'#FFFFFF', borderRadius:11, position:'absolute', right:'14%', bottom:'24%' },
  copy:{ paddingBottom:8 }, title:{ color:'#FFFFFF', fontSize:36, fontWeight:'600', letterSpacing:-1.8, lineHeight:40 },
  lede:{ color:'#D5DAF0', fontSize:14, lineHeight:21, marginTop:14, marginBottom:28, maxWidth:320 },
  actions:{ flexDirection:'row', gap:10 }, primary:{ flex:1, height:52, borderRadius:12, backgroundColor:'#FFFFFF', alignItems:'center', justifyContent:'center' },
  primaryText:{ color:Colors.navy, fontWeight:'700', fontSize:15 }, secondary:{ flex:1, height:52, borderRadius:12, borderWidth:1, borderColor:'#FFFFFF88', alignItems:'center', justifyContent:'center' }, secondaryText:{ color:'#FFFFFF', fontWeight:'700', fontSize:15 },
});
