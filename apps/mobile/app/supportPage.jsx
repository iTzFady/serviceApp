import Button from "@/components/Button";
import InputField from "@/components/InputField";
import { ThemeContext } from "@/context/ThemeContext";
import { useApi } from "@/hooks/useApi";
import { fonts } from "@/theme/fonts";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useContext, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Toast from "react-native-toast-message";
export default function RequestWorker() {
  const api = useApi();
  const [loading, setLoading] = useState(false);
  const { colorScheme } = useContext(ThemeContext);
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({
    mode: "onBlur",
    defaultValues: {
      name: "",
      email: "",
      subject: "",
      description: "",
    },
  });
  const router = useRouter();
  const onSubmit = (data) => {
    setLoading(true);
    api
      .post(
        "/api/support/send",
        {
          name: data.name,
          email: data.email,
          subject: data.subject,
          description: data.description,
        },
        {
          timeout: 0,
          headers: {
            "Content-Type": "application/json",
          },
        }
      )
      .then((res) => {
        Toast.show({
          type: "success",
          text1: "نجحت العملية",
          text2: "تم تسجيل الشكوي بنجاح",
          text1Style: {
            textAlign: "right",
          },
          text2Style: {
            textAlign: "right",
          },
        });
        router.replace("/");
      })
      .catch((err) => {
        Toast.show({
          type: "error",
          text1: "فشلت العملية",
          text2: "برجاء المحاولة في وقت لاحق",
          text1Style: {
            textAlign: "right",
          },
          text2Style: {
            textAlign: "right",
          },
        });
      })
      .finally(() => setLoading(false));
  };
  return (
    <View style={styles.safeArea}>
      <View style={styles.topStyle}>
        <View style={styles.topElement}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <MaterialIcons
              name="arrow-back-ios"
              size={20}
              color="rgba(0,0,0,1)"
            />
          </TouchableOpacity>
          <View style={{ flexDirection: "column", marginRight: 20 }}>
            <View
              style={{
                flexDirection: "row-reverse",
                gap: 5,
                alignItems: "center",
              }}
            >
              <MaterialIcons name="support-agent" size={24} color="black" />
              <Text style={styles.topText}>الدعم الفني</Text>
            </View>
            <Text style={styles.topSubText}>
              سيتم الرد علي حضرتكم علي البريد الالكتروني
            </Text>
          </View>
        </View>
      </View>
      <View style={styles.container}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={{ flex: 1 }}
          keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}
        >
          <ScrollView
            style={{ width: "100%" }}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 80, flexGrow: 1 }}
            keyboardShouldPersistTaps="handled"
          >
            <Controller
              control={control}
              name="name"
              rules={{
                required: "الاسم غير صالح",
              }}
              render={({ field: { onChange, value } }) => (
                <InputField
                  text={"الاسم"}
                  inputMode="text"
                  keyboardType="default"
                  placeholder="اكتب اسمك"
                  onChangeText={onChange}
                  value={value}
                  textStyle={{ fontFamily: fonts.light, fontSize: 15 }}
                  labelStyle={{ fontSize: 15 }}
                />
              )}
            />
            <Controller
              control={control}
              name="email"
              rules={{
                required: "البريد الالكتروني غير صالح",
                pattern: {
                  value: /\S+@\S+\.\S+/,
                  message: "البريد الالكتروني غير صالح",
                },
              }}
              render={({ field: { onChange, value } }) => (
                <InputField
                  text={"البريد الالكتروني"}
                  autoCapitalize="none"
                  autoComplete="email"
                  inputMode="email"
                  keyboardType="email-address"
                  placeholder="اكتب بريدك الالكتروني"
                  onChangeText={onChange}
                  value={value}
                  textStyle={{ fontFamily: fonts.light, fontSize: 15 }}
                  labelStyle={{ fontSize: 15 }}
                />
              )}
            />
            <Controller
              control={control}
              name="subject"
              rules={{
                required: "اكتب موضوع",
              }}
              render={({ field: { onChange, value } }) => (
                <InputField
                  text={"الموضوع"}
                  inputMode="text"
                  keyboardType="default"
                  placeholder="اكتب الموضوع"
                  onChangeText={onChange}
                  value={value}
                  textStyle={{ fontFamily: fonts.light, fontSize: 15 }}
                  labelStyle={{ fontSize: 15 }}
                />
              )}
            />
            <Controller
              control={control}
              rules={{
                required: "الوصف مطلوب",
              }}
              name="description"
              render={({ field: { onChange, value } }) => (
                <View style={styles.noteContainer}>
                  <Text style={styles.FieldLabel}>التفاصيل</Text>
                  <TextInput
                    style={styles.noteInput}
                    placeholder="اكتب المشكلة التي تواجهها بالتفصيل"
                    value={value}
                    onChangeText={onChange}
                    multiline
                    numberOfLines={5}
                    textAlignVertical="top"
                    placeholderTextColor="black"
                  />
                </View>
              )}
            />
          </ScrollView>
        </KeyboardAvoidingView>
        <View style={styles.submitButton}>
          <Button
            width="100%"
            height={40}
            text="ارسال "
            backgroundColor="rgba(159, 223, 105, 1)"
            color="#000"
            fontSize={20}
            borderRadius={5}
            onPressEvent={handleSubmit(onSubmit, (errors) => {
              const firstError = Object.values(errors)[0];
              if (firstError) {
                Toast.show({
                  type: "error",
                  text1: " حدث خطا",
                  text2: firstError.message || "يرجى التحقق من الحقول المطلوبة",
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
      </View>
      <StatusBar style={colorScheme === "dark" ? "light" : "dark"} />
    </View>
  );
}
const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  topStyle: {
    backgroundColor: "rgba(127, 186, 78, 1)",
    height: 100,
    borderTopWidth: 1,
  },
  topElement: {
    flexDirection: "row-reverse",
    alignItems: "center",
    width: "100%",
    position: "absolute",
    bottom: 5,
  },
  topText: {
    fontSize: 24,
    fontFamily: fonts.light,
    lineHeight: 35,
  },
  topSubText: {
    fontFamily: fonts.extraLight,
    fontSize: 13,
  },
  backButton: {
    position: "absolute",
    left: 15,
  },
  container: {
    flexDirection: "column",
    width: "100%",
    position: "relative",
    flex: 1,
  },

  FieldLabel: {
    fontFamily: fonts.medium,
    fontSize: 15,
    textAlign: "right",
    marginRight: 20,
  },
  noteContainer: {
    paddingHorizontal: 15,
  },
  noteInput: {
    borderRadius: 5,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.5)",
    minHeight: 70,
    fontSize: 14,
    fontFamily: fonts.light,
    textAlign: "right",
    padding: 10,
  },
  submitButton: {
    width: "100%",
    position: "absolute",
    padding: 15,
    bottom: 0,
    backgroundColor: "#Bde3e4",
  },
});
