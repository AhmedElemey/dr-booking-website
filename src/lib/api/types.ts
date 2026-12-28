// Response shapes of the Dr booking API (spec section 4). Public read responses are
// already localized by the `Accept-Language` header, so names are single strings.

export type Paged<T> = {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
};

export type Specialty = { id: string; name: string; slug: string };

export type ClinicSummary = {
  id: string;
  slug: string;
  name: string;
  city: string;
  address?: string;
};

/** The clinic page: what /c/{slug} sends a patient to. */
export type ClinicPage = {
  id: string;
  slug: string;
  name: string;
  address: string;
  city: string;
  region: string;
  phone: string;
  latitude?: number | null;
  longitude?: number | null;
  timezone: string;
  logoUrl?: string | null;
  coverImageUrl?: string | null;
  doctors: number;
  /** Whether this clinic takes patient reports right now: the page shows the report link only when it does. */
  reportsEnabled?: boolean;
};

export type Named = { id: string; name: string };

/** `rating` is null when reviews are off or the doctor has none yet. */
export type Rating = { average: number; count: number };

export type DoctorSummary = {
  id: string;
  slug: string;
  name: string;
  photoUrl?: string | null;
  specialty: Specialty;
  clinic: ClinicSummary;
  yearsExperience?: number | null;
  consultationFeeEgp?: number | null;
  /** Reviews feature. */
  rating?: Rating | null;
  /** Video consultation feature. */
  offersVideo?: boolean;
  /** Insurance feature: providers this doctor accepts (empty when the feature is off). */
  insuranceProviders?: Named[];
  /** Doctor verification: the badge is right only while the clinic's switch is on and the approval still matches him. */
  verified?: boolean;
  /**
   * The doctor's own clinic's favouriteDoctors switch (B17). The heart follows this, never the deployment default: a
   * clinic that turned favourites on was showing a heart the API then refused.
   */
  favoritesEnabled?: boolean;
};

export type Clinic = ClinicSummary & {
  address: string;
  phone: string;
  latitude?: number | null;
  longitude?: number | null;
  timezone: string;
};

export type Service = {
  id: string;
  name: string;
  durationMinutes: number;
  priceEgp?: number | null;
};

export type DoctorProfile = Omit<DoctorSummary, "clinic"> & {
  bio?: string | null;
  clinic: Clinic;
  services: Service[];
};

export type Slot = {
  id: string;
  startsAt: string;
  endsAt: string;
  /** Wall-clock start in the clinic timezone, `HH:mm`. */
  local: string;
};

export type SlotDay = { date: string; slots: Slot[] };

/** Holiday calendar feature: a date the clinic is closed, with its name. */
export type ClosedDate = { date: string; name: string };

/** Why a date in the asked window has no open slot, from the API's `closedDays`. */
export type ClosedDayReason = "Holiday" | "WeeklyClosed" | "DoctorLeave" | "Full" | "NotPublished";

/** A date with no open slot and the reason the clinic gave for it. */
export type ClosedDay = { date: string; reason: ClosedDayReason; name?: string | null };

export type SlotsResponse = {
  doctorId: string;
  timezone: string;
  days: SlotDay[];
  closedDates?: ClosedDate[];
  closedDays?: ClosedDay[];
};

export type AppointmentStatus =
  | "Pending"
  | "Confirmed"
  | "CheckedIn"
  | "InProgress"
  | "Cancelled"
  | "Completed"
  | "NoShow";

export type AppointmentMode = "InPerson" | "Video";
export type PaymentStatus = "Unpaid" | "Pending" | "Paid" | "Refunded" | "DepositPaid";
export type InsuranceStatus = "Pending" | "Approved" | "Rejected";
export type FamilyRelation = "Child" | "Spouse" | "Parent" | "Sibling" | "Other";

export type FamilyMemberRef = { id: string; fullName: string; relation: FamilyRelation };

export type AppointmentInsurance = {
  provider: Named;
  memberNumber: string;
  status: InsuranceStatus;
  note?: string | null;
};

export type Appointment = {
  id: string;
  status: AppointmentStatus;
  slotId: string;
  startsAt: string;
  endsAt: string;
  /** Clinic wall-clock start with offset (`2026-11-02T09:00:00+02:00`). */
  startsAtLocal: string;
  timezone: string;
  doctor: { id: string; slug: string; name: string; photoUrl?: string | null };
  clinic: {
    id: string;
    name: string;
    address: string;
    phone: string;
    latitude?: number | null;
    longitude?: number | null;
  };
  service?: Service | null;
  patientNote?: string | null;
  /** F4: the doctor's follow-up — the interval he asked for and the clinic-local date it falls on. */
  followUpDays?: number | null;
  followUpOn?: string | null;
  cancelledBy?: "Patient" | "Clinic" | null;
  cancelReason?: string | null;
  /** Video consultation feature. */
  mode?: AppointmentMode;
  /** Online payments feature (always present from the API, meaningful only when on). */
  priceEgp?: number | null;
  discountEgp?: number | null;
  totalEgp?: number | null;
  paymentStatus?: PaymentStatus;
  /** Booking deposit: the part paid online. The rest is settled at the clinic. */
  depositRequiredEgp?: number;
  depositPaidEgp?: number;
  /** Family accounts feature. */
  familyMember?: FamilyMemberRef | null;
  /** Insurance feature. */
  insurance?: AppointmentInsurance | null;
  /** Reviews feature. */
  canReview?: boolean;
  review?: { rating: number; comment?: string | null } | null;
};

export type FamilyMember = {
  id: string;
  fullName: string;
  relation: FamilyRelation;
  dateOfBirth?: string | null;
  gender?: "Male" | "Female" | null;
  createdAt?: string;
};

export type FamilyMemberInput = {
  fullName: string;
  relation: FamilyRelation;
  dateOfBirth?: string | null;
  gender?: "Male" | "Female" | null;
};

export type WaitingStatus = "Waiting" | "Notified" | "Booked" | "Cancelled" | "Expired";

export type WaitingEntry = {
  id: string;
  doctor: { id: string; slug?: string; name: string; photoUrl?: string | null };
  date: string;
  status: WaitingStatus;
  notifiedAt?: string | null;
};

export type PaymentOutcome = "Pending" | "Paid" | "Failed" | "Refunded" | "Cancelled";

export type Payment = {
  id: string;
  appointmentId: string;
  amountEgp: number;
  status: PaymentOutcome;
};

export type PayStart = { paymentId: string; checkoutUrl: string };

export type InsuranceProvider = Named;

export type CouponReason =
  | "NotFound"
  | "Expired"
  | "NotStarted"
  | "Exhausted"
  | "PerPatientLimit"
  | "NotApplicable"
  | "NoPrice";

export type CouponCheck = {
  valid: boolean;
  /** Null while the clinic hides prices: the code applies, but its amount stays hidden. */
  discountEgp: number | null;
  /** Null while the clinic hides prices. */
  totalEgp: number | null;
  /** Why the code was refused: COUPON_INVALID, COUPON_EXPIRED, COUPON_NOT_STARTED, COUPON_EXHAUSTED, COUPON_ALREADY_USED. */
  code?: string | null;
  /** The older, coarser reason; kept for a refusal that carries no code. */
  reason?: CouponReason | null;
};

export type Promotion = {
  code: string;
  title: string;
  description?: string | null;
  discountType: "Percent" | "Fixed";
  value: number;
  validTo: string;
  doctorId?: string | null;
  serviceId?: string | null;
  /**
   * The clinic the code was made for. A clinic's own offer is only valid there, so the card names that clinic and
   * takes the patient to it; a platform campaign has none and names the platform instead.
   */
  clinicId?: string | null;
  clinicName?: string | null;
  clinicSlug?: string | null;
  /** The offer's banner on the home screen, set in the console. Null keeps the plain card. */
  imageUrl?: string | null;
  /**
   * True when the platform runs the coupon rather than a clinic: the card names the platform and the clinics it reaches
   * instead of one clinic, and its action is the doctors search.
   */
  platformOffer?: boolean;
  appliesToAllClinics?: boolean;
  clinicCount?: number;
};

export type Review = {
  rating: number;
  comment?: string | null;
  patientFirstName: string;
  createdAt: string;
  reply?: string | null;
};

export type VideoAccess = { joinUrl: string; opensAt: string; closesAt: string };

export type MedicalInfo = {
  bloodType?: string | null;
  allergies?: string | null;
  chronicConditions?: string | null;
  medications?: string | null;
  updatedAt?: string | null;
};

export type RecordKind = "Note" | "Diagnosis" | "Prescription" | "Attachment" | "Consent" | "Xray" | "VoiceNote";

export type RecordEntry = {
  id: string;
  kind: RecordKind;
  title: string;
  body?: string | null;
  attachmentUrl?: string | null;
  /** Flat name as the API sends it. */
  doctorName?: string | null;
  /** Nested form, kept for the demo backend. */
  doctor?: { id: string; name: string } | null;
  createdAt: string;
};

/** `GET /me/records`: own medical info plus the entries the clinic made visible. */
export type MyRecords = {
  medicalInfo: MedicalInfo | null;
  entries: RecordEntry[];
};

export type User = {
  id: string;
  phone: string;
  fullName: string | null;
  role: "Patient" | "Doctor" | "ClinicStaff" | "PlatformAdmin";
  preferredLanguage: "ar" | "en";
  doctorId?: string | null;
  clinicId?: string | null;
  /** WhatsApp reminders feature. */
  whatsAppOptIn?: boolean;
  /** Offers and recall messages. */
  marketingOptIn?: boolean;
  /** The patient's own place, from the platform's place list (item 13). Optional: nothing depends on it. */
  governorateId?: string | null;
  cityId?: string | null;
};

/** One city or markaz of the platform's place list: the localized name, and both names for the label. */
export type PlaceCity = {
  id: string;
  name: string;
  nameAr: string;
  nameEn: string;
};

/** One governorate with its cities, from `GET /places`. */
export type PlaceGovernorate = {
  id: string;
  /** The governorate's stable key ("cairo", "dakahlia"): what a public page addresses it by. */
  code: string;
  name: string;
  nameAr: string;
  nameEn: string;
  cities: PlaceCity[];
};

export type OtpVerifyResult = {
  isNewUser: boolean;
  user: User;
};

/** The public clinic-signup form's body (dr-booking-backend#290, CS1). */
export type ClinicSignupInput = {
  doctorNameAr: string;
  doctorNameEn: string;
  phone: string;
  specialtyId: string;
  clinicNameAr: string;
  clinicNameEn: string;
  governorateId: string;
  cityId: string;
  syndicateNumber: string;
  note?: string;
};

/** Raw token response of `POST /auth/otp/verify` and `POST /auth/refresh`. */
export type TokenResponse = {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  isNewUser?: boolean;
  user?: User;
};

export type DoctorSearchParams = {
  specialtyId?: string;
  /** The patient's own governorate and city: their area comes first, without hiding anyone else. */
  nearGovernorateId?: string;
  nearCityId?: string;
  city?: string;
  /** The governorate (Dakahlia, Gharbia, ...). */
  region?: string;
  /** One clinic by its slug: what a clinic page asks for. */
  clinic?: string;
  q?: string;
  insuranceProviderId?: string;
  page?: number;
  pageSize?: number;
};

/** A doctor the patient saved (F9). The fee follows the catalog's own rule, so it can be null. */
export type FavoriteDoctor = {
  doctorId: string;
  slug: string;
  name: string;
  photoUrl: string | null;
  specialtyName: string;
  clinicSlug: string;
  clinicName: string;
  consultationFeeEgp: number | null;
  savedAt: string;
};
