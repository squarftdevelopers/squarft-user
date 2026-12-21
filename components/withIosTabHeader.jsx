import { Platform, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// NativeTabs leaves the screen header to each route.
export default function withIosTabHeader(Screen, title, { profile = false } = {}) {
    if (Platform.OS !== "ios") return Screen;

    return function IosTabScreen(props) {
        return (
            <View style={{ flex: 1 }}>
                <SafeAreaView edges={["top", "left", "right"]} style={{ backgroundColor: profile ? "#F3F4F6" : "#fff" }}>
                    <Text
                        accessibilityRole="header"
                        style={{
                            paddingHorizontal: 20,
                            paddingVertical: 11,
                            fontSize: profile ? 22 : 17,
                            fontWeight: profile ? "700" : "600",
                            color: "#0F172A",
                            textAlign: profile ? "left" : "center",
                        }}
                    >
                        {title}
                    </Text>
                </SafeAreaView>
                <Screen {...props} />
            </View>
        );
    };
}
