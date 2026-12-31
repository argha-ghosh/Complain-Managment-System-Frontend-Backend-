// Shapes of the backend's JSON responses

export type Feedback = {
    feedbackId: number;
    rating: number;
    comment?: string | null;
    createdAt?: string;
};

export type CitizenComplaint = {
    complaintId: number;
    corporation: string;
    zone: string;
    ward: string;
    area?: string | null;
    title: string;
    description: string;
    imageUrl?: string | null;
    status: string;
    citizenId?: number | null;
    citizen?: { id: number; name: string; email: string; phone?: string | null } | null;
    feedback?: Feedback | null;
    latitude?: number | null;
    longitude?: number | null;
    priority?: Priority;
    /** YYYY-MM-DD */
    dueDate?: string | null;
    resolvedAt?: string | null;
    /** How many other citizens said "me too" */
    upvoteCount?: number;
    /** Sorted by the AI helper (or "Other") */
    category?: string | null;
    /** What the AI suggested; staff decide the real priority */
    aiPriority?: Priority | null;
    aiSummary?: string | null;
    /** Last time the overdue check raised its priority */
    escalatedAt?: string | null;
    /** Looks like an earlier report: same photo, or pinned right next to it */
    duplicateOfId?: number | null;
    duplicateReason?: "photo" | "nearby" | null;
    /** An officer folded this report into another one */
    mergedIntoId?: number | null;
    /** How "Resolved" was earned */
    repairProof?: "verified" | "no_pin" | "officer_closed" | null;
    /** Times the reporter said the repair didn't work */
    reopenCount?: number;
    reopenedAt?: string | null;
    reopenReason?: string | null;
    /** Only on /citizen/nearby results */
    distanceMeters?: number;
    createdAt: string;
    updatedAt: string;
};

export type Priority = "Low" | "Medium" | "High" | "Urgent";
export const PRIORITIES: Priority[] = ["Low", "Medium", "High", "Urgent"];

/** Open (not Resolved/Rejected) and past its due date */
export function isOverdue(c: Pick<CitizenComplaint, "dueDate" | "status">): boolean {
    if (!c.dueDate || c.status === "Resolved" || c.status === "Rejected") return false;
    return c.dueDate < new Date().toISOString().slice(0, 10);
}

export type TimelineEvent = {
    id: number;
    complaintId: number;
    type: "created" | "status" | "assigned" | "priority" | "note" | "photo" | "feedback" | "escalated" | "ai" | "duplicate" | "reopened";
    message: string;
    actorRole?: "citizen" | "zone_officer" | "field_engineer" | "admin" | null;
    actorName?: string | null;
    createdAt: string;
};

export type Analytics = {
    byMonth: { month: string; created: number; resolved: number }[];
    byZone: { corporation: string; zone: string; total: number; open: number; resolved: number }[];
    byStatus: Record<string, number>;
    byPriority: Record<string, number>;
    averageResolutionHours: number | null;
    resolvedCount: number;
    overdue: number;
    engineers: { id: number; name: string; assigned: number; resolved: number; rating: number | null }[];
    topUpvoted: { complaintId: number; title: string; zone: string; ward: string; status: string; upvotes: number }[];
    /** Pinned complaints for the heatmap */
    points: { lat: number; lng: number; open: boolean; priority: string }[];
    byCategory: { category: string; count: number }[];
    escalation: { enabled: boolean };
    aiEnabled: boolean;
};

export type Transparency = {
    total: number;
    resolved: number;
    open: number;
    rejected: number;
    overdue: number;
    resolutionRate: number | null;
    averageFixHours: number | null;
    medianFixHours: number | null;
    onTimeRate: number | null;
    meToo: number;
    reopened: number;
    merged: number;
    verifiedRate: number | null;
    averageRating: number | null;
    ratings: number;
    byMonth: { month: string; created: number; resolved: number }[];
    byZone: { corporation: string; zone: string; total: number; resolved: number; open: number; overdue: number; resolutionRate: number | null; averageFixHours: number | null; reopened: number }[];
    byCategory: { category: string; count: number }[];
    updatedAt: string;
};

export type AuditEntry = {
    id: number;
    action: string;
    actorRole: string | null;
    actorId: number | null;
    actorName: string | null;
    target: string | null;
    details: string | null;
    ip: string | null;
    createdAt: string;
};

export type Citizen = {
    id: number;
    name: string;
    email: string;
    phone?: string | null;
    nid?: string | null;
    createdAt?: string;
    complaints?: CitizenComplaint[];
    feedbacks?: Feedback[];
};

export type Engineer = {
    id: number;
    name: string;
    email: string;
    phone?: string | null;
    specialization?: string | null;
    createdAt?: string;
    assignments?: Assignment[];
};

export type PhotoKind = "before" | "progress" | "after";
export type RepairPhoto = {
    photoId: number;
    imageUrl: string;
    caption?: string | null;
    uploadedAt?: string;
    kind?: PhotoKind;
    /** Metres from the complaint's pin, when both have a location */
    distanceMeters?: number | null;
    locationSource?: "photo" | "device" | null;
};
export type EngineerComment = { commentId: number; comment: string; engineerId?: number; createdAt?: string };

export type Assignment = {
    assignmentId: number;
    engineerId: number;
    complaintId?: number | null;
    status: string;
    notes?: string | null;
    engineer?: Engineer;
    complaint?: CitizenComplaint | null;
    photos?: RepairPhoto[];
    comments?: EngineerComment[];
    createdAt: string;
    updatedAt?: string;
};

export type ZoneOfficer = {
    id: number;
    name: string;
    email: string;
    nid: string;
    /** Signed up on the website and not approved by an admin yet */
    pendingApproval?: boolean;
};

export type OfficerProfile = {
    profileId: number;
    zoneOfficerId: number;
    department?: string | null;
    experienceYears?: number | null;
    joinDate?: string | null;
};

export type AdminProfile = { id: number; address?: string | null; department?: string | null };

/** An entry in the admin's zone roster (admin_zone_officer table) */
export type RosterEntry = { id: number; name: string; zone: string; admin?: { id: number; name: string } | null };

export type Admin = {
    id: number;
    name: string;
    email: string;
    gender: string;
    phone_number: string;
    filename?: string | null;
    profile?: AdminProfile | null;
};

export type WardInfo = { name: string; areas: string[] };
export type ZoneInfo = { name: string; label: string; wards: WardInfo[] };
export type CorporationInfo = { name: string; short: string; zones: ZoneInfo[] };
export type LocationTree = { corporations: CorporationInfo[] };

/** What the backend worked out from a map pin; any part can be missing. */
export type LocatedPlace = {
    corporation: string | null;
    zone: string | null;
    ward: string | null;
    area: string | null;
    names: string[];
    inside: boolean;
};
