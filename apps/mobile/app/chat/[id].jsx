import ScreenState from "@/components/ScreenState";
import { useWorkerProfile } from "@/hooks/useWorkerProfile";
import Message from "@/components/Message";
import TypingBubble from "@/components/TypingBubble";
import { useToken } from "@/context/TokenContext";
import { useUser } from "@/context/UserContext";
import useChatHub from "@/hooks/useChatHub";
import { fonts } from "@/theme/fonts";
import { centerContainer, shadow } from "@/theme/styles";
import { MaterialIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated as anim,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Animated, { LinearTransition } from "react-native-reanimated";

const defaultProfilePic = require("@/assets/images/default-profile.png");
const apiUrl = process.env.EXPO_PUBLIC_API_URL;

export default function ChatScreen() {
  const { id } = useLocalSearchParams();
  const { token } = useToken();
  const { user } = useUser();
  const [text, setText] = useState("");
  const { worker, failure, retry } = useWorkerProfile(id);
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const messagesRef = useRef(null);
  const router = useRouter();
  const scale = new anim.Value(1);

  const open = (url) => {
    setSelectedImage({ uri: url });
    setVisible(true);
    anim
      .spring(scale, {
        toValue: 1,
        useNativeDriver: true,
      })
      .start();
  };
  const close = () => {
    anim
      .spring(scale, {
        toValue: 0.8,
        useNativeDriver: true,
      })
      .start(() => setVisible(false));
  };
  const {
    messages,
    isTyping,
    sendMessage,
    sending,
    sendTyping,
    sendFileMessage,
    messagesLoading,
    historyFailed,
    retryHistory,
    imageUploading,
  } = useChatHub({
    apiUrl,
    token,
    userId: user?.id,
    receiverId: id,
  });
  useEffect(() => {
    if (messages.length > 0 && messagesRef.current) {
      messagesRef.current.scrollToEnd({ animated: true });
    }
  }, [messages]);
  const handleTyping = async (value) => {
    setText(value);
    sendTyping();
  };
  const renderItem = useCallback(
    ({ item }) => (
      <Message
        key={item.id}
        item={item}
        user={user}
        apiUrl={apiUrl}
        openImage={open}
      />
    ),
    [user]
  );
  if (failure)
    return (
      <ScreenState
        icon={failure === "missing" ? "person-outline" : "cloud-offline-outline"}
        title={failure === "missing" ? "الملف الشخصي غير موجود" : "تعذر تحميل الملف الشخصي"}
        action={failure === "missing"
          ? { label: "العودة إلى الرئيسية", onPress: () => router.replace("/") }
          : { label: "حاول مرة أخرى", onPress: retry }}
      />
    );
  if (!worker)
    return <ActivityIndicator size="large" style={centerContainer} />;
  return (
    <View style={styles.container}>
      <View style={styles.topStyle}>
        <View style={styles.topElement}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="رجوع"
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <MaterialIcons
              name="arrow-back-ios"
              size={20}
              color="rgba(0,0,0,1)"
            />
          </TouchableOpacity>
          <View style={styles.contactInfo}>
            <Image
              style={styles.profilePic}
              alt="Profile Picture"
              resizeMode="cover"
              source={
                worker.profilePictureUrl
                  ? { uri: `${apiUrl}${worker.profilePictureUrl}` }
                  : defaultProfilePic
              }
            />
            <Text style={styles.topText}>{worker.name} </Text>
          </View>
        </View>
      </View>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        {messagesLoading ? (
          <ActivityIndicator size="small" style={centerContainer} />
        ) : historyFailed && !messages.length ? (
          <ScreenState icon="cloud-offline-outline" title="تعذر تحميل المحادثة" action={{ label: "حاول مرة أخرى", onPress: retryHistory }} />
        ) : messages.length ? (
          <Animated.FlatList
            ref={messagesRef}
            data={messages}
            renderItem={renderItem}
            itemLayoutAnimation={LinearTransition}
            windowSize={10}
            maxToRenderPerBatch={10}
            initialNumToRender={20}
            removeClippedSubviews
            onEndReachedThreshold={0.1}
            style={{ flex: 1, padding: 10 }}
            contentContainerStyle={{ paddingBottom: 10 }}
          />
        ) : (
          <ScreenState icon="chatbubbles-outline" title="لا توجد رسائل بعد" description="اكتب رسالة لبدء المحادثة." />
        )}
        {isTyping && <TypingBubble />}
        <View style={styles.bottomStyle}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="إرسال الرسالة"
            onPress={async () => {
              if (await sendMessage(text)) setText((current) => current === text ? "" : current);
            }}
            disabled={loading || sending || !text.trim()}
          >
            <MaterialIcons name="send" size={24} color="black" />
          </TouchableOpacity>
          <TextInput
            style={styles.textInput}
            value={text}
            placeholder="اكتب رسالة..."
            accessibilityLabel="الرسالة"
            maxLength={4000}
            onChangeText={handleTyping}
            returnKeyType="send"
            enterKeyHint="send"
          />
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="إرفاق صورة" onPress={sendFileMessage} disabled={imageUploading}>
            {imageUploading ? (
              <ActivityIndicator color="black" />
            ) : (
              <MaterialIcons name="insert-photo" size={24} color="black" />
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
      {selectedImage && (
        <Modal visible={visible} transparent onRequestClose={close}>
          <Pressable style={styles.overlay} onPress={close}>
            <anim.Image
              source={selectedImage}
              style={[styles.fullImage]}
              resizeMode="contain"
            />
          </Pressable>
        </Modal>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  topStyle: {
    ...shadow,
    backgroundColor: "rgba(152, 152, 152, 1)",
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
    marginRight: 12,
    fontSize: 14,
    fontFamily: fonts.regular,
  },
  backButton: {
    position: "absolute",
    left: 15,
  },
  contactInfo: {
    flexDirection: "row-reverse",
    alignItems: "center",
    marginRight: 15,
  },
  profilePic: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 0.5,
  },
  bottomStyle: {
    ...shadow,
    flexDirection: "row-reverse",
    width: "100%",
    height: 70,
    paddingHorizontal: 10,
    gap: 10,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(152, 152, 152, 1)",
    borderBottomWidth: 1,
  },
  textInput: {
    ...shadow,
    height: 30,
    backgroundColor: "#fff",
    flex: 1,
    writingDirection: "rtl",
    padding: 10,
    paddingVertical: 0,
    borderRadius: 8,
    fontFamily: fonts.light,
  },
  message: {
    marginVertical: 4,
    padding: 10,
    borderRadius: 10,
    maxWidth: "80%",
  },
  sent: {
    alignSelf: "flex-end",
    backgroundColor: "#4CAF50",
  },
  received: {
    alignSelf: "flex-start",
    backgroundColor: "#2196F3",
  },

  thumbnail: {
    width: 150,
    height: 150,
    borderRadius: 10,
  },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.95)",
    justifyContent: "center",
    alignItems: "center",
  },
  fullImage: {
    width: "100%",
    height: "100%",
  },
});
