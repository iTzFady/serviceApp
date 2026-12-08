import { useApi } from "@/hooks/useApi";
import { fonts } from "@/theme/fonts";
import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import Toast from "react-native-toast-message";
export default function ConfirmEmail() {
  const { token, email } = useLocalSearchParams();
  const [status, setStatus] = useState("error");
  const api = useApi();
  const router = useRouter();
  useEffect(() => {
    const verify = async () => {
      api
        .get(
          `https://serviceapp.runasp.net/api/user/confirm-email?token=${token}&email=${email}`
        )
        .then((res) => {
          if (res.data.code === "EMAIL_CONFIRMED_SUCCESSFULLY") {
            setStatus("success");
          }
        })
        .catch((err) => {
          const code = err.response.data.code;
          if (code === "EMAIL_ALREADY_CONFIRMED") {
            Toast.show({
              type: "error",
              text1: "حدث خطأ",
              text2: "تم تأكيد البريد الإلكتروني مسبقًا",
              text1Style: { textAlign: "right" },
              text2Style: { textAlign: "right" },
            });
          } else if (code === "EXPIRED_TOKEN") {
            Toast.show({
              type: "error",
              text1: "حدث خطأ",
              text2: "انتهت صلاحية الرمز",
              text1Style: { textAlign: "right" },
              text2Style: { textAlign: "right" },
            });
          } else {
            Toast.show({
              type: "error",
              text1: "حدث خطأ",
              text2: "تعذر تأكيد البريد الالكتروني. حاول مجددًا لاحقًا.",
              text1Style: { textAlign: "right" },
              text2Style: { textAlign: "right" },
            });
          }
          setStatus("error");
        })
        .catch(() =>
          setTimeout(() => {
            router.replace("/login");
          }, 3000)
        );
    };
    if (token && email) verify();
  }, [token, email]);

  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
      {status === "loading" && (
        <>
          <ActivityIndicator size="large" />
          <Text style={{ fontFamily: fonts.medium }}>جاري تأكيد البريد...</Text>
        </>
      )}
      {status === "success" && (
        <>
          <Feather name="check-circle" size={28} color="green" />
          <Text
            style={{ color: "green", fontFamily: fonts.medium, fontSize: 20 }}
          >
            تم التأكيد بنجاح
          </Text>
        </>
      )}
      {status === "error" && (
        <>
          <Feather name="x-circle" size={28} color="red" />
          <Text
            style={{ color: "red", fontFamily: fonts.medium, fontSize: 20 }}
          >
            رابط غير صالح
          </Text>
        </>
      )}
    </View>
  );
}
