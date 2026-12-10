export interface SmtpSettings {
  enabled: boolean;
  host: string;
  port: number;
  security: "starttls" | "tls" | "none";
  authEnabled: boolean;
  username: string;
  fromName: string;
  fromEmail: string;
  replyTo: string;
  contactEmail: string;
  supportEmail: string;
  hasPassword: boolean;
}

export interface ApplicationSettings {
  schemaVersion: number;
  version: number;
  smtp: SmtpSettings;
  logoUrl: string;
  updatedAt: string | null;
  updatedBy: string | null;
}
