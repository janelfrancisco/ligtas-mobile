import { BrandLogo } from '@/components/common/BrandLogo';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { OfficialMenu } from '@/components/layout/OfficialMenu';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { colors, fontFamily, typography } from '@/theme';
import { useOfficialAlerts } from '@/contexts/OfficialAlertsContext';
import { useEmergencyMode } from '@/contexts/EmergencyModeContext';

export function BarangayOfficialHeader() {
  const { active } = useEmergencyMode();
  const [menuVisible, setMenuVisible] = useState(false);
  const insets = useSafeAreaInsets();
  const router = useRouter(); const { unreadCount } = useOfficialAlerts();
  return <View style={[styles.header, { paddingTop: insets.top }]}><View style={styles.brandRow}><Pressable accessibilityRole="button" accessibilityLabel="Open menu" onPress={() => setMenuVisible(true)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="menu" size={26} color={colors.text.inverse} /></Pressable><BrandLogo width={44} onDark /><Text style={styles.role} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>{active ? 'Barangay Official · Emergency Mode' : 'Barangay Official'}</Text></View><Pressable accessibilityRole="button" accessibilityLabel={`Open alerts, ${unreadCount} unread`} onPress={() => router.push('/official/alerts')} style={styles.notify}><Ionicons name="notifications-outline" size={20} color={colors.text.inverse} />{unreadCount ? <View style={styles.badge}><Text style={styles.badgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text></View> : null}</Pressable><OfficialMenu visible={menuVisible} onClose={() => setMenuVisible(false)} /></View>;
}
const styles = StyleSheet.create({ header:{minHeight:58,paddingHorizontal:16,paddingBottom:11,backgroundColor:colors.primary,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},brandRow:{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',gap:9,marginRight:8},brand:{...typography.styles.body,fontFamily:fontFamily.bold,fontSize:19,lineHeight:22,color:colors.text.inverse},role:{...typography.styles.body,fontFamily:fontFamily.semibold,fontSize:14,lineHeight:20,color:colors.text.inverse,flex:1,minWidth:0},notify:{flexShrink:0,width:44,height:44,borderRadius:22,alignItems:'center',justifyContent:'center',backgroundColor:'rgba(255,255,255,0.18)',position:'relative'},badge:{position:'absolute',right:-4,top:-4,minWidth:16,height:16,paddingHorizontal:3,borderRadius:8,alignItems:'center',justifyContent:'center',backgroundColor:'#DC2626',borderWidth:1,borderColor:colors.primary},badgeText:{...typography.styles.caption,fontFamily:fontFamily.bold,fontSize:9,lineHeight:12,color:colors.text.inverse} });
