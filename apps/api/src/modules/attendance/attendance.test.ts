import { describe, expect, it } from "bun:test";
import { ERROR_CODES } from "@employee-platform/shared";
import sharp from "sharp";
import { processAttendanceImage } from "../../lib/image-processor";
import {
  getBangkokWorkDate,
  haversineMeters,
  matchActiveGeofence,
  type ActiveGeofenceCandidate,
} from "./geofence";

const SITES: ActiveGeofenceCandidate[] = [
  {
    id: "geo-nk",
    siteId: "site-nk",
    name: "Nong Khai Main",
    latitude: 17.8783,
    longitude: 102.742,
    radiusMeters: 150,
    priority: 10,
    site: {
      id: "site-nk",
      code: "NONG_KHAI",
      nameTh: "สาขาหนองคาย",
      nameEn: "Nong Khai",
      address: null,
      isActive: true,
    },
  },
  {
    id: "geo-np",
    siteId: "site-np",
    name: "Nakhon Phanom Main",
    latitude: 17.392,
    longitude: 104.7695,
    radiusMeters: 150,
    priority: 10,
    site: {
      id: "site-np",
      code: "NAKHON_PHANOM",
      nameTh: "สาขานครพนม",
      nameEn: "Nakhon Phanom",
      address: null,
      isActive: true,
    },
  },
  {
    id: "geo-lc",
    siteId: "site-lc",
    name: "Laem Chabang Main",
    latitude: 13.0827,
    longitude: 100.8831,
    radiusMeters: 150,
    priority: 10,
    site: {
      id: "site-lc",
      code: "LAEM_CHABANG",
      nameTh: "สาขาแหลมฉบัง",
      nameEn: "Laem Chabang",
      address: null,
      isActive: true,
    },
  },
];

describe("Smart Attendance Geofence Matching", () => {
  it("automatically detects Nong Khai, Nakhon Phanom, and Laem Chabang sites", () => {
    const nk = matchActiveGeofence(17.8784, 102.7421, SITES);
    expect(nk.matched?.site.code).toBe("NONG_KHAI");
    expect(nk.distanceMeters).toBeLessThan(30);

    const np = matchActiveGeofence(17.3921, 104.7694, SITES);
    expect(np.matched?.site.code).toBe("NAKHON_PHANOM");

    const lc = matchActiveGeofence(13.0828, 100.8832, SITES);
    expect(lc.matched?.site.code).toBe("LAEM_CHABANG");
  });

  it("rejects coordinates outside all company geofences", () => {
    // Bangkok center — far outside all 3 sites
    const out = matchActiveGeofence(13.7563, 100.5018, SITES);
    expect(out.matched).toBeNull();
    expect(out.distanceMeters).toBeNull();
    expect(out.nearestSite?.code).toBe("LAEM_CHABANG");
    expect(out.nearestDistanceMeters).toBeGreaterThan(50_000);
  });

  it("resolves overlapping geofences deterministically by smallest radius then priority", () => {
    const overlapping: ActiveGeofenceCandidate[] = [
      {
        ...SITES[2]!,
        id: "geo-wide",
        radiusMeters: 300,
        priority: 1,
      },
      {
        ...SITES[2]!,
        id: "geo-tight-p20",
        radiusMeters: 80,
        priority: 20,
      },
      {
        ...SITES[2]!,
        id: "geo-tight-p5",
        radiusMeters: 80,
        priority: 5,
      },
    ];

    const res = matchActiveGeofence(13.0827, 100.8831, overlapping);
    expect(res.matched?.id).toBe("geo-tight-p5");
  });

  it("computes Haversine distance and Asia/Bangkok work date accurately", () => {
    const zero = haversineMeters(13.0827, 100.8831, 13.0827, 100.8831);
    expect(zero).toBe(0);

    // 2026-12-15T18:30:00Z is 2026-12-16 01:30 in Asia/Bangkok (UTC+7)
    const workDate = getBangkokWorkDate(new Date("2026-12-15T18:30:00.000Z"));
    expect(workDate).toBe("2026-12-16");
  });
});

describe("Sharp WebP Image Processing Pipeline", () => {
  it("validates, resizes to <= 1600px, converts to WebP, and computes SHA-256", async () => {
    const largePng = await sharp({
      create: {
        width: 2400,
        height: 1200,
        channels: 3,
        background: { r: 22, g: 119, b: 255 },
      },
    })
      .png()
      .toBuffer();

    const result = await processAttendanceImage(largePng);
    expect(result.mimeType).toBe("image/webp");
    expect(result.width).toBe(1600);
    expect(result.height).toBe(800);
    expect(result.byteSize).toBeGreaterThan(0);
    expect(result.sha256).toMatch(/^[a-f0-9]{64}$/);
  });

  it("rejects fake or non-image payloads regardless of filename", async () => {
    const fakePayload = new TextEncoder().encode("not a real image file");
    let caughtCode: string | null = null;
    try {
      await processAttendanceImage(fakePayload);
    } catch (err) {
      if (err && typeof err === "object" && "code" in err) {
        caughtCode = String((err as { code: unknown }).code);
      }
    }
    expect(caughtCode).toBe(ERROR_CODES.INVALID_IMAGE);
  });
});
