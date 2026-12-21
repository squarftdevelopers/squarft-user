import { BASE_URL } from "./config";

export async function checkAppVersion({ platform, currentVersion }) {
    const baseUrl = BASE_URL || process.env.EXPO_PUBLIC_API_BASE_URL;
    if (!baseUrl) {
        throw new Error("Cannot check app version: EXPO_PUBLIC_API_BASE_URL is not configured");
    }

    const query = new URLSearchParams({
        platform,
        currentVersion,
    });
    const response = await fetch(
        `${baseUrl.replace(/\/+$/, "")}/api/v1/app-version/check?${query.toString()}`,
    );
    const body = await response.json();

    if (!response.ok) {
        throw new Error(body?.message || `App version check failed (${response.status})`);
    }
    if (!body?.success || typeof body.data?.updateAvailable !== "boolean" || !body.data.storeUrl) {
        throw new Error("App version check returned an invalid response");
    }

    return body.data;
}
