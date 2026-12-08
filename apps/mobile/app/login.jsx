import Button from "@/components/Button";
import InputField from "@/components/InputField";
import { ThemeContext } from "@/context/ThemeContext";
import { useToken } from "@/context/TokenContext";
import { useUser } from "@/context/UserContext";
import { useApi } from "@/hooks/useApi";
import { fonts } from "@/theme/fonts";
import { registerForPushNotificationsAsync } from "@/utility/pushNotifications";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { Link, Redirect } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useContext, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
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
const logo = require("../assets/images/logo.png");
const apiUrl = process.env.EXPO_PUBLIC_API_URL;

export default function LoginPage() {
  const { token, setToken } = useToken();
  const { updateUser } = useUser();
  const api = useApi();
  const [passwordHidden, setPasswordHidden] = useState(true);
  const { colorScheme } = useContext(ThemeContext);
  const [loading, setLoading] = useState(false);
  const [failure, setFailure] = useState(null);
  const submitting = useRef(false);
  const passwordField = useRef(null);
  const { control, handleSubmit } = useForm({
    defaultValues: { Email: "", Password: "" },
  });

  const submit = handleSubmit(async ({ Email, Password }) => {
    if (submitting.current) return;
    submitting.current = true;
    setLoading(true);
    setFailure(null);
    try {
      const { data } = await api.post("/api/user/login", { Email: Email.trim(), Password });
      if (data.code !== "LOGIN_SUCCESSFUL" || typeof data.token !== "string" || !data.token.trim()) {
        setFailure("تعذر تسجيل الدخول. حاول مرة أخرى.");
        return;
      }

      await setToken(data.token);
      updateUser(data.user);
      void registerForPushNotificationsAsync(apiUrl, data.token).catch(() => {
        if (__DEV__) console.warn("Push notification registration failed.");
      });
    } catch (error) {
      const code = error.response?.data?.code;
      if (code === "INVALID_CREDENTIALS") {
        setFailure("البريد الإلكتروني أو كلمة المرور غير صحيحة.");
      } else if (code === "EMAIL_NOT_CONFIRMED" || Object.values(error.response?.data ?? {}).includes("EMAIL_NOT_CONFIRMED")) {
        setFailure("أكّد بريدك الإلكتروني قبل تسجيل الدخول.");
      } else if (code === "USER_BANNED") {
        setFailure("الحساب موقوف. تواصل مع فريق الدعم للمساعدة.");
      } else if (code === "EMAIL_CONFIRMATION_RESENT") {
        setFailure("أرسلنا رابط تأكيد جديدًا إلى بريدك الإلكتروني.");
      } else if (error.response?.status === 429) {
        setFailure("محاولات كثيرة. انتظر دقيقة ثم حاول مرة أخرى.");
      } else if (error.request && !error.response) {
        setFailure("تعذر الاتصال بالخدمة. تحقق من اتصالك وحاول مرة أخرى.");
      } else {
        setFailure("تعذر تسجيل الدخول. حاول مرة أخرى.");
      }
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  });

  if (token) return <Redirect href="/" />;

  return (
    <SafeAreaView style={styles.safeArea}>
      <View>
        <ScrollView keyboardShouldPersistTaps="handled">
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
          >
            <Image source={logo} style={styles.logo} />
            <Controller
              control={control}
              name="Email"
              rules={{
                required: "البريد الالكتروني مطلوب",
                validate: (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) || "أدخل بريدًا إلكترونيًا صحيحًا.",
              }}
              render={({ field: { onChange, value }, fieldState }) => (
                <InputField
                  text={"البريد الالكتروني"}
                  icon={<FontAwesome name="user-o" size={24} color="black" />}
                  autoCapitalize="none"
                  autoComplete="email"
                  autoCorrect={false}
                  error={fieldState.error?.message}
                  returnKeyType="next"
                  onSubmitEditing={() => passwordField.current?.focus()}
                  inputMode="email"
                  keyboardType="email-address"
                  placeholder="اكتب بريدك الالكتروني"
                  onChangeText={(value) => { setFailure(null); onChange(value); }}
                  value={value}
                />
              )}
            />
            <Controller
              control={control}
              name="Password"
              rules={{ required: "برجاء كتابة كلمة المرور", minLength: 6 }}
              render={({ field: { onChange, value }, fieldState }) => (
                <InputField
                  text={"كلمة السر"}
                  icon={
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel={passwordHidden ? "إظهار كلمة المرور" : "إخفاء كلمة المرور"}
                      hitSlop={12}
                      onPress={() => setPasswordHidden((value) => !value)}
                    >
                      <MaterialCommunityIcons
                        name={passwordHidden ? "eye-closed" : "eye-outline"}
                        size={24}
                        color="black"
                      />
                    </TouchableOpacity>
                  }
                  autoCapitalize="none"
                  inputRef={passwordField}
                  autoComplete="current-password"
                  autoCorrect={false}
                  error={fieldState.error?.message}
                  returnKeyType="go"
                  onSubmitEditing={submit}
                  inputMode="text"
                  keyboardType="text"
                  placeholder="اكتب كلمة السر"
                  secureTextEntry={passwordHidden}
                  onChangeText={(value) => { setFailure(null); onChange(value); }}
                  value={value}
                />
              )}
            />
          </KeyboardAvoidingView>

          <Link style={styles.forgetPasswordLink} href="/forgotPassword">
            هل نسيت كلمة السر؟
          </Link>

          {failure && <Text accessibilityLiveRegion="assertive" style={styles.failure}>{failure}</Text>}
          <View style={styles.buttonContainer}>
            <Button
              text="تسجيل الدخول"
              color="#fff"
              backgroundColor="#235833"
              fontSize={24}
              onPressEvent={submit}
              loading={loading}
            />
          </View>
          <View
            style={{
              flexDirection: "row-reverse",
              marginHorizontal: "auto",
            }}
          >
            <Text style={styles.registerLink}>ليس لديك حساب؟</Text>
            <Link style={styles.registerLink} href="/register">
              سجل الان
            </Link>
          </View>
        </ScrollView>
      </View>
      <StatusBar style={colorScheme === "dark" ? "light" : "dark"} />
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  failure: { color: "#8b2020", fontFamily: fonts.medium, textAlign: "center", marginHorizontal: 20, marginTop: 10 },

  safeArea: {
    flex: 1,
    justifyContent: "center",
  },

  logo: {
    marginHorizontal: "auto",
  },
  buttonContainer: {
    marginHorizontal: "auto",
    paddingHorizontal: 20,
    width: "100%",
    padding: 20,
  },
  forgetPasswordLink: {
    color: "#214503",
    fontFamily: fonts.light,
    fontSize: 12,
    marginRight: 18,
    textAlign: "right",
    flex: 1,
  },
  error: {
    color: "red",
    marginTop: 5,
    marginLeft: 25,
    flex: 1,
  },
  registerLink: {
    color: "#214503",
    fontFamily: "Cairo_300Light",
    fontSize: 14,
    marginLeft: 5,
  },
});
