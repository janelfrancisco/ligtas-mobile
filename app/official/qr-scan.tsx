import { checkinCenterDirectory, normalizeCenterBarangay } from '@/services/checkinCenterDirectory';
import { useDeviceLocation } from '@/hooks/useDeviceLocation';
import { useAuth } from '@/contexts/AuthContext';
import { SearchBar } from '@/components/search/SearchBar';
import { centerStatusLabel } from '@/services/evacuationCenterMetrics';
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Pressable, StyleSheet, View } from "react-native";

import { ButtonBase } from "@/components/buttons/ButtonBase";
import { PrimaryButton } from "@/components/buttons/PrimaryButton";
import { LocalizedText as Text } from "@/components/common/LocalizedText";
import { LocalizedTextInput as TextInput } from "@/components/common/LocalizedTextInput";
import { BarangayOfficialHeader } from "@/components/layout/BarangayOfficialHeader";
import { ScreenContainer } from "@/components/layout/ScreenContainer";
import type { EvacuationCenter } from "@/components/map/EvacuationCenterCard";
import { useEvacuationCheckins } from "@/contexts/EvacuationCheckinsContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAndroidBack } from '@/hooks/useAndroidBack';
import type { HouseholdRecord } from "@/services/households";
import { getAttendanceHousehold } from '@/services/attendance';
import { watchAttendanceCenters } from "@/services/operationalCache";
import { colors, fontFamily, radius, spacing, typography } from "@/theme";

import { SyncStatus } from "@/components/common/SyncStatus";
import { parseHouseholdQr } from "@/services/validation";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Crypto from "expo-crypto";
import { useFocusEffect } from "expo-router";

type Stage = "manual" | "center" | "lookup" | "household" | "success";

export default function OfficialQrScan() {
  const { recordCheckin } = useEvacuationCheckins();
  const { user } = useAuth();
  const { t } = useLanguage();
  const [permission, requestPermission] = useCameraPermissions();
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  const scanLock = useRef(false);
  const [manualName, setManualName] = useState("");
  const [manualContact, setManualContact] = useState("");
  const [manualMembers, setManualMembers] = useState("");
  const [centers, setCenters] = useState<EvacuationCenter[]>([]);
  const [stage, setStage] = useState<Stage>("center");
  const [centerSearch, setCenterSearch] = useState('');
  const { location, status: locationStatus } = useDeviceLocation(stage === 'center');
  const gpsLocation = locationStatus === 'ready' || locationStatus === 'approximate' ? location : null;
  const orderedCenters = useMemo(() => checkinCenterDirectory(centers, user?.barangayId, gpsLocation, centerSearch), [centers, user?.barangayId, gpsLocation, centerSearch]);
  const [center, setCenter] = useState<EvacuationCenter | null>(null);
  const [householdId, setHouseholdId] = useState("");
  const [household, setHousehold] = useState<HouseholdRecord | null>(null);
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [outcome, setOutcome] = useState<'checked_in' | 'already_checked_in' | 'already_processed' | 'queued'>('queued');
  const selectedCenterAvailable = centers.some(item => item.id === center?.id && ['OPEN', 'NEARLY FULL'].includes(item.status));
  const selectedCenterScannable = centers.some(item => item.id === center?.id && ['OPEN', 'NEARLY FULL', 'FULL'].includes(item.status));
  useAndroidBack(() => {
    if (loading) return true;
    if (stage === 'center') return false;
    setStage(stage === 'lookup' ? 'center' : 'lookup');
    scanLock.current = false;
    setError(''); return true;
  });

  useEffect(
    () =>
      watchAttendanceCenters(setCenters, () =>
        setError("Unable to refresh centers. Saved centers remain available."),
      ),
    [],
  );

  const selectCenter = (item: EvacuationCenter) => {
    if (user?.role === 'BARANGAY_OFFICIAL' && normalizeCenterBarangay(item.barangay) !== normalizeCenterBarangay(user.barangayId)) {
      setError('You are not authorized to operate this evacuation center.');
      return;
    }
    // Full centers still allow a scan to confirm existing occupants. The server
    // accepts duplicates only and rejects any additions beyond capacity.
    if (!['OPEN', 'NEARLY FULL', 'FULL'].includes(item.status)) {
      setError('This center cannot accept new check-ins. Choose an available center.');
      return;
    }
    setCenter(item);
    setStage("lookup");
    setError("");
  };

  const findHousehold = async (value = householdId) => {
    if (scanLock.current) return;
    let id: string;
    try {
      id = parseHouseholdQr(value);
    } catch {
      setError("Scan a LigTAS QR or enter a valid Household ID.");
      return;
    }
    if (!id) {
      setError("Enter the household QR value or household ID.");
      return;
    }

    scanLock.current = true;
    setLoading(true);
    setError("");
    try {
      if (!center) return;
      const record = await getAttendanceHousehold(id, center.id);
      if (!record) {
        setError("Household not found.");
        return;
      }

      setHousehold(record);
      setSelectedMembers(record.members.map((member) => member.id));
      setStage("household");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to read household record.",
      );
    } finally {
      scanLock.current = false;
      setLoading(false);
    }
  };

  const submitCheckin = () => {
    if (!center || !household) return;
    const latestCenter = centers.find(item => item.id === center.id);
    if (!latestCenter || !['OPEN', 'NEARLY FULL', 'FULL'].includes(latestCenter.status)) {
      setError('This center cannot accept new check-ins. Choose an available center.');
      return;
    }
    if (!selectedMembers.length) {
      setError("Select at least one present household member.");
      return;
    }

    Alert.alert(
      t("Confirm check-in?"),
      t(`Record ${household.name} at ${center.name}?`),
      [
        { text: t("Cancel"), style: "cancel" },
        {
          text: t("Confirm"),
          onPress: async () => {
            setLoading(true);
            setError("");
            try {
              const memberNames = selectedMembers.map(
                (id) =>
                  household.members.find((member) => member.id === id)?.name ??
                  id,
              );
              const saved = await recordCheckin({
                householdId: household.id,
                householdName: household.name,
                evacuationCenterId: center.id,
                evacuationCenter: center.name,
                memberIds: selectedMembers,
                memberNames,
              });
              setOutcome(saved.status);
              setStage("success");
            } catch (err) {
              setError(
                err instanceof Error
                  ? err.message
                  : "Unable to save the evacuation check-in.",
              );
            } finally {
              setLoading(false);
            }
          },
        },
      ],
    );
  };

  const resetLookup = () => {
    setHouseholdId("");
    setHousehold(null);
    setSelectedMembers([]);
    setError("");
    setStage("lookup");
  };

  return (
    <ScreenContainer bottomSafeArea={false}
      header={<BarangayOfficialHeader />}
      scrollable
      contentContainerStyle={styles.content}
      backgroundColor={colors.background.default}
    >
      <View style={styles.inner}>
        <SyncStatus />
        {center && stage !== 'center' && stage !== 'success' && !selectedCenterAvailable ? <Notice text="This center cannot accept new check-ins. Choose an available center." /> : null}
        {stage === "center" ? (
          <>
            <Text style={styles.title}>Evacuation Check-in</Text>
            <SearchBar accessibilityLabel="Search evacuation centers" placeholder="Search center or barangay" value={centerSearch} onChangeText={setCenterSearch} />
            <Text style={styles.centerSortNote}>{gpsLocation ? (locationStatus === 'approximate' ? 'Your barangay first. Approximate straight-line distances.' : 'Your barangay first. Distances are straight-line estimates.') : locationStatus === 'checking' ? 'Your barangay first. Checking nearby centers...' : 'Location unavailable. Your barangay is shown first.'}</Text>
            {error ? <Notice text={error} /> : null}
            <View style={styles.list}>
              {orderedCenters.map(({center: item, distanceKm, group}, index) => {
                const available = ['OPEN', 'NEARLY FULL'].includes(item.status);
                const label = item.status === 'OPEN' ? 'Available' : item.status === 'NEARLY FULL' ? 'Nearly full' : centerStatusLabel(item.status);
                const tone = item.status === 'OPEN' ? styles.centerAvailable : item.status === 'NEARLY FULL' ? styles.centerNearlyFull : item.status === 'FULL' ? styles.centerFull : styles.centerUnavailable;
                return <View key={item.id}>
                  {(index === 0 || orderedCenters[index-1].group !== group) && <Text style={styles.centerGroupTitle}>{group === 0 ? 'Your barangay' : group === 1 ? 'Nearby centers' : 'Other centers'}</Text>}
                  <Pressable disabled={!available && item.status !== 'FULL'} accessibilityState={{disabled: !available && item.status !== 'FULL'}} accessibilityRole="button" accessibilityLabel={item.name + ', ' + (item.barangay || 'Barangay not recorded') + ', ' + label} style={({pressed})=>[styles.centerCard,pressed&&styles.pressed]} onPress={()=>selectCenter(item)}>
                    <View style={styles.centerIcon}><Ionicons name="home-outline" size={21} color={available ? colors.primary : colors.text.disabled}/></View>
                    <View style={styles.centerCopy}>
                      <Text style={styles.centerName}>{item.name}</Text>
                      <Text style={styles.centerAddress}>{item.barangay ? 'Barangay ' + item.barangay.replace(/^barangay[ _-]*/i,'') : 'Barangay not recorded'}</Text>
                      <View style={styles.centerMetadata}><Text style={styles.centerOccupancy}>Occupancy: {item.occupancy}</Text><View style={[styles.centerStatus,tone]}><Text style={[styles.centerStatusText, item.status === 'OPEN' ? styles.availableText : item.status === 'NEARLY FULL' ? styles.nearlyFullText : item.status === 'FULL' ? styles.fullText : styles.unavailableText]}>{label}</Text></View></View>
                      {distanceKm !== null && <Text style={styles.centerDistance}>{distanceKm < 1 ? Math.round(distanceKm*1000)+' m' : distanceKm.toFixed(1)+' km'} away</Text>}
                    </View>
                    <Ionicons name={available ? 'chevron-forward' : 'lock-closed-outline'} size={17} color={colors.text.disabled}/>
                  </Pressable>
                </View>;
              })}
              {!orderedCenters.length ? <Notice text={centers.length ? 'No centers match your search.' : 'No evacuation centers found yet.'} /> : null}
            </View>
          </>
        ) : null}

        {stage === "lookup" && center ? (
          <>
            <ActiveCenter center={center} onChange={() => setStage("center")} />
            <Text style={styles.title}>Scan Household QR</Text>
            <View style={styles.scannerCard}>
              {permission?.granted && focused ? (
                <CameraView
                  style={{ width: "100%", height: 240 }}
                  facing="back"
                  barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
                  onBarcodeScanned={
                    loading
                      ? undefined
                      : ({ data }) => {
                          void findHousehold(data);
                        }
                  }
                  onMountError={() =>
                    setError(
                      "Camera unavailable. Enter the household ID or use manual registration.",
                    )
                  }
                />
              ) : (
                <PrimaryButton
                  title="Enable Camera"
                  onPress={() => {
                    void requestPermission().catch(() =>
                      setError("Unable to open camera. Use the household ID."),
                    );
                  }}
                />
              )}
              <ButtonBase
                title="Manual registration"
                variant="text"
                onPress={() => {
                  setError("");
                  setStage("manual");
                }}
              />
              <Text style={styles.scannerTitle}>QR value / Household ID</Text>
              <TextInput
                value={householdId}
                onChangeText={(value) => {
                  setHouseholdId(value);
                  setError("");
                }}
                placeholder="e.g. H-10293"
                placeholderTextColor={colors.text.secondary}
                autoCapitalize="characters"
                style={styles.input}
              />
              <PrimaryButton
                title={loading ? "Checking..." : "Find Household"}
                fullWidth
                disabled={loading}
                onPress={() => findHousehold()}
                style={styles.find}
              />
            </View>
            {error ? <Notice text={error} /> : null}
          </>
        ) : null}

        {stage === "household" && center && household ? (
          <>
            <ButtonBase
              title="Back to lookup"
              variant="text"
              onPress={resetLookup}
              leftIcon={
                <Ionicons name="arrow-back" size={17} color={colors.primary} />
              }
              style={styles.back}
            />
            <ActiveCenter center={center} onChange={() => setStage("center")} />
            <Text style={styles.title}>{household.name}</Text>
            <View style={styles.infoCard}>
              <Info label="Household ID" value={household.id} />
              <Info label="Head" value={household.head || "Not provided"} />
              <Info
                label="Barangay"
                value={household.barangay || "Not provided"}
                last
              />
            </View>
            <Text style={styles.sectionTitle}>Present Members</Text>
            <View style={styles.infoCard}>
              {household.members.map((member, index) => (
                <Pressable
                  key={member.id}
                  accessibilityRole="checkbox"
                  accessibilityState={{
                    checked: selectedMembers.includes(member.id),
                  }}
                  style={[styles.memberRow, index > 0 && styles.divider]}
                  onPress={() =>
                    setSelectedMembers((current) =>
                      current.includes(member.id)
                        ? current.filter((id) => id !== member.id)
                        : [...current, member.id],
                    )
                  }
                >
                  <View
                    style={[
                      styles.check,
                      selectedMembers.includes(member.id) && styles.checkOn,
                    ]}
                  >
                    {selectedMembers.includes(member.id) ? (
                      <Ionicons
                        name="checkmark"
                        size={15}
                        color={colors.text.inverse}
                      />
                    ) : null}
                  </View>
                  <Text style={styles.memberName}>
                    {member.name || "Unnamed member"}
                  </Text>
                  <Text style={styles.memberRelation}>
                    {member.relationship}
                  </Text>
                </Pressable>
              ))}
              {!household.members.length ? (
                <Text style={styles.emptyText}>
                  No members listed for this household.
                </Text>
              ) : null}
            </View>
            {error ? <Notice text={error} /> : null}
            <PrimaryButton
              title={loading ? "Saving..." : "Check In Household"}
              fullWidth
              disabled={loading || !selectedCenterScannable}
              onPress={submitCheckin}
              style={styles.submit}
            />
          </>
        ) : null}

        {stage === "manual" && center ? (
          <View style={styles.manualForm}>
            <ActiveCenter center={center} onChange={() => setStage("center")} />
            <Text style={styles.manualTitle}>Manual Registration</Text>
            <View style={styles.manualCard}>
            <View style={styles.manualField}>
            <Text style={styles.manualLabel}>Household Name</Text>
            <TextInput
              accessibilityLabel="Household Name"
              placeholder="e.g. Dela Cruz Household"
              placeholderTextColor={colors.text.disabled}
              value={manualName}
              onChangeText={setManualName}
              style={styles.input}
            />
            </View>
            <View style={styles.manualField}>
            <Text style={styles.manualLabel}>Contact Number</Text>
            <TextInput
              accessibilityLabel="Contact Number"
              placeholder="09XX XXX XXXX"
              placeholderTextColor={colors.text.disabled}
              value={manualContact}
              onChangeText={setManualContact}
              keyboardType="phone-pad"
              style={styles.input}
            />
            </View>
            <View style={styles.manualField}>
            <Text style={styles.manualLabel}>Present Members (one name per line)</Text>
            <TextInput
              accessibilityLabel="Present Members (one name per line)"
              placeholder="Enter each member on a new line"
              placeholderTextColor={colors.text.disabled}
              value={manualMembers}
              onChangeText={setManualMembers}
              multiline
              textAlignVertical="top"
              style={[styles.input, styles.manualMembersInput]}
            />
            </View>
            </View>
            {error ? <Notice text={error} /> : null}
            <PrimaryButton
              title={loading ? "Saving..." : "Save Attendance"}
              disabled={loading || !selectedCenterAvailable}
              onPress={async () => {
                if (!selectedCenterAvailable) return;
                const names = manualMembers
                  .split("\n")
                  .map((name) => name.trim())
                  .filter(Boolean);
                if (!manualName.trim() || !names.length) {
                  setError("Enter the household name and present members.");
                  return;
                }
                setLoading(true);
                try {
                  const saved = await recordCheckin({
                    householdId: "MANUAL-" + Crypto.randomUUID(),
                    householdName: manualName.trim(),
                    evacuationCenter: center.name,
                    evacuationCenterId: center.id,
                    manual: true,
                    contact: manualContact.trim(),
                    memberNames: names,
                    memberIds: names.map((_, index) => String(index)),
                  });
                  setOutcome(saved.status);
                  setManualName("");
                  setManualMembers("");
                  setManualContact("");
                  setStage("success");
                } catch (err) {
                  setError(
                    err instanceof Error
                      ? err.message
                      : "Unable to save attendance.",
                  );
                } finally {
                  setLoading(false);
                }
              }}
            />
            <ButtonBase
              title="Back to scanner"
              variant="text"
              onPress={resetLookup}
            />
          </View>
        ) : null}
        {stage === "success" && center ? (
          <View style={styles.success}>
            <View style={styles.successIcon}>
              <Ionicons name="checkmark" size={38} color="#15803D" />
            </View>
            <Text style={styles.successTitle}>{outcome === 'already_checked_in' ? 'Already checked in' : outcome === 'already_processed' ? 'Attendance already processed' : outcome === 'queued' ? 'Pending upload' : 'Attendance saved.'}</Text>
            <Text style={styles.successText}>
              {outcome === 'already_checked_in' ? 'These residents are already registered at an evacuation center. No additional people were counted.' : outcome === 'already_processed' ? 'This attendance was already processed. No additional people were counted.' : outcome === 'checked_in' ? 'Attendance confirmed. Only eligible members were counted.' : 'Saved on this device. Attendance uploads when a connection is available.'}
            </Text>
            <PrimaryButton
              title="Scan another household"
              fullWidth
              onPress={resetLookup}
              style={styles.submit}
            />
          </View>
        ) : null}
      </View>
    </ScreenContainer>
  );
}

function ActiveCenter({
  center,
  onChange,
}: {
  center: EvacuationCenter;
  onChange: () => void;
}) {
  return (
    <View style={styles.activeCenter}>
      <View style={styles.centerCopy}>
        <Text style={styles.eyebrow}>EVACUATION CENTER</Text>
        <Text style={styles.activeCenterName}>{center.name}</Text>
      </View>
      <ButtonBase
        title="Change"
        leftIcon={<Ionicons name="sync-outline" size={18} color={colors.primary} />}
        variant="text"
        onPress={onChange}
        style={styles.change}
        textStyle={styles.changeText}
      />
    </View>
  );
}

function Info({
  label,
  value,
  last = false,
}: {
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <View style={[styles.infoRow, !last && styles.divider]}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

function Notice({ text }: { text: string }) {
  return (
    <View style={styles.notice}>
      <Ionicons name="alert-circle-outline" size={18} color="#B91C1C" />
      <Text style={styles.noticeText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  manualForm: { gap: spacing.md },
  manualTitle: { ...typography.styles.screenTitle, fontWeight: 'normal', color: colors.text.primary },
  manualCard: { gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border.default, backgroundColor: colors.surface.default },
  manualField: { gap: spacing.sm },
  manualLabel: { fontFamily: fontFamily.medium, fontWeight: 'normal', fontSize: 13, lineHeight: 20, color: colors.text.primary },
  manualMembersInput: { height: 128, paddingVertical: 12 },
  content: {
    paddingHorizontal: 18,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
  },
  inner: { width: "100%", maxWidth: 560, alignSelf: "center" },
  title: {
    ...typography.styles.title,
    fontFamily: fontFamily.bold,
    fontSize: 25,
    lineHeight: 32,
    color: colors.text.primary,
    marginBottom: spacing.md,
  },
  subtitle: {
    ...typography.styles.body,
    color: colors.text.secondary,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 5,
    marginBottom: 19,
  },
  centerSortNote: { ...typography.styles.caption, color: colors.text.secondary, marginTop: 9, marginBottom: 4 },
  centerGroupTitle: { ...typography.styles.caption, fontFamily: fontFamily.semibold, color: colors.text.secondary, marginTop: 12, marginBottom: 8 },
  centerMetadata: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 6 },
  centerOccupancy: { ...typography.styles.caption, fontSize: 12, color: colors.text.secondary },
  centerStatus: { borderRadius: 5, paddingHorizontal: 6, paddingVertical: 2 },
  centerStatusText: { ...typography.styles.caption, fontFamily: fontFamily.medium, fontSize: 10, lineHeight: 14 },
  centerAvailable: { backgroundColor: '#EAF9EF' },
  centerNearlyFull: { backgroundColor: '#FFF4E5' },
  centerFull: { backgroundColor: '#FDEEEE' },
  centerUnavailable: { backgroundColor: '#F3F4F6' },
  availableText: { color: colors.success },
  nearlyFullText: { color: '#B45309' },
  fullText: { color: colors.danger },
  unavailableText: { color: colors.text.secondary },
  centerDistance: { ...typography.styles.caption, fontSize: 11, color: colors.text.disabled, marginTop: 5 },
  list: { gap: 11 },
  centerCard: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 104,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border.default,
    borderRadius: radius.lg,
    backgroundColor: colors.surface.default,
  },
  centerIcon: {
    width: 43,
    height: 43,
    borderRadius: 22,
    backgroundColor: "#EAF3FF",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  centerCopy: { flex: 1, minWidth: 0 },
  centerName: {
    ...typography.styles.body,
    fontFamily: fontFamily.semibold,
    fontSize: 16,
    lineHeight: 22,
    color: colors.text.primary,
  },
  centerAddress: {
    ...typography.styles.body,
    fontSize: 13,
    lineHeight: 18,
    color: colors.text.secondary,
    marginTop: 2,
  },
  capacity: {
    ...typography.styles.caption,
    fontFamily: fontFamily.medium,
    fontSize: 12,
    lineHeight: 17,
    color: "#15803D",
    marginTop: 6,
  },
  activeCenter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "#BFDBFE",
    borderRadius: radius.md,
    backgroundColor: "#F0F7FF",
    paddingLeft: 13,
    paddingVertical: 10,
    marginBottom: 20,
  },
  eyebrow: {
    ...typography.styles.caption,
    fontFamily: fontFamily.bold,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.6,
    color: colors.primary,
  },
  activeCenterName: {
    ...typography.styles.body,
    fontFamily: fontFamily.semibold,
    fontSize: 14,
    lineHeight: 20,
    color: colors.text.primary,
    marginTop: 2,
  },
  change: { minHeight: 36, paddingHorizontal: 12, marginRight: 3 },
  changeText: { fontFamily: fontFamily.semibold, fontSize: 13 },
  scannerCard: {
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border.default,
    borderRadius: radius.lg,
    backgroundColor: colors.surface.default,
    padding: spacing.lg,
  },
  scannerTitle: {
    ...typography.styles.body,
    fontFamily: fontFamily.semibold,
    fontSize: 16,
    color: colors.text.primary,
    marginTop: 10,
    marginBottom: 12,
  },
  input: {
    alignSelf: "stretch",
    height: 48,
    borderWidth: 1,
    borderColor: colors.border.default,
    backgroundColor: colors.surface.elevated,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    ...typography.styles.body,
    fontFamily: fontFamily.regular,
    fontWeight: 'normal',
    fontSize: 14,
    lineHeight: 21,
    color: colors.text.primary,
  },
  find: { marginTop: 13 },
  notice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    borderWidth: 1,
    borderColor: "#FECACA",
    backgroundColor: "#FEF2F2",
    borderRadius: radius.md,
    padding: 10,
    marginTop: 12,
  },
  noticeText: {
    flex: 1,
    ...typography.styles.body,
    fontFamily: fontFamily.medium,
    fontSize: 13,
    color: "#B91C1C",
  },
  back: {
    alignSelf: "flex-start",
    minHeight: 38,
    paddingHorizontal: 0,
    marginBottom: 7,
  },
  infoCard: {
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.border.default,
    borderRadius: radius.lg,
    backgroundColor: colors.surface.default,
    marginTop: 14,
  },
  infoRow: { paddingVertical: 11 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.border.default },
  infoLabel: {
    ...typography.styles.caption,
    fontFamily: fontFamily.bold,
    fontSize: 10,
    letterSpacing: 0.4,
    color: colors.text.secondary,
    textTransform: "uppercase",
  },
  infoValue: {
    ...typography.styles.body,
    fontFamily: fontFamily.semibold,
    fontSize: 14,
    lineHeight: 20,
    color: colors.text.primary,
    marginTop: 3,
  },
  sectionTitle: {
    ...typography.styles.body,
    fontFamily: fontFamily.semibold,
    fontSize: 17,
    color: colors.text.primary,
    marginTop: 22,
  },
  memberRow: {
    minHeight: 57,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  check: {
    width: 23,
    height: 23,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.border.default,
    alignItems: "center",
    justifyContent: "center",
  },
  checkOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  memberName: {
    flex: 1,
    ...typography.styles.body,
    fontFamily: fontFamily.medium,
    fontSize: 14,
    color: colors.text.primary,
  },
  memberRelation: {
    ...typography.styles.caption,
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.text.secondary,
  },
  emptyText: {
    ...typography.styles.body,
    color: colors.text.secondary,
    paddingVertical: 18,
    textAlign: "center",
  },
  submit: { marginTop: 17 },
  success: { alignItems: "center", paddingTop: 65 },
  successIcon: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: "#DCFCE7",
    alignItems: "center",
    justifyContent: "center",
  },
  successTitle: {
    ...typography.styles.title,
    fontFamily: fontFamily.bold,
    fontSize: 22,
    lineHeight: 29,
    color: colors.text.primary,
    textAlign: "center",
    marginTop: 20,
  },
  successText: {
    ...typography.styles.body,
    fontSize: 14,
    lineHeight: 21,
    color: colors.text.secondary,
    textAlign: "center",
    marginTop: 8,
  },
  pressed: { opacity: 0.76 },
});
