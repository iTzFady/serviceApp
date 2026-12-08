import { Ionicons } from "@expo/vector-icons";
import { fonts } from "@/theme/fonts";
import type { ComponentProps } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

type Props = {
  icon: ComponentProps<typeof Ionicons>["name"];
  title: string;
  description?: string;
  action?: { label: string; onPress: () => void };
};

export default function ScreenState({ icon, title, description, action }: Props) {
  return (
    <View style={styles.container}>
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <Ionicons name={icon} size={36} color="#1d5550" />
      </View>
      <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.title}>{title}</Text>
      {description && <Text style={styles.description}>{description}</Text>}
      {action && (
        <Pressable accessibilityRole="button" onPress={action.onPress} style={styles.button}>
          <Text style={styles.buttonText}>{action.label}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, paddingHorizontal: 24, paddingVertical: 32, alignItems: "center", justifyContent: "center", gap: 8 },
  title: { color: "#153b37", fontFamily: fonts.bold, fontSize: 19, textAlign: "center", writingDirection: "rtl" },
  description: { color: "#28524c", fontFamily: fonts.regular, fontSize: 15, textAlign: "center", writingDirection: "rtl", maxWidth: 320 },
  button: { justifyContent: "center", alignItems: "center", minHeight: 48, paddingHorizontal: 18, marginTop: 6, borderRadius: 8, backgroundColor: "#164e46" },
  buttonText: { color: "#fff", fontFamily: fonts.semiBold, textAlign: "center", writingDirection: "rtl" },
});
