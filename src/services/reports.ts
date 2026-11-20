import { backendOperation } from './backendOperation';
import { reportLocationInput } from './reportLocations';
import { roadCauseValue } from './roadCause';
import { incidentRoadPath } from './approvedRoadIssues';
import { assertBarangayReportReviewer, buildReportReview } from './reportReview';
import { reportBarangayLabel, reportDisplayId, reportedWaterLevel, reportReviewStatus, reportResolutionDate } from '@/services/reportPresentation';
import { reportPhotoFile } from '@/services/reportPhotoFile';
import {
  query, where, or, runTransaction,
  collection,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  type Unsubscribe,
} from "firebase/firestore";

import { enqueue, registerOutboxHandler, saveOutboxJob, type OutboxJob } from '@/services/outbox';
import { reportPriority, normalizeUserRole } from '@/services/validation';
import { readWithTimeout } from '@/services/readTimeout';
import type { FeedReport } from "@/components/reports/FeedCard";
import type { MyReport } from "@/components/reports/MyReportCard";
import {
  matchNamedRoadByText,
} from "@/services/balagtasLocations";
import { auth, db } from "@/services/firebase";
import { timestampText } from "@/services/firestoreMappers";
import {
  extractBarangayHint,
  findNearestRoad,
  getRoadById,
} from "@/services/nearestRoad";

type ReportExtent = { affectedStart?: { latitude: number; longitude: number }; affectedEnd?: { latitude: number; longitude: number }; path?: { latitude: number; longitude: number }[] };
export type FloodReportInput = ReportExtent & {
  latitude?: number;
  longitude?: number;
  waterLevel: string;
  location: string;
  description: string;
  photoUri?: string | null;
};

export type RoadReportInput = ReportExtent & {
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
  displayId?: string;
  type: "Flooding" | "Road Obstruction";
  location: string;
  barangay: string;
  barangayId?: string | null;
  description: string;
  reporter: string;
  reporterId?: string;
  createdAt: any;
  updatedAt: any;
  verifiedAt?: any;
  resolvedAt?: any;
  status: "Pending" | "Verified" | "Rejected" | "Resolved";
  condition: string;
  roadStatus?: string;
  floodingLevel?: string;
  waterLevel?: string;
  photoUrl?: string;
  submittedByOfficial?: boolean;
  priority?: string;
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

  const controller = new AbortController();
  const extension = photoUri.split('?')[0].match(/\.([a-z0-9]+)$/i)?.[1]?.toLowerCase() ?? 'jpg';
  const formData = new FormData();
  const file = await reportPhotoFile(photoUri);
  formData.append("file", file, `ligtas-report-${Date.now()}.${extension}`);
  formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);

  const timer = setTimeout(() => controller.abort(), 30000);
  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
    {
      method: "POST",
      body: formData,
      signal: controller.signal,
    },
  ).finally(() => clearTimeout(timer));

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      typeof payload?.error?.message === "string"
        ? payload.error.message
        : "Photo upload failed. Please retry.";
    throw new Error(message);
  }

  if (typeof payload?.secure_url !== "string") {
    throw new Error("The photo could not be saved. Please retry.");
  }

  return payload.secure_url;
}

function reportPhoto(data: any) {
  return typeof data.photoUrl === "string" ? data.photoUrl : undefined;
}

function newestFirst(a: { data(): any }, b: { data(): any }) {
  const resolvedOrder = Number(reportReviewStatus(a.data()) === 'Resolved') - Number(reportReviewStatus(b.data()) === 'Resolved');
  if (resolvedOrder) return resolvedOrder;
  const millis = (data: any) => {
    const value = data.createdAt ?? data.submittedAt ?? data.updatedAt;
    const time = value?.toMillis ? value.toMillis() : new Date(value ?? 0).getTime();
    return Number.isFinite(time) ? time : 0;
  };
  return millis(b.data()) - millis(a.data());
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
  preferPin?: boolean;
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
  if (textMatch && !options.preferPin) return textMatch;

  const barangayHint = extractBarangayHint(
    options.location,
    options.description,
  );
  const nearest = findNearestRoad(
    { latitude: options.latitude, longitude: options.longitude },
    0.3,
    options.preferPin ? null : barangayHint,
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

  const snapshot = await readWithTimeout(getDoc(doc(db, 'users', user.uid)));
  const data = snapshot.exists() ? snapshot.data() : {};
  return {
    id: user.uid,
    name: String(data.name ?? data.displayName ?? user.displayName ?? user.email ?? 'User'),
    email: String(data.email ?? user.email ?? ''),
    role: normalizeUserRole(data.role),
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
    submittedByOfficial: data.submittedByOfficial === true,
    type: reportType(data),
    waterLevel: reportedWaterLevel(data),
    id,
    displayId: reportDisplayId(data.displayId),
    location: String(data.location ?? data.address ?? "No location provided."),
    description: String(
      data.description ?? data.details ?? "No description provided.",
    ),
    reporter: String(
      data.reporterName ?? data.reporter ?? data.createdByName ?? "Resident",
    ),
    timestamp: timestampText(data.createdAt ?? data.updatedAt, "Recently"),
    resolutionDate: reportResolutionDate(data.resolvedAt),
    verification: reportReviewStatus(data) as FeedReport["verification"],
    photoColor: photoColor(data),
    photoUrl: reportPhoto(data),
  };
}

function myReportFromDoc(id: string, data: any): MyReport {
  return {
    submittedByOfficial: data.submittedByOfficial === true,
    waterLevel: reportedWaterLevel(data),
    id,
    displayId: reportDisplayId(data.displayId),
    type: reportType(data),
    resolutionDate: reportResolutionDate(data.resolvedAt),
    verification: reportReviewStatus(data) as MyReport["verification"],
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
    query(collection(db, "reports"), where("verification", "in", ["Verified", "Resolved"])),
    (snapshot) =>
      onChange(
        snapshot.docs
          .filter(item => ['Verified', 'Resolved'].includes(reportReviewStatus(item.data())))
          .sort(newestFirst)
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
    query(collection(db, "reports"), where("reporterId", "==", currentUserId ?? "__signed_out__")),
    (snapshot) =>
      onChange(
        snapshot.docs
          .filter((item) => {
            if (!currentUserId) return false;
            const data = item.data();
            return (
              data.reporterId === currentUserId ||
              data.createdBy === currentUserId ||
              data.userId === currentUserId
            );
          })
          .sort(newestFirst)
          .map((item) => myReportFromDoc(item.id, item.data())),
      ),
    () => onError?.(),
  );
}

export function watchReports(
  onChange: (reports: SyncedReport[]) => void,
  onError?: () => void,
  scope?: string | null,
): Unsubscribe {
  const source = collection(db, "reports");
  const reportsQuery = scope
    ? query(source, or(where("barangayId", "==", scope), where("verification", "in", ["Verified", "Resolved"])))
    : query(source);
  return onSnapshot(
    reportsQuery,
    (snapshot) =>
      onChange(
        snapshot.docs.sort(newestFirst).map((item) => {
          const data = item.data();
          const type = reportType(data);
          const status = reportReviewStatus(data) as SyncedReport["status"];
          const condition =
            type === "Road Update"
              ? `Road Status: ${data.roadStatus ?? data.condition ?? data.cause ?? "Not specified"} • Flooding: ${data.floodingLevel ?? "Not specified"}`
              : `Water Level: ${data.waterLevel ?? data.condition ?? "Not specified"}`;

          return {
            id: item.id,
            displayId: reportDisplayId(data.displayId),
            reporterId: String(data.reporterId ?? ''),
            priority: data.priority ?? reportPriority(data.waterLevel ?? data.floodingLevel, data.roadStatus),
            type: type === "Road Update" ? "Road Obstruction" : "Flooding",
            location: String(
              data.location ?? data.address ?? "No location provided.",
            ),
            barangay: reportBarangayLabel(data.barangayName ?? data.barangay ?? data.barangayId),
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
            resolvedAt: data.resolvedAt,
            status,
            condition,
            roadStatus: typeof data.roadStatus === 'string' ? data.roadStatus : undefined,
            floodingLevel: typeof data.floodingLevel === 'string' ? data.floodingLevel : undefined,
            waterLevel: reportedWaterLevel(data),
            photoUrl: reportPhoto(data),
            submittedByOfficial: Boolean(data.submittedByOfficial),
          };
        }),
      ),
    () => onError?.(),
  );
}

export async function updateReportStatus(id: string, status: 'Pending' | 'Verified' | 'Rejected' | 'Resolved') {
  if (status === 'Resolved') throw new Error('Only the LGU Admin can mark a report as Resolved. Coordinate the latest conditions with your LGU.');
  const official = await requireOfficialProfile();
  assertBarangayReportReviewer(official);
  const reportRef = doc(db, 'reports', id);
  await runTransaction(db, async (transaction) => {
    const report = (await transaction.get(reportRef)).data();
    if (!report) throw new Error('Report not found.');
    assertBarangayReportReviewer(official, report);
    if (report.status === 'Resolved') throw new Error('This report has already been resolved by the LGU Admin.');
    const roadRef = report.roadConditionId ? doc(db, 'roadConditions', report.roadConditionId) : null;
    const road = roadRef ? await transaction.get(roadRef) : null;
    const values = buildReportReview(report, status, official, serverTimestamp());
    if (!values) return;
    transaction.update(reportRef, values);
    if (roadRef && road?.exists()) {
      const { status: _status, ...review } = values;
      transaction.update(roadRef, { ...review, reportStatus: status });
    }
  });
}
function queueReport(type: 'flood' | 'road', input: FloodReportInput | RoadReportInput, official = false) {
  if (type === 'road') input = { ...input, cause: roadCauseValue((input as RoadReportInput).cause) } as RoadReportInput;
  if (!input.location.trim() || !input.description.trim()) throw new Error('Enter the location and description.');
  if (input.location.trim().length > 500 || input.description.trim().length > 5000) throw new Error('Use at most 500 characters for the location and 5,000 for the description.');
  return enqueue('report', { type, input, official });
}
export function submitFloodReport(input: FloodReportInput) { return queueReport('flood', input); }
export function submitRoadReport(input: RoadReportInput) { return queueReport('road', input); }
export function submitOfficialFloodReport(input: FloodReportInput) { return queueReport('flood', input, true); }
export function submitOfficialRoadReport(input: RoadReportInput) { return queueReport('road', input, true); }

async function uploadQueuedReport(job: OutboxJob) {
  if (auth.currentUser?.uid !== job.ownerId) throw new Error('Please sign in to the account that saved this report.');
  if (job.payload.official) await requireOfficialProfile();
  else await currentUserProfile();
  const input = job.payload.input as RoadReportInput & FloodReportInput;
  if (!Number.isFinite(input.latitude) || !Number.isFinite(input.longitude)) throw new Error('Select the report location on the map before submitting.');
  const type = job.payload.type as 'road' | 'flood';
  const extent = input.affectedEnd ? reportLocationInput({ address: input.location, latitude: input.latitude, longitude: input.longitude, endPoint: input.affectedEnd }) : null;
  const reportRef = doc(db, 'reports', job.id);
  if ((await readWithTimeout(getDoc(reportRef))).exists()) return;
  if (job.payload.photoUrl === undefined) {
    job.payload.photoUrl = await uploadReportPhoto(input.photoUri);
    await saveOutboxJob(job);
  }
  const mapPoint = { latitude: input.latitude!, longitude: input.longitude! };
  const matched = type === 'road' ? matchRoadForReport({ ...mapPoint, location: input.location, description: input.description, selectedRoadId: input.selectedRoadId, preferPin: Number.isFinite(input.latitude) && Number.isFinite(input.longitude) }) : null;
  const roadValues = type === 'road' ? { roadStatus: input.roadStatus, floodingLevel: input.floodingLevel, cause: input.cause,
    roadName: matched?.name ?? input.location, matchedRoadId: matched?.id ?? null,
    matchSource: matched?.matchSource ?? 'unmatched', path: extent ? extent.path : incidentRoadPath({ ...mapPoint, path: matched?.path, matchedRoadId: matched?.id }) ?? null } : {};
  if (auth.currentUser?.uid !== job.ownerId) throw new Error('Please sign in to the account that saved this report.');
  // The API derives the target barangay from this pin and writes the report/road mirror atomically.
  const saved = await backendOperation<{ id: string }>('reports/submit', {
    id: job.id, ownerId: job.ownerId, type, official: job.payload.official === true,
    location: input.location.trim(), description: input.description.trim(), photoUrl: job.payload.photoUrl,
    ...mapPoint, ...(extent ? { affectedStart: extent.affectedStart, affectedEnd: extent.affectedEnd } : {}),
    priority: reportPriority(input.waterLevel ?? input.floodingLevel, input.roadStatus), submittedAt: job.createdAt,
    ...(type === 'flood' ? { waterLevel: input.waterLevel } : roadValues),
  });
  if (!saved || saved.id !== job.id) throw new Error('The report could not be confirmed. It remains saved for retry.');
}
registerOutboxHandler('report', uploadQueuedReport);
