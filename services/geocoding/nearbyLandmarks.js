import { singleFlight } from './inFlight';

const shareSearch = singleFlight();
let retryCombinedAt = 0;
const CATEGORIES = [
    { type: "school", label: "School", icon: "school-outline" },
    { type: "hospital", label: "Hospital", icon: "medical-outline" },
    { type: "shopping_mall", label: "Mall", icon: "bag-handle-outline" },
    { type: "train_station", label: "Station", icon: "train-outline" },
    { type: "bank", label: "Bank", icon: "card-outline" },
    { type: "restaurant", label: "Restaurant", icon: "restaurant-outline" },
];

function toRad(deg) {
    return (deg * Math.PI) / 180;
}

function haversineDistanceMeters(lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatDistance(meters) {
    if (meters < 1000) return `${Math.round(meters)} m`;
    return `${(meters / 1000).toFixed(1)} km`;
}

async function fetchCategoryPlaces(category, latitude, longitude, apiKey, radius) {
    const url = `https://maps.googleapis.com/maps/api/place/nearbysearch/json?location=${latitude},${longitude}&radius=${radius}&type=${category.type}&key=${apiKey}`;

    try {
        const response = await fetch(url);
        const data = await response.json();
        if (data.status !== "OK" || !Array.isArray(data.results)) return [];

        return data.results
            .filter((place) => place.geometry?.location)
            .slice(0, 3)
            .map((place) => ({
                id: place.place_id,
                name: place.name,
                label: category.label,
                icon: category.icon,
                category: category.type,
                latitude: place.geometry.location.lat,
                longitude: place.geometry.location.lng,
            }));
    } catch (error) {
        console.error(`Nearby search failed for ${category.type}:`, error?.message || error);
        return [];
    }
}

// Trial only. The combined ranking can differ from six independent legacy searches.
async function combinedSearch(latitude, longitude, apiKey, radius, limit) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    try {
        const response = await fetch("https://places.googleapis.com/v1/places:searchNearby", {
            method: "POST",
            signal: controller.signal,
            headers: {
                "Content-Type": "application/json",
                "X-Goog-Api-Key": apiKey,
                "X-Goog-FieldMask": "places.id,places.displayName,places.location,places.types",
            },
            body: JSON.stringify({
                includedTypes: CATEGORIES.map(item => item.type),
                rankPreference: "DISTANCE",
                maxResultCount: 20,
                locationRestriction: { circle: { center: { latitude, longitude }, radius } },
            }),
        });
        if (!response.ok) {
            // Do not repeatedly add a failed request to every legacy batch.
            if ([401, 403, 429].includes(response.status)) retryCombinedAt = Date.now() + 300000;
            return null;
        }
        const { places } = await response.json();
        const candidates = [];
        for (const place of places || []) {
            const category = CATEGORIES.find(item => place.types?.includes(item.type));
            const point = place.location;
            if (!category || !place.id || !place.displayName?.text?.trim()
                || !Number.isFinite(point?.latitude) || !Number.isFinite(point.longitude)
                || haversineDistanceMeters(latitude, longitude, point.latitude, point.longitude) > radius) continue;
            candidates.push({ id: place.id, name: place.displayName.text, label: category.label,
                icon: category.icon, category: category.type, latitude: point.latitude, longitude: point.longitude });
        }
        const cards = nearest(candidates, latitude, longitude, limit);
        return cards.length === limit ? cards : null;
    } catch {
        return null;
    } finally {
        clearTimeout(timeout);
    }
}

export function fetchNearbyLandmarks(options) {
    const { latitude, longitude, apiKey, radius = 2500, limit = 3 } = options;
    const combined = process.env.EXPO_PUBLIC_MAPS_NEARBY_MODE === "combined";
    const key = JSON.stringify([latitude, longitude, apiKey, radius, limit, combined]);
    return shareSearch(key, () => loadNearbyLandmarks(options, combined));
}

async function loadNearbyLandmarks({ latitude, longitude, apiKey, radius = 2500, limit = 3 }, combined) {
    if (!apiKey || latitude == null || longitude == null) return [];

    if (combined && Date.now() >= retryCombinedAt) {
        const cards = await combinedSearch(Number(latitude), Number(longitude), apiKey, radius, limit);
        if (cards) return cards;
    }
    const perCategory = await Promise.all(
        CATEGORIES.map((category) => fetchCategoryPlaces(category, latitude, longitude, apiKey, radius))
    );

    return nearest(perCategory.flat(), latitude, longitude, limit);
}

function nearest(places, latitude, longitude, limit) {
    const seen = new Set();
    const merged = [];
    for (const place of places) {
        if (seen.has(place.id)) continue;
        seen.add(place.id);
        merged.push({
            ...place,
            distanceMeters: haversineDistanceMeters(latitude, longitude, place.latitude, place.longitude),
        });
    }

    merged.sort((a, b) => a.distanceMeters - b.distanceMeters);

    return merged.slice(0, limit).map((place) => ({
        ...place,
        distance: formatDistance(place.distanceMeters),
    }));
}
