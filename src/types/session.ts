export type NewsroomRole = 'Admin' | 'Editor' | 'Researcher' | 'AI Admin';

export interface SessionUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
  emailVerified: true;
}

export interface SessionInfo {
  user: SessionUser;
  role: NewsroomRole;
  adminApiPrefix?: string;
  authTime: string;
  issuedAtTime: string;
  expirationTime: string;
}
