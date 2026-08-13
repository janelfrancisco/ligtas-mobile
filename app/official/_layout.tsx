import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fontFamily } from '@/theme';
export default function OfficialLayout(){const insets=useSafeAreaInsets();return <Tabs screenOptions={{headerShown:false,tabBarActiveTintColor:colors.primary,tabBarInactiveTintColor:colors.text.secondary,tabBarStyle:[styles.bar,{height:70+insets.bottom,paddingBottom:insets.bottom}],tabBarLabelStyle:styles.label}}><Tabs.Screen name="dashboard" options={{title:'Dashboard',tabBarIcon:({color,size})=><Ionicons name="grid" color={color} size={size}/>}}/><Tabs.Screen name="reports" options={{title:'Reports',tabBarIcon:({color,size})=><Ionicons name="document-text" color={color} size={size}/>}}/><Tabs.Screen name="evacuation" options={{title:'Evacuation',tabBarIcon:({color,size})=><Ionicons name="home" color={color} size={size}/>}}/><Tabs.Screen name="profile" options={{title:'Profile',tabBarIcon:({color,size})=><Ionicons name="person" color={color} size={size}/>}}/></Tabs>}
const styles=StyleSheet.create({bar:{backgroundColor:colors.background.default,borderTopColor:colors.border.default,borderTopWidth:1},label:{fontFamily:fontFamily.medium,fontSize:11,lineHeight:14}});
