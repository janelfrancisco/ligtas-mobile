import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fontFamily, typography } from '@/theme';

export function BarangayOfficialHeader() {
  const insets = useSafeAreaInsets();
  return <View style={[styles.header, { paddingTop: insets.top }]}><View style={styles.brandRow}><Ionicons name="shield-checkmark" size={24} color={colors.text.inverse} /><View><Text style={styles.brand}>LigTAS</Text><Text style={styles.role}>Barangay Official</Text></View></View><View style={styles.notify}><Ionicons name="notifications-outline" size={20} color={colors.text.inverse} /></View></View>;
}
const styles = StyleSheet.create({ header:{minHeight:58,paddingHorizontal:16,paddingBottom:11,backgroundColor:colors.primary,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},brandRow:{flexDirection:'row',alignItems:'center',gap:9},brand:{...typography.styles.body,fontFamily:fontFamily.bold,fontSize:19,lineHeight:22,color:colors.text.inverse},role:{...typography.styles.caption,fontFamily:fontFamily.medium,fontSize:10,lineHeight:13,color:'#DBEAFE'},notify:{width:34,height:34,borderRadius:17,alignItems:'center',justifyContent:'center',backgroundColor:'rgba(255,255,255,0.18)'} });
