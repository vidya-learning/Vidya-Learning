export type BoardCode =
  | "CBSE"
  | "ICSE"
  | "AP_STATE_BOARD"
  | "TS_STATE_BOARD"
  | "TN_STATE_BOARD"
  | "KA_STATE_BOARD"
  | "KL_STATE_BOARD"
  | "MH_STATE_BOARD"
  | "OTHER";

export const BOARD_OPTIONS: { value: BoardCode; label: string }[] = [
  { value: "CBSE", label: "CBSE" },
  { value: "ICSE", label: "ICSE" },
  { value: "AP_STATE_BOARD", label: "AP State Board" },
  { value: "TS_STATE_BOARD", label: "Telangana State Board" },
  { value: "TN_STATE_BOARD", label: "Tamil Nadu State Board" },
  { value: "KA_STATE_BOARD", label: "Karnataka State Board" },
  { value: "KL_STATE_BOARD", label: "Kerala State Board" },
  { value: "MH_STATE_BOARD", label: "Maharashtra State Board" },
  { value: "OTHER", label: "Other" },
];

export interface Organisation {
  id: string;
  orgCode: string;
  orgDomain: string | null;
  schoolName: string;
  schoolCode: string;
  board: BoardCode | string | null;
  principalName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  district: string;
  mandal: string | null;
  address: string | null;
  state: string | null;
  pincode: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PrincipalAccount {
  userId: string;
  email: string;
  temporaryPassword: string;
  role: "ADMIN";
  schoolId: string;
}

export interface CreateOrganisationInput {
  schoolName: string;
  shortName: string;
  principalName: string;
  schoolCode: string;
  board: BoardCode;
  customBoard?: string;
  district: string;
  state: string;
  mandal: string;
  address: string;
  pincode: string;
  contactEmail: string;
  contactPhone: string;
}

export interface CreateOrganisationResponse {
  organisation: Organisation;
  principalAccount: PrincipalAccount;
}

export interface ListOrganisationsResponse {
  organisations: Organisation[];
}

export interface SuggestShortNameResponse {
  shortName: string;
  orgDomain: string;
  principalEmail: string;
  available: boolean;
  reason?: string | null;
}

export interface UpdateOrganisationInput {
  schoolName: string;
  principalName: string;
  schoolCode: string;
  board: BoardCode;
  customBoard?: string;
  district: string;
  state: string;
  mandal: string;
  address: string;
  pincode: string;
  contactEmail: string;
  contactPhone: string;
}

export interface GetOrganisationResponse {
  organisation: Organisation;
}

export interface UpdateOrganisationResponse {
  organisation: Organisation;
}

export interface OrgStatsResponse {
  organisations: number;
  users: number;
  students: number;
  teachers: number;
  failedEvents: number;
}
