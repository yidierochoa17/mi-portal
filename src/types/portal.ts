export interface PortalUser {
  id: number;
  name: string;
  email: string;
  createdAt: string;
}

export interface LoginRecord {
  id: number;
  userId: number;
  userEmail: string;
  userName: string;
  ipAddress: string | null;
  userAgent: string | null;
  loggedInAt: string;
}

export interface AuthSessionResponse {
  user: PortalUser;
  currentLogin: LoginRecord | null;
  recentLogins: LoginRecord[];
  totalLogins: number;
}

export interface PortalProfileResponse {
  user: PortalUser;
  currentLogin: LoginRecord | null;
  recentLogins: LoginRecord[];
  totalLogins: number;
}

export type FieldErrors = Record<string, string>;

export class ApiRequestError extends Error {
  status: number;
  fieldErrors?: FieldErrors;

  constructor(message: string, status: number, fieldErrors?: FieldErrors) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}
