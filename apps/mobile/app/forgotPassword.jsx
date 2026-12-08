import Button from "@/components/Button";
import InputField from "@/components/InputField";
import { useApi } from "@/hooks/useApi";
import { fonts } from "@/theme/fonts";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";

const logo = require("../assets/images/logo.png");

export default function ForgotPasswordPage() {
  const api = useApi();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  const handleRequestReset = async () => {
    if (!email) {
      Toast.show({
        type: "error",
        text1: "البريد الإلكتروني مطلوب",
        text2: "يرجى إدخال بريدك الإلكتروني لإرسال رابط إعادة التعيين.",
        text1Style: { textAlign: "right" },
        text2Style: { textAlign: "right" },
      });
      return;
    }

    try {
      setLoading(true);
      await api.post("/api/user/forgot-password", { email: email });

      Toast.show({
        type: "success",
        text1: "تم إرسال الرابط بنجاح",
        text2: "تحقق من بريدك الإلكتروني لإعادة تعيين كلمة المرور.",
        text1Style: { textAlign: "right" },
        text2Style: { textAlign: "right" },
      });
    } catch (err) {
      if (__DEV__) console.warn("Application action failed.");
      Toast.show({
        type: "error",
        text1: "حدث خطأ",
        text2: "تعذر إرسال رابط إعادة التعيين. حاول مجددًا لاحقًا.",
        text1Style: { textAlign: "right" },
        text2Style: { textAlign: "right" },
      });
    } finally {
      setLoading(false);
      router.replace("/login");
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View>
        <ScrollView>
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
          >
            <Image source={logo} style={styles.logo} />
            <Text style={styles.title}>إعادة تعيين كلمة المرور</Text>

            <Text style={styles.subText}>
              أدخل بريدك الإلكتروني وسنرسل لك رابطًا لإعادة تعيين كلمة المرور.
            </Text>

            <InputField
              text="البريد الإلكتروني"
              icon={<FontAwesome name="envelope-o" size={24} color="black" />}
              placeholder="example@email.com"
              autoCapitalize="none"
              autoComplete="email"
              inputMode="email"
              keyboardType="email-address"
              onChangeText={setEmail}
              value={email}
            />
          </KeyboardAvoidingView>

          <View style={styles.buttonContainer}>
            <Button
              text="إرسال رابط إعادة التعيين"
              color="#fff"
              backgroundColor="rgba(127,186,78,1)"
              fontSize={22}
              onPressEvent={handleRequestReset}
              loading={loading}
            />
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    justifyContent: "center",
  },
  logo: {
    marginHorizontal: "auto",
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 22,
    textAlign: "center",
    marginVertical: 20,
    color: "#214503",
  },
  subText: {
    fontFamily: fonts.light,
    fontSize: 14,
    textAlign: "center",
    marginBottom: 20,
    color: "#666",
    marginHorizontal: 30,
  },
  buttonContainer: {
    marginTop: 20,
    paddingHorizontal: 20,
  },
});
