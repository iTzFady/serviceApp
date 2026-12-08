import Button from "@/components/Button";
import InputField from "@/components/InputField";
import { useApi } from "@/hooks/useApi";
import { fonts } from "@/theme/fonts";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";

const logo = require("../../assets/images/logo.png");

export default function ResetPasswordPage() {
  const api = useApi();
  const router = useRouter();
  const { token } = useLocalSearchParams();
  const [showPassword, setShowPassword] = useState(true);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);

  const handleReset = async () => {
    if (!password || !confirm) {
      Toast.show({
        type: "error",
        text1: "كلمة المرور مطلوبة",
        text2: "يرجى إدخال كلمة مرور جديدة وتأكيدها.",
        text1Style: { textAlign: "right" },
        text2Style: { textAlign: "right" },
      });
      return;
    }

    if (password !== confirm) {
      Toast.show({
        type: "error",
        text1: "كلمات المرور غير متطابقة",
        text2: "تأكد من تطابق كلمتي المرور.",
        text1Style: { textAlign: "right" },
        text2Style: { textAlign: "right" },
      });
      return;
    }

    try {
      setLoading(true);
      await api.post("/api/user/reset-password", { newPassword: password, confirmPassword: confirm }, {
        params: { token },
      });

      Toast.show({
        type: "success",
        text1: "تمت العملية بنجاح",
        text2: "تم تغيير كلمة المرور بنجاح.",
        text1Style: { textAlign: "right" },
        text2Style: { textAlign: "right" },
      });
      router.replace("/login");
    } catch {
      Toast.show({
        type: "error",
        text1: "حدث خطأ",
        text2: "تعذر إعادة تعيين كلمة المرور. حاول مجددًا لاحقًا.",
        text1Style: { textAlign: "right" },
        text2Style: { textAlign: "right" },
      });
    } finally {
      setLoading(false);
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

            <InputField
              text="كلمة المرور الجديدة"
              icon={
                <TouchableOpacity onPress={() => setShowPassword((p) => !p)}>
                  <MaterialCommunityIcons
                    name={showPassword ? "eye-closed" : "eye-outline"}
                    size={24}
                    color="black"
                  />
                </TouchableOpacity>
              }
              secureTextEntry={showPassword}
              placeholder="أدخل كلمة المرور الجديدة"
              onChangeText={setPassword}
              value={password}
            />

            <InputField
              text="تأكيد كلمة المرور"
              icon={
                <MaterialCommunityIcons
                  name="lock-check"
                  size={24}
                  color="black"
                />
              }
              secureTextEntry={showPassword}
              placeholder="أعد إدخال كلمة المرور"
              onChangeText={setConfirm}
              value={confirm}
            />
          </KeyboardAvoidingView>
          <View style={styles.buttonContainer}>
            <Button
              text="تغيير كلمة المرور"
              color="#fff"
              backgroundColor="rgba(127,186,78,1)"
              fontSize={24}
              onPressEvent={handleReset}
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
  buttonContainer: {
    marginTop: 20,
    paddingHorizontal: 20,
  },
});
