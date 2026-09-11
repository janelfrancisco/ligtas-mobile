import { StyleSheet, Text, View } from "react-native";

import { AppHeader } from "@/components/layout/AppHeader";

export default function EvacuationScreen() {
  return (
    <View style={styles.container}>
      <AppHeader title="Evacuation" />
      <View style={styles.body}>
        <Text style={styles.title}>Evacuation map</Text>
        <Text style={styles.subtitle}>
          Ang evacuation map ay available lang sa mobile app (Android/iOS) sa
          ngayon.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  body: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  title: { fontSize: 18, fontWeight: "600", marginBottom: 8 },
  subtitle: { fontSize: 14, textAlign: "center", color: "#666" },
});
