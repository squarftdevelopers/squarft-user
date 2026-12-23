import withIosTabHeader from "../../components/withIosTabHeader";
import { pickUpload } from "../../utils/pickUpload";
import {
    View, Text, TouchableOpacity,
    ScrollView, Alert, ActivityIndicator, Platform, RefreshControl,
} from "react-native";
import { useCallback, useState } from "react";
import * as ImageManipulator from "expo-image-manipulator";
import { Ionicons, MaterialCommunityIcons, Feather } from "@expo/vector-icons";
import { useDispatch, useSelector } from "react-redux";
import { router, useFocusEffect } from "expo-router";
import { logoutThunk, fetchProfileThunk, updateProfilePictureThunk } from "../../store/slices/authSlice";
import { profileApi } from "../../services/profileApi";
import { getProfileDisplay } from "../../services/profileDisplay";
import { AI_BASE_URL } from "../../services/config";
import SuccessNotice from "../../components/SuccessNotice";
import { ProfileSkeleton } from "../../components/SkeletonLoader";
import UserAvatar from "../../components/UserAvatar";

const cardShadow = {
    shadowColor: "#7a7878ff",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
};

function SectionLabel({ text }) {
    return (
        <Text style={{
            fontSize: 11, fontWeight: '700', color: '#9CA3AF',
            letterSpacing: 1, marginHorizontal: 20,
            marginTop: 24, marginBottom: 8,
        }}>
            {text}
        </Text>
    );
}

function SettingsCard({ children, style }) {
    return (
        <View style={[{
            marginHorizontal: 16,
            backgroundColor: '#ffffffff',
            borderRadius: 16,
            overflow: 'hidden',
            ...cardShadow,
        }, style]}>
            {children}
        </View>
    );
}

function RowDivider() {
    return <View style={{ height: 2, backgroundColor: '#F3F4F6', marginLeft: 20, marginRight: 20 }} />;
}

function SettingsRow({ icon, iconBg, label, sublabel, sublabelColor, right, onPress, isLast }) {
    return (
        <>
            <TouchableOpacity
                onPress={onPress}
                disabled={!onPress}
                accessibilityRole={onPress ? "button" : undefined}
                activeOpacity={0.7}
                style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14 }}
            >
                <View style={{
                    width: 36, height: 36, borderRadius: 10,
                    backgroundColor: iconBg ?? '#EEF2FF',
                    alignItems: 'center', justifyContent: 'center',
                    marginRight: 12,
                }}>
                    {icon}
                </View>
                <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontWeight: '600', color: '#111827' }}>{label}</Text>
                    {sublabel ? (
                        <Text style={{ fontSize: 12, color: sublabelColor ?? '#9CA3AF', marginTop: 1 }}>{sublabel}</Text>
                    ) : null}
                </View>
                {right ?? <Ionicons name="chevron-forward" size={16} color="#9CA3AF" />}
            </TouchableOpacity>
            {!isLast && <RowDivider />}
        </>
    );
}

function Settings() {
    const dispatch = useDispatch();
    const [loggingOut, setLoggingOut] = useState(false);
    const [deletingAccount, setDeletingAccount] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [successMessage, setSuccessMessage] = useState("");

    const { profile, user, profileLoading, profileError, isLoggedIn, token, profilePictureLoading } = useSelector((state) => state.auth);

    useFocusEffect(useCallback(() => {
        if (isLoggedIn) dispatch(fetchProfileThunk());
    }, [isLoggedIn, dispatch]));

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        try {
            if (isLoggedIn) {
                await dispatch(fetchProfileThunk());
            }
        } finally {
            setRefreshing(false);
        }
    }, [dispatch, isLoggedIn]);

    const handleLogout = () => {
        Alert.alert('Logout', 'Are you sure you want to logout?', [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Logout', style: 'destructive', onPress: async () => {
                    setLoggingOut(true);
                    try {
                        await dispatch(logoutThunk()).unwrap();
                        router.replace('/(auth)/login');
                    } catch (error) {
                        Alert.alert('Logout failed', typeof error === 'string' ? error : 'Please try again.');
                    } finally {
                        setLoggingOut(false);
                    }
                },
            },
        ]);
    };

    const handleDeleteAccount = () => {
        Alert.alert(
            'Delete Account',
            'Are you sure you want to delete your account? This action is permanent and cannot be undone.',
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        setDeletingAccount(true);
                        try {
                            if (token) {
                                await profileApi.deleteAccount(token);
                            }
                            await dispatch(logoutThunk()).unwrap();
                            router.replace('/(auth)/login');
                        } catch (error) {
                            Alert.alert('Delete failed', typeof error === 'string' ? error : error?.message || 'Please try again.');
                        } finally {
                            setDeletingAccount(false);
                        }
                    },
                },
            ]
        );
    };

    const handleProfilePicturePick = async () => {
        if (profilePictureLoading) return;
        if (!isLoggedIn || !token) {
            Alert.alert("Login required", "Please login before updating your profile photo.");
            return;
        }

        try {


            const result = await pickUpload({
                mediaTypes: ["images"],
                // The native Android crop screen (UCrop) hides its "Done" button behind
                // the edge-to-edge system bars, so crop manually there instead.
                allowsEditing: Platform.OS === "ios",
                aspect: [1, 1],
                quality: 0.85,
            });

            if (result.canceled) return;

            const asset = result.assets?.[0];
            if (!asset?.uri) return;

            const actions = [];
            if (Platform.OS === 'android' && asset.width && asset.height) {
                const size = Math.min(asset.width, asset.height);
                actions.push({ crop: {
                    originX: Math.round((asset.width - size) / 2),
                    originY: Math.round((asset.height - size) / 2),
                    width: size, height: size,
                } });
            }
            actions.push({ resize: { width: 1024 } });
            // Normalize HEIC/PNG selections and keep multipart metadata consistent.
            const picture = await ImageManipulator.manipulateAsync(asset.uri, actions,
                { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG });
            await dispatch(updateProfilePictureThunk({
                uri: picture.uri, name: 'profile-picture.jpg', type: 'image/jpeg',
            })).unwrap();

            setSuccessMessage("Profile photo updated");
        } catch (error) {
            Alert.alert("Upload failed", (typeof error === "string" ? error : error?.message) || "Please try again.");
        }
    };

    const startCustomerSupportCall = () => {
        const phoneNumber = displayPhone;
        const name = displayName;

        if (!phoneNumber) {
            Alert.alert(
                'Phone number needed',
                'Please complete your profile phone number before starting a support call.'
            );
            return;
        }

        router.push({
            pathname: '/(screens)/voice-agent',
            params: {
                phoneNumber,
                name,
            },
        });
    };

    const display = getProfileDisplay(profile, user);
    const { name: displayName, phone: displayPhone, email: displayEmail, avatar: displayAvatar, branch } = display;

    if (profileLoading && !profile) return <ProfileSkeleton />;

    return (

        <View style={{ flex: 1, backgroundColor: '#F3F4F6' }}>
            <SuccessNotice message={successMessage} onHide={() => setSuccessMessage("")} />
            <View
                style={{
                    height: 1,
                    backgroundColor: '#e3dfdfff',
                    width: '100%',
                    marginVertical: 1,
                }}
            />
            <ScrollView
                alwaysBounceVertical={true}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#4A43EC"]} tintColor="#4A43EC" />}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 210 }}
            >

                {profileError ? (
                    <TouchableOpacity onPress={() => dispatch(fetchProfileThunk())} style={{ padding: 16 }}>
                        <Text style={{ color: '#DC2626' }}>{profileError} Tap to retry.</Text>
                    </TouchableOpacity>
                ) : null}
                <View style={{ alignItems: 'center', paddingTop: 30, paddingBottom: 2 }}>
                    <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={handleProfilePicturePick}
                        disabled={profilePictureLoading}
                        style={{ position: 'relative', marginBottom: 12, borderWidth: 5, borderColor: '#FFFFFF', borderRadius: 50, shadowColor: "#949193ff", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.07, shadowRadius: 30, elevation: 16 }}
                    >
                        <UserAvatar
                            uri={displayAvatar}
                            name={displayName}
                            size={80}
                        />
                        <View style={{
                            position: 'absolute', bottom: 0, right: 0,
                            width: 24, height: 24, borderRadius: 12,
                            backgroundColor: '#4A43EC',
                            alignItems: 'center', justifyContent: 'center',
                            borderWidth: 2, borderColor: '#F3F4F6',
                        }}>
                            {profilePictureLoading ? (
                                <ActivityIndicator size="small" color="#fff" />
                            ) : (
                                <Feather name="camera" size={11} color="#fff" />
                            )}
                        </View>
                    </TouchableOpacity>
                    <Text style={{ fontSize: 20, fontWeight: '700', color: '#0F172A', marginBottom: 6 }}>
                        {displayName}
                    </Text>
                    {displayEmail ? <Text style={{ fontSize: 13, color: '#64748B' }}>{displayEmail}</Text> : null}
                </View>

                {/* Personal Information */}
                <SectionLabel text="PERSONAL INFORMATION" />
                <SettingsCard>
                    <SettingsRow
                        icon={<Ionicons name="person-outline" size={18} color="#4A43EC" />}
                        label="Full Name"
                        sublabel={displayName}
                        right={<View />}
                    />
                    <SettingsRow
                        icon={<Feather name="phone" size={17} color="#4A43EC" />}
                        label="Phone Number"
                        sublabel={displayPhone || "Not available"}
                        right={<View />}
                        isLast={!branch?.name}
                    />
                    {branch?.name ? <SettingsRow
                        icon={<Ionicons name="business-outline" size={18} color="#4A43EC" />}
                        label="Branch"
                        sublabel={[branch.name, branch.city].filter(Boolean).join(' — ')}
                        right={<View />}
                        isLast
                    /> : null}
                </SettingsCard>

                {/* My Activity */}
                <SectionLabel text="MY ACTIVITY" />
                <SettingsCard>
                             
                    <SettingsRow
                        icon={<Ionicons name="heart-outline" size={18} color="#4A43EC" />}
                        label="Saved Properties & Projects"
                        onPress={() => router.push('/(screens)/saved-properties')}
                    />
                    <SettingsRow
                        icon={<MaterialCommunityIcons name="history" size={18} color="#4A43EC" />}
                        label="Recent Searches"
                        onPress={() => router.push('/(screens)/recent-searches')}
                        isLast
                    />
                </SettingsCard>

                {/* App Settings */}
                <SectionLabel text="APP SETTINGS" />
                <SettingsCard>
                    <SettingsRow
                        icon={<Ionicons name="notifications-outline" size={18} color="#475569" />}
                        label="Notifications"
                        onPress={() => router.push("/(screens)/notifications")}
                        isLast
                    />
                </SettingsCard>

                {/* Support */}
                <SectionLabel text="SUPPORT" />
                <SettingsCard>
                    {AI_BASE_URL ? <SettingsRow
                        icon={<Ionicons name="call-outline" size={18} color="#475569" />}
                        label="AI Customer Support"
                        onPress={startCustomerSupportCall}
                    /> : null}
                    <SettingsRow
                        icon={<MaterialCommunityIcons name="email-outline" size={18} color="#475569" />}
                        label="Contact Us"
                        onPress={() => router.push("/(screens)/contact-us")}
                    />
                    <SettingsRow
                        icon={<Ionicons name="document-text-outline" size={18} color="#475569" />}
                        label="Terms & Conditions"
                        onPress={() => router.push("/(screens)/terms-and-conditions")}
                    />
                    <SettingsRow
                        icon={<Ionicons name="shield-checkmark-outline" size={18} color="#475569" />}
                        label="Privacy Policy"
                        onPress={() => router.push("/(screens)/privacy-policy")}
                    />
                    <SettingsRow
                        icon={<Ionicons name="help-circle-outline" size={18} color="#475569" />}
                        label="FAQs"
                        onPress={() => router.push("/(screens)/faqs")}
                        isLast
                    />
                </SettingsCard>

                {/* Logout */}
                <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={handleLogout}
                    disabled={loggingOut || deletingAccount}
                    style={{
                        marginHorizontal: 16, marginTop: 28,
                        backgroundColor: '#1A1A1A',
                        borderRadius: 16, paddingVertical: 16,
                        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
                    }}
                >
                    <MaterialCommunityIcons name="logout" size={20} color="#fff" />
                    <Text style={{ fontSize: 15, fontWeight: '700', color: '#fff' }}>{loggingOut ? "Logging out…" : "Logout"}</Text>
                </TouchableOpacity>

                {/* Delete Account */}
                <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={handleDeleteAccount}
                    disabled={loggingOut || deletingAccount}
                    style={{
                        marginHorizontal: 16, marginTop: 12, marginBottom: 24,
                        backgroundColor: '#FEF2F2',
                        borderWidth: 1, borderColor: '#FEE2E2',
                        borderRadius: 16, paddingVertical: 15,
                        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
                    }}
                >
                    {deletingAccount ? (
                        <ActivityIndicator size="small" color="#DC2626" />
                    ) : (
                        <>
                            <Ionicons name="trash-outline" size={19} color="#DC2626" />
                            <Text style={{ fontSize: 15, fontWeight: '700', color: '#DC2626' }}>Delete Account</Text>
                        </>
                    )}
                </TouchableOpacity>
            </ScrollView>
        </View>
    );
}

export default withIosTabHeader(Settings, "Profile", { profile: true });
