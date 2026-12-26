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
    title: string;
    description: string;
    imageUrl?: string | null;
    status: string;
    citizenId?: number | null;
    citizen?: { id: number; name: string; email: string; phone?: string | null } | null;
    feedback?: Feedback | null;
    createdAt: string;
    updatedAt: string;
};

export type Citizen = {
    id: number;
    name: string;
    email: string;
    phone?: string | null;
    nid?: string | null;
    createdAt?: string;
    complaints?: CitizenComplaint[];
};

export type Engineer = {
    id: number;
    name: string;
    email: string;
    phone?: string | null;
    specialization?: string | null;
    createdAt?: string;
};

export type RepairPhoto = { photoId: number; imageUrl: string; caption?: string | null; uploadedAt?: string };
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

export type ZoneOfficer = { id: number; name: string; email: string; nid: string };

export type Admin = {
    id: number;
    name: string;
    email: string;
    gender: string;
    phone_number: string;
    filename?: string | null;
};

export type LocationTree = {
    corporations: { name: string; zones: { name: string; wards: string[] }[] }[];
};
