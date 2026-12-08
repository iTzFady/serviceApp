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
import { Link, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useContext, useState } from "react";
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
import Toast from "react-native-toast-message";
const logo = require("../assets/images/logo.png");
const apiUrl = process.env.EXPO_PUBLIC_API_URL;

export default function LoginPage() {
  const router = useRouter();
  const { setToken } = useToken();
  const { updateUser } = useUser();
  const api = useApi();
  const [showPassword, setShowPassword] = useState(true);
  const { colorScheme } = useContext(ThemeContext);
  const [loading, setLoading] = useState(false);
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({
    defaultValues: {
      Email: "",
      Password: "",
    },
  });
  const onSubmit = (data) => {
    setLoading(true);
    api
      .post("/api/user/login", data)
      .then(async (res) => {
        if (res.data.code === "LOGIN_SUCCESSFUL") {
          await setToken(res.data.token);
          updateUser(res.data.user);
          Toast.show({
            type: "success",
            text1: "نجحت العملية",
            text2: "تم تسجيل الدخول بنجاح",
            text1Style: {
              textAlign: "right",
            },
            text2Style: {
              textAlign: "right",
            },
          });
          await registerForPushNotificationsAsync(apiUrl, res.data.token);
          router.replace("/");
        }
      })
      .catch((err) => {
        const code = err.response?.data.code;
        if (code === "INVALID_CREDENTIALS") {
          Toast.show({
            type: "error",
            text1: "تعذّر تسجيل الدخول",
            text2:
              "يرجى التأكد من إدخال البريد الإلكتروني وكلمة المرور بشكل صحيح.",
            text1Style: {
              textAlign: "right",
            },
            text2Style: {
              textAlign: "right",
            },
          });
        } else if (code === "EMAIL_NOT_CONFIRMED") {
          Toast.show({
            type: "error",
            text1: "تعذّر تسجيل الدخول",
            text2: "يرجى تأكيد بريدك الإلكتروني قبل تسجيل الدخول.",
            text1Style: {
              textAlign: "right",
            },
            text2Style: {
              textAlign: "right",
            },
          });
        } else if (code === "USER_BANNED") {
          Toast.show({
            type: "error",
            text1: "تم حظر الحساب",
            text2: "يرجى التواصل مع فريق الدعم للحصول على المساعدة.",
            text1Style: {
              textAlign: "right",
            },
            text2Style: {
              textAlign: "right",
            },
          });
        } else if (code === "EMAIL_CONFIRMATION_RESENT") {
          Toast.show({
            type: "info",
            text1: "تنبيه",
            text2:
              "رابط تأكيد البريد الإلكتروني قد انتهت صلاحيته. تم إرسال رابط جديد إلى بريدك الإلكتروني",
            text1Style: {
              textAlign: "right",
            },
            text2Style: {
              textAlign: "right",
            },
          });
        } else {
          Toast.show({
            type: "error",
            text1: "حدث خطأ غير متوقع",
            text2: "يرجى المحاولة مرة أخرى لاحقًا.",
            text1Style: {
              textAlign: "right",
            },
            text2Style: {
              textAlign: "right",
            },
          });
        }
      })
      .finally(() => setLoading(false));
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View>
        <ScrollView>
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
          >
            <Image source={logo} style={styles.logo} />
            <Controller
              control={control}
              name="Email"
              rules={{
                required: "البريد الالكتروني مطلوب",
                pattern: {
                  value: /\S+@\S+\.\S+/,
                  message: "اكتب بريد الكتروني صحيح",
                },
              }}
              render={({ field: { onChange, value } }) => (
                <InputField
                  text={"البريد الالكتروني"}
                  icon={<FontAwesome name="user-o" size={24} color="black" />}
                  autoCapitalize="none"
                  autoComplete="email"
                  inputMode="email"
                  keyboardType="email-address"
                  placeholder="اكتب بريدك الالكتروني"
                  onChangeText={onChange}
                  value={value}
                />
              )}
            />
            <Controller
              control={control}
              name="Password"
              rules={{ required: "برجاء كتابة كلمة المرور", minLength: 6 }}
              render={({ field: { onChange, value } }) => (
                <InputField
                  text={"كلمة السر"}
                  icon={
                    <TouchableOpacity
                      onPress={() => setShowPassword((prevState) => !prevState)}
                    >
                      <MaterialCommunityIcons
                        name={showPassword ? "eye-closed" : "eye-outline"}
                        size={24}
                        color="black"
                      />
                    </TouchableOpacity>
                  }
                  autoCapitalize="none"
                  autoComplete="none"
                  inputMode="text"
                  keyboardType="text"
                  placeholder="اكتب كلمة السر"
                  secureTextEntry={showPassword}
                  onChangeText={onChange}
                  value={value}
                />
              )}
            />
          </KeyboardAvoidingView>

          <Link style={styles.forgetPasswordLink} href="/forgotPassword">
            هل نسيت كلمة السر؟
          </Link>

          <View style={styles.buttonContainer}>
            <Button
              text="تسجيل الدخول"
              color="#fff"
              backgroundColor="rgba(127,186,78,1)"
              fontSize={24}
              onPressEvent={handleSubmit(onSubmit, (errors) => {
                const firstError = Object.values(errors)[0];
                if (firstError) {
                  Toast.show({
                    type: "error",
                    text1: " حدث خطا",
                    text2:
                      firstError.message || "يرجى التحقق من الحقول المطلوبة",
                    text1Style: {
                      textAlign: "right",
                    },
                    text2Style: {
                      textAlign: "right",
                    },
                  });
                }
              })}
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
