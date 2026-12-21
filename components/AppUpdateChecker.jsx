import Constants from "expo-constants";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Linking,
    Modal,
    Platform,
    Pressable,
    Text,
    View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { checkAppVersion } from "../services/appVersionApi";

const ANDROID_MARKET_URL = "market://details?id=com.squarft.user";

export default function AppUpdateChecker({ enabled }) {
    const [update, setUpdate] = useState(null);
    const [visible, setVisible] = useState(false);
    const [openingStore, setOpeningStore] = useState(false);

    useEffect(() => {
        if (!enabled || !["android", "ios"].includes(Platform.OS)) return undefined;

        let isMounted = true;
        const currentVersion = Constants.expoConfig?.version;
        if (!currentVersion) {
            console.error("App update check skipped: the installed app version is unavailable");
            return undefined;
        }

        checkAppVersion({ platform: Platform.OS, currentVersion })
            .then((result) => {
                if (!isMounted || !result.updateAvailable) return;
                setUpdate(result);
                setVisible(true);
            })
            .catch((error) => {
                if (isMounted) console.error("App update check failed:", error);
            });

        return () => {
            isMounted = false;
        };
    }, [enabled]);

    const openStore = async () => {
        if (!update?.storeUrl || openingStore) return;
        setOpeningStore(true);

        try {
            if (Platform.OS === "android") {
                try {
                    await Linking.openURL(ANDROID_MARKET_URL);
                    return;
                } catch {
                    await Linking.openURL(update.storeUrl);
                    return;
                }
            }
            await Linking.openURL(update.storeUrl);
        } catch (error) {
            console.error("Unable to open the app store:", error);
            Alert.alert("Unable to open store", "Please try updating SquarFT from your app store.");
        } finally {
            setOpeningStore(false);
        }
    };

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            statusBarTranslucent
            onRequestClose={() => setVisible(false)}
        >
            <View className="flex-1 items-center justify-center bg-black/55 px-6">
                <View className="w-full max-w-[380px] rounded-3xl bg-white px-6 pb-5 pt-7">
                    <View className="mb-4 h-14 w-14 items-center justify-center self-center rounded-2xl bg-[#F0EEFF]">
                        <Ionicons name="cloud-download-outline" size={29} color="#4A43EC" />
                    </View>
                    <Text className="text-center text-xl font-manrope-extrabold text-[#171923]">
                        Update available
                    </Text>
                    <Text className="mt-2 text-center text-sm font-manrope-regular leading-5 text-[#6B7280]">
                        A newer version of SquarFT is ready. Update now for the latest improvements.
                    </Text>
                    {!!update?.latestVersion && (
                        <Text className="mt-2 text-center text-xs font-manrope-semibold text-[#4A43EC]">
                            Version {update.latestVersion}
                        </Text>
                    )}

                    <Pressable
                        accessibilityRole="button"
                        onPress={openStore}
                        disabled={openingStore}
                        className="mt-6 min-h-12 flex-row items-center justify-center rounded-xl bg-[#4A43EC] px-4"
                    >
                        {openingStore
                            ? <ActivityIndicator size="small" color="#FFFFFF" />
                            : <Text className="text-sm font-manrope-bold text-white">Update Now</Text>}
                    </Pressable>
                    <Pressable
                        accessibilityRole="button"
                        onPress={() => setVisible(false)}
                        className="mt-2 min-h-11 items-center justify-center rounded-xl px-4"
                    >
                        <Text className="text-sm font-manrope-bold text-[#697083]">Maybe Later</Text>
                    </Pressable>
                </View>
            </View>
        </Modal>
    );
}
