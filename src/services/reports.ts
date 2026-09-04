import {
  addDoc,
  collection,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
  type Unsubscribe,
} from "firebase/firestore";

import type { FeedReport } from "@/components/reports/FeedCard";
import type { MyReport } from "@/components/reports/MyReportCard";
import {
  BALAGTAS_REGION,
  matchNamedRoadByText,
  resolveBalagtasCoordinate,
} from "@/services/balagtasLocations";
import { auth, db } from "@/services/firebase";
import { normalizeStatus, timestampText } from "@/services/firestoreMappers";
import {
  extractBarangayHint,
  findNearestRoad,
  getRoadById,
} from "@/services/nearestRoad";

export type FloodReportInput = {
  waterLevel: string;
  location: string;
  description: string;
  photoUri?: string | null;
};

export type RoadReportInput = {
  roadStatus: string;
  floodingLevel: string;
  cause: string;
  location: string;
  description: string;
  latitude?: number;
  longitude?: number;
  photoUri?: string | null;
  selectedRoadId?: string;
};

const CLOUDINARY_CLOUD_NAME = "x8zllt3d";
const CLOUDINARY_UPLOAD_PRESET = "ligtas_reports";

export type SyncedReport = {
  id: string;
  type: "Flooding" | "Road Obstruction";
  location: string;
  barangay: string;
  barangayId?: string | null;
  description: string;
  reporter: string;
  createdAt: any;
  updatedAt: any;
  verifiedAt?: any;
  status: "Pending" | "Verified" | "Rejected" | "Resolved";
  condition: string;
  submittedByOfficial?: boolean;
};

export function formatRelativeTime(value: any) {
  return timestampText(value, "Recently");
}

function reportType(data: any): MyReport["type"] {
  const raw = String(data.type ?? data.reportType ?? "").toLowerCase();
  return raw.includes("road") ? "Road Update" : "Flooding";
}

function photoColor(data: any) {
  return data.type === "road" || data.reportType === "road"
    ? "#8B9A6D"
    : "#779EAF";
}

async function uploadReportPhoto(photoUri?: string | null) {
  if (!photoUri) return null;

  const formData = new FormData();
  formData.append("file", {
    uri: photoUri,
    name: `ligtas-report-${Date.now()}.jpg`,
    type: "image/jpeg",
  } as any);
  formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
    {
      method: "POST",
      body: formData,
    },
  );

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      typeof payload?.error?.message === "string"
        ? payload.error.message
        : "Cloudinary photo upload failed.";
    throw new Error(message);
  }

  if (typeof payload?.secure_url !== "string") {
    throw new Error("Cloudinary did not return a photo URL.");
  }

  return payload.secure_url;
}

function reportPhoto(data: any) {
  return typeof data.photoUrl === "string" ? data.photoUrl : undefined;
}

function isTemporaryReport(id: string, data: any) {
  const searchable = [
    id,
    data.location,
    data.description,
    data.reporterName,
    data.reporter,
  ]
    .filter(Boolean)
    .join(" ")
    .trim()
    .toLowerCase();

  return (
    id.toLowerCase().startsWith("sample_") ||
    searchable === "test test a" ||
    searchable.includes(" aaa ") ||
    searchable.includes(" test ")
  );
}

function reportCoordinates(
  location: string,
  description?: string,
  latitude?: number,
  longitude?: number,
) {
  if (typeof latitude === "number" && typeof longitude === "number") {
    return { latitude, longitude };
  }

  return (
    resolveBalagtasCoordinate(location, description) ?? {
      latitude: BALAGTAS_REGION.latitude,
      longitude: BALAGTAS_REGION.longitude,
    }
  );
}

// Hinahanap ang tamang road match, sa TAMANG PAGKAKASUNOD-SUNOD:
// 1. Kung may PINILI sa autocomplete dropdown (selectedRoadId), gamitin
//    ITO AGAD — eksakto, walang guessing, dahil direktang pinili ito ng
//    resident mula sa listahan ng totoong streets sa buong Balagtas.
// 2. Kung wala, TEXT match sa 6 major/named roads (matchNamedRoadByText) —
//    para sa kaso kung tinype nang buo ang pangalan nang hindi pumili sa
//    dropdown.
// 3. Fallback: pinakamalapit na kalsada sa buong road network gamit ang
//    GPS (may distance threshold, walang match kung sobrang layo).
function matchRoadForReport(options: {
  latitude: number;
  longitude: number;
  location?: string;
  description?: string;
  selectedRoadId?: string;
}) {
  if (options.selectedRoadId) {
    const picked = getRoadById(options.selectedRoadId);
    if (picked) {
      return {
        id: picked.id,
        name: picked.name || options.location || "Napiling kalsada",
        path: picked.coordinates,
        matchSource: "autocomplete_pick" as const,
      };
    }
  }

  const textMatch = matchNamedRoadByText(options.location, options.description);
  if (textMatch) return textMatch;

  const barangayHint = extractBarangayHint(
    options.location,
    options.description,
  );
  const nearest = findNearestRoad(
    { latitude: options.latitude, longitude: options.longitude },
    0.3,
    barangayHint,
  );
  if (nearest) {
    return {
      id: nearest.id,
      name: nearest.name,
      path: nearest.path,
      matchSource: "nearest_gps" as const,
    };
  }

  return null;
}

async function currentUserProfile() {
  const user = auth.currentUser;
  if (!user) throw new Error('Please log in first.');

  const snapshot = await getDoc(doc(db, 'users', user.uid));
  const data = snapshot.exists() ? snapshot.data() : {};
  return {
    id: user.uid,
    name: String(data.name ?? data.displayName ?? user.displayName ?? user.email ?? 'User'),
    email: String(data.email ?? user.email ?? ''),
    role: String(data.role ?? 'RESIDENT'),
    barangayId: typeof data.barangayId === 'string' ? data.barangayId : null,
  };
}

async function requireOfficialProfile() {
  const profile = await currentUserProfile();
  if (profile.role !== 'BARANGAY_OFFICIAL' && profile.role !== 'LGU_ADMIN') {
    throw new Error('Only barangay officials or LGU admins can perform this action.');
  }

  return profile;
}

function feedReportFromDoc(id: string, data: any): FeedReport {
  return {
    id,
    location: String(data.location ?? data.address ?? "No location provided."),
    description: String(
      data.description ?? data.details ?? "No description provided.",
    ),
    reporter: String(
      data.reporterName ?? data.reporter ?? data.createdByName ?? "Resident",
    ),
    timestamp: timestampText(data.createdAt ?? data.updatedAt, "Recently"),
    verification: normalizeStatus(
      data.verification ?? data.status,
    ) as FeedReport["verification"],
    photoColor: photoColor(data),
    photoUrl: reportPhoto(data),
  };
}

function myReportFromDoc(id: string, data: any): MyReport {
  return {
    id,
    type: reportType(data),
    verification: normalizeStatus(
      data.verification ?? data.status,
    ) as MyReport["verification"],
    location: String(data.location ?? data.address ?? "No location provided."),
    date: timestampText(data.createdAt ?? data.updatedAt, "Recently"),
    description: String(
      data.description ?? data.details ?? "No description provided.",
    ),
    photoColor: photoColor(data),
    photoUrl: reportPhoto(data),
  };
}

export function watchReportFeed(
  onChange: (reports: FeedReport[]) => void,
  onError?: () => void,
): Unsubscribe {
  return onSnapshot(
    collection(db, "reports"),
    (snapshot) =>
      onChange(
        snapshot.docs
          .filter((item) => !isTemporaryReport(item.id, item.data()))
          .map((item) => feedReportFromDoc(item.id, item.data())),
      ),
    () => onError?.(),
  );
}

export function watchMyReports(
  onChange: (reports: MyReport[]) => void,
  onError?: () => void,
): Unsubscribe {
  const currentUserId = auth.currentUser?.uid;

  return onSnapshot(
    collection(db, "reports"),
    (snapshot) =>
      onChange(
        snapshot.docs
          .filter((item) => {
            if (isTemporaryReport(item.id, item.data())) return false;
            if (!currentUserId) return true;
            const data = item.data();
            return (
              data.reporterId === currentUserId ||
              data.createdBy === currentUserId ||
              data.userId === currentUserId
            );
          })
          .map((item) => myReportFromDoc(item.id, item.data())),
      ),
    () => onError?.(),
  );
}

export function watchReports(
  onChange: (reports: SyncedReport[]) => void,
  onError?: () => void,
): Unsubscribe {
  return onSnapshot(
    collection(db, "reports"),
    (snapshot) =>
      onChange(
        snapshot.docs.map((item) => {
          const data = item.data();
          const type = reportType(data);
          const status = normalizeStatus(
            data.verification ?? data.status,
          ) as SyncedReport["status"];
          const condition =
            type === "Road Update"
              ? `Road Status: ${data.roadStatus ?? data.condition ?? data.cause ?? "Not specified"} • Flooding: ${data.floodingLevel ?? "Not specified"}`
              : `Water Level: ${data.waterLevel ?? data.condition ?? "Not specified"}`;

          return {
            id: item.id,
            type: type === "Road Update" ? "Road Obstruction" : "Flooding",
            location: String(
              data.location ?? data.address ?? "No location provided.",
            ),
            barangay: String(
              data.barangay ??
                data.barangayName ??
                data.barangayId ??
                "No barangay assigned.",
            ),
            barangayId: typeof data.barangayId === "string" ? data.barangayId : null,
            description: String(
              data.description ?? data.details ?? "No description provided.",
            ),
            reporter: String(
              data.reporterName ??
                data.reporter ??
                data.createdByName ??
                "Resident",
            ),
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
            verifiedAt: data.verifiedAt,
            status,
            condition,
            submittedByOfficial: Boolean(data.submittedByOfficial),
          };
        }),
      ),
    () => onError?.(),
  );
}

export async function updateReportStatus(
  id: string,
  status: "Pending" | "Verified" | "Rejected" | "Resolved",
) {
  const official = await requireOfficialProfile();
  const reportRef = doc(db, "reports", id);
  const reportSnapshot = await getDoc(reportRef);
  const reportData = reportSnapshot.exists() ? reportSnapshot.data() : null;
  const reportBarangayId =
    typeof reportData?.barangayId === "string" ? reportData.barangayId : null;

  if (
    official.role === "BARANGAY_OFFICIAL" &&
    official.barangayId &&
    reportBarangayId &&
    reportBarangayId !== official.barangayId
  ) {
    throw new Error("This report belongs to another barangay.");
  }

  await updateDoc(reportRef, {
    status,
    verification: status,
    verifiedAt: status === "Verified" ? serverTimestamp() : null,
    verifiedBy: status === "Verified" ? official.id : null,
    verifiedByName: status === "Verified" ? official.name : null,
    updatedAt: serverTimestamp(),
  });

  const roadConditionId =
    typeof reportData?.roadConditionId === "string"
      ? reportData.roadConditionId
      : null;
  if (roadConditionId) {
    await updateDoc(doc(db, "roadConditions", roadConditionId), {
      verification: status,
      reportStatus: status,
      updatedAt: serverTimestamp(),
    }).catch(() => undefined);
  }
}

export async function submitFloodReport(input: FloodReportInput) {
  const user = auth.currentUser;
  const reporterProfile = user ? await currentUserProfile().catch(() => null) : null;
  const photoUrl = await uploadReportPhoto(input.photoUri);
  const mapPoint = reportCoordinates(input.location, input.description);

  await addDoc(collection(db, "reports"), {
    type: "flood",
    reportType: "flood",
    waterLevel: input.waterLevel,
    location: input.location,
    description: input.description,
    status: "Pending",
    verification: "Pending",
    reporterId: user?.uid ?? null,
    reporterName:
      reporterProfile?.name ?? user?.displayName ?? user?.email ?? "Resident",
    barangayId: reporterProfile?.barangayId ?? null,
    photoUrl,
    latitude: mapPoint.latitude,
    longitude: mapPoint.longitude,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function submitOfficialFloodReport(input: FloodReportInput) {
  const official = await requireOfficialProfile();
  const photoUrl = await uploadReportPhoto(input.photoUri);
  const mapPoint = reportCoordinates(input.location, input.description);

  await addDoc(collection(db, "reports"), {
    type: "flood",
    reportType: "flood",
    waterLevel: input.waterLevel,
    location: input.location,
    description: input.description,
    status: "Verified",
    verification: "Verified",
    submittedByOfficial: true,
    reporterId: official.id,
    reporterName: official.name,
    createdByRole: official.role,
    barangayId: official.barangayId,
    verifiedBy: official.id,
    verifiedByName: official.name,
    photoUrl,
    latitude: mapPoint.latitude,
    longitude: mapPoint.longitude,
    createdAt: serverTimestamp(),
    verifiedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function submitRoadReport(input: RoadReportInput) {
  const user = auth.currentUser;
  const reporterProfile = user ? await currentUserProfile().catch(() => null) : null;
  const photoUrl = await uploadReportPhoto(input.photoUri);
  const mapPoint = reportCoordinates(
    input.location,
    input.description,
    input.latitude,
    input.longitude,
  );

  const matchedRoad = matchRoadForReport({
    latitude: mapPoint.latitude,
    longitude: mapPoint.longitude,
    location: input.location,
    description: input.description,
    selectedRoadId: input.selectedRoadId,
  });
  const roadName = matchedRoad?.name ?? input.location;

  const roadConditionRef = await addDoc(collection(db, "roadConditions"), {
    name: roadName,
    roadName,
    matchedRoadId: matchedRoad?.id ?? null,
    matchSource: matchedRoad?.matchSource ?? "unmatched",
    location: input.location,
    description: input.description,
    status: input.roadStatus,
    roadStatus: input.roadStatus,
    floodingLevel: input.floodingLevel,
    reason: input.cause,
    source: "resident_report",
    verification: "Pending",
    reporterId: user?.uid ?? null,
    barangayId: reporterProfile?.barangayId ?? null,
    photoUrl,
    latitude: mapPoint.latitude,
    longitude: mapPoint.longitude,
    path: matchedRoad?.path ?? null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await addDoc(collection(db, "reports"), {
    type: "road",
    reportType: "road",
    roadStatus: input.roadStatus,
    floodingLevel: input.floodingLevel,
    cause: input.cause,
    location: input.location,
    description: input.description,
    status: "Pending",
    verification: "Pending",
    roadConditionId: roadConditionRef.id,
    roadName,
    matchedRoadId: matchedRoad?.id ?? null,
    matchSource: matchedRoad?.matchSource ?? "unmatched",
    reporterId: user?.uid ?? null,
    reporterName:
      reporterProfile?.name ?? user?.displayName ?? user?.email ?? "Resident",
    barangayId: reporterProfile?.barangayId ?? null,
    photoUrl,
    latitude: mapPoint.latitude,
    longitude: mapPoint.longitude,
    path: matchedRoad?.path ?? null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function submitOfficialRoadReport(input: RoadReportInput) {
  const official = await requireOfficialProfile();
  const photoUrl = await uploadReportPhoto(input.photoUri);
  const mapPoint = reportCoordinates(
    input.location,
    input.description,
    input.latitude,
    input.longitude,
  );
  const matchedRoad = matchRoadForReport({
    latitude: mapPoint.latitude,
    longitude: mapPoint.longitude,
    location: input.location,
    description: input.description,
    selectedRoadId: input.selectedRoadId,
  });
  const roadName = matchedRoad?.name ?? input.location;

  const roadConditionRef = await addDoc(collection(db, "roadConditions"), {
    name: roadName,
    roadName,
    matchedRoadId: matchedRoad?.id ?? null,
    matchSource: matchedRoad?.matchSource ?? "unmatched",
    location: input.location,
    description: input.description,
    status: input.roadStatus,
    roadStatus: input.roadStatus,
    floodingLevel: input.floodingLevel,
    reason: input.cause,
    source: "official_report",
    verification: "Verified",
    reportStatus: "Verified",
    reporterId: official.id,
    submittedByOfficial: true,
    createdByRole: official.role,
    barangayId: official.barangayId,
    photoUrl,
    latitude: mapPoint.latitude,
    longitude: mapPoint.longitude,
    path: matchedRoad?.path ?? null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await addDoc(collection(db, "reports"), {
    type: "road",
    reportType: "road",
    roadStatus: input.roadStatus,
    floodingLevel: input.floodingLevel,
    cause: input.cause,
    location: input.location,
    description: input.description,
    status: "Verified",
    verification: "Verified",
    submittedByOfficial: true,
    roadConditionId: roadConditionRef.id,
    roadName,
    matchedRoadId: matchedRoad?.id ?? null,
    matchSource: matchedRoad?.matchSource ?? "unmatched",
    reporterId: official.id,
    reporterName: official.name,
    createdByRole: official.role,
    barangayId: official.barangayId,
    verifiedBy: official.id,
    verifiedByName: official.name,
    photoUrl,
    latitude: mapPoint.latitude,
    longitude: mapPoint.longitude,
    path: matchedRoad?.path ?? null,
    createdAt: serverTimestamp(),
    verifiedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}
