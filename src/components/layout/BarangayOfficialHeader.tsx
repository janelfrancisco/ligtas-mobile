import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { colors, fontFamily, typography } from '@/theme';
import { useOfficialAlerts } from '@/contexts/OfficialAlertsContext';

export function BarangayOfficialHeader() {
  const insets = useSafeAreaInsets();
  const router = useRouter(); const { unreadCount } = useOfficialAlerts();
  return <View style={[styles.header, { paddingTop: insets.top }]}><View style={styles.brandRow}><Ionicons name="shield-checkmark" size={24} color={colors.text.inverse} /><View><Text style={styles.brand}>LigTAS</Text><Text style={styles.role}>Barangay Official</Text></View></View><Pressable accessibilityRole="button" accessibilityLabel={`Open alerts, ${unreadCount} unread`} onPress={() => router.push('/official/alerts')} style={styles.notify}><Ionicons name="notifications-outline" size={20} color={colors.text.inverse} />{unreadCount ? <View style={styles.badge}><Text style={styles.badgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text></View> : null}</Pressable></View>;
}
const styles = StyleSheet.create({ header:{minHeight:58,paddingHorizontal:16,paddingBottom:11,backgroundColor:colors.primary,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},brandRow:{flexDirection:'row',alignItems:'center',gap:9},brand:{...typography.styles.body,fontFamily:fontFamily.bold,fontSize:19,lineHeight:22,color:colors.text.inverse},role:{...typography.styles.caption,fontFamily:fontFamily.medium,fontSize:12,lineHeight:16,color:'#DBEAFE'},notify:{width:44,height:44,borderRadius:22,alignItems:'center',justifyContent:'center',backgroundColor:'rgba(255,255,255,0.18)',position:'relative'},badge:{position:'absolute',right:-4,top:-4,minWidth:16,height:16,paddingHorizontal:3,borderRadius:8,alignItems:'center',justifyContent:'center',backgroundColor:'#DC2626',borderWidth:1,borderColor:colors.primary},badgeText:{...typography.styles.caption,fontFamily:fontFamily.bold,fontSize:9,lineHeight:12,color:colors.text.inverse} });
