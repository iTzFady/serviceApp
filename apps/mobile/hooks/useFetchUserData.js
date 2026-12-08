import { useToken } from "@/context/TokenContext";
import { useUser } from "@/context/UserContext";
import NetInfo from "@react-native-community/netinfo";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, BackHandler } from "react-native";
import Toast from "react-native-toast-message";
import { useApi } from "./useApi";
export const useFetchUserData = () => {
  const { updateUser } = useUser();
  const { removeToken } = useToken();
  const [workers, setWorkers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const api = useApi();
  const router = useRouter();
  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      const netState = await NetInfo.fetch();
      if (!netState.isConnected) {
        Alert.alert(
          "لا يوجد اتصال بالإنترنت",
          "يرجى التحقق من اتصالك بالإنترنت. سيتم إغلاق التطبيق.",
          [{ text: "حسناً", onPress: () => BackHandler.exitApp() }]
        );
        return;
      }

      Promise.all([
        api.get("/api/user/me"),
        api.get("/api/user/workers"),
        api.get("/api/requests/getClientRequests"),
      ])
        .then(([me, workers, requests]) => {
          updateUser(me.data);
          setWorkers(workers.data);
          setRequests(requests.data);
        })
        .catch((err) => {
          Toast.show({
            type: "error",
            text1: "انتهت الجلسة",
            text2: "يجب تسجيل الدخول مرة أخرى لأن الجلسة انتهت.",
          });
          removeToken();
          router.replace("/login");
        })
        .finally(() => setLoading(false));
    };
    fetchData();
  }, []);
  return { workers, requests, loading, setRequests, setWorkers };
};
