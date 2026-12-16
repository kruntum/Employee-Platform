import type { CompanySiteSummary } from "@employee-platform/shared";

const EARTH_RADIUS_METERS = 6_371_000;

export interface ActiveGeofenceCandidate {
  id: string;
  siteId: string;
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  priority: number;
  site: CompanySiteSummary;
}

export interface GeofenceMatchResult {
  matched: ActiveGeofenceCandidate | null;
  distanceMeters: number | null;
  nearestSite: CompanySiteSummary | null;
  nearestDistanceMeters: number | null;
}

/**
 * Great-circle distance in meters using the Haversine formula.
 */
export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

/**
 * Deterministic geofence matching across all active company sites.
 * If multiple geofences overlap, selects:
 * 1. Smallest radiusMeters
 * 2. Lowest priority number
 * 3. Closest distanceMeters
 * 4. Stable ID order
 */
export function matchActiveGeofence(
  latitude: number,
  longitude: number,
  candidates: ActiveGeofenceCandidate[]
): GeofenceMatchResult {
  let nearestCandidate: ActiveGeofenceCandidate | null = null;
  let nearestDistance: number | null = null;

  const matches: Array<{
    candidate: ActiveGeofenceCandidate;
    distance: number;
  }> = [];

  for (const candidate of candidates) {
    const distance = haversineMeters(
      latitude,
      longitude,
      candidate.latitude,
      candidate.longitude
    );

    if (nearestDistance === null || distance < nearestDistance) {
      nearestDistance = distance;
      nearestCandidate = candidate;
    }

    if (distance <= candidate.radiusMeters) {
      matches.push({ candidate, distance });
    }
  }

  if (matches.length === 0) {
    return {
      matched: null,
      distanceMeters: null,
      nearestSite: nearestCandidate?.site ?? null,
      nearestDistanceMeters:
        nearestDistance !== null ? Math.round(nearestDistance * 10) / 10 : null,
    };
  }

  matches.sort((a, b) => {
    if (a.candidate.radiusMeters !== b.candidate.radiusMeters) {
      return a.candidate.radiusMeters - b.candidate.radiusMeters;
    }
    if (a.candidate.priority !== b.candidate.priority) {
      return a.candidate.priority - b.candidate.priority;
    }
    if (a.distance !== b.distance) {
      return a.distance - b.distance;
    }
    return a.candidate.id.localeCompare(b.candidate.id);
  });

  const best = matches[0]!;
  return {
    matched: best.candidate,
    distanceMeters: Math.round(best.distance * 10) / 10,
    nearestSite: best.candidate.site,
    nearestDistanceMeters: Math.round(best.distance * 10) / 10,
  };
}

/**
 * Computes YYYY-MM-DD work date in Asia/Bangkok (UTC+7).
 */
export function getBangkokWorkDate(now: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(now);
}
