import {
  emptySubmissionForm,
  type ExistingFiles,
  type SubmissionFormValues,
} from "@/components/submission/SubmissionFields";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

/** A step-by-step saved upload (one per user), as returned by /api/submissions/drafts. */
export interface SubmissionDraft {
  _id: string;
  values: string;
  step: number;
  files: Partial<Record<keyof ExistingFiles, { url: string; name: string }>>;
  updatedAt: string;
}

const FILE_FIELDS = {
  contentFile: "content",
  consentFile: "consent",
  translationFile: "translation",
  verificationDoc: "verification",
} as const;
type FileField = keyof typeof FILE_FIELDS;

/** The form values without File objects (files are uploaded separately and kept on the draft). */
export function draftValues(v: SubmissionFormValues): string {
  const copy: Partial<SubmissionFormValues> = { ...v };
  for (const field of Object.keys(FILE_FIELDS) as FileField[]) delete copy[field];
  return JSON.stringify(copy);
}

/** Rebuilds the form from a saved draft; unknown or missing keys fall back to the empty form. */
export function formFromDraft(draft: SubmissionDraft): SubmissionFormValues {
  let saved: Partial<SubmissionFormValues> = {};
  try {
    saved = JSON.parse(draft.values);
  } catch {
    saved = {};
  }
  const form = { ...emptySubmissionForm };
  for (const key of Object.keys(form) as (keyof SubmissionFormValues)[]) {
    if (key in FILE_FIELDS || !(key in saved)) continue;
    const value = saved[key];
    if (typeof value === typeof form[key] || (Array.isArray(form[key]) && Array.isArray(value))) {
      (form as Record<string, unknown>)[key] = value;
    }
  }
  return form;
}

export const existingFromDraft = (draft: SubmissionDraft | null): ExistingFiles =>
  Object.fromEntries(Object.entries(draft?.files ?? {}).map(([key, file]) => [key, file?.url])) as ExistingFiles;

/** Files picked since the last save; they are uploaded with the next save. */
export const pendingFiles = (v: SubmissionFormValues) =>
  (Object.keys(FILE_FIELDS) as FileField[]).filter((field) => v[field]);

async function request(token: string | null, path: string, init: RequestInit = {}) {
  const response = await fetch(`${API_URL}/api/submissions/drafts${path}`, {
    ...init,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...init.headers },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data?.errors?.[0]?.msg || "Could not save your draft") as Error & { status: number; data: unknown };
    error.status = response.status;
    error.data = data;
    throw error;
  }
  return data;
}

export async function loadDraft(token: string | null): Promise<SubmissionDraft | null> {
  return (await request(token, "/current")).draft ?? null;
}

export async function discardDraft(token: string | null, id: string) {
  await request(token, `/${id}`, { method: "DELETE" });
}

/** Creates the draft on the first save and updates it afterwards, uploading any newly picked files. */
export async function saveDraft(
  token: string | null,
  id: string | null,
  values: SubmissionFormValues,
  step: number,
): Promise<SubmissionDraft> {
  const body = () => {
    const form = new FormData();
    form.append("values", draftValues(values));
    form.append("step", String(step));
    for (const field of pendingFiles(values)) form.append(field, values[field] as File);
    return form;
  };
  if (id) return (await request(token, `/${id}`, { method: "PATCH", body: body() })).draft;
  try {
    return (await request(token, "", { method: "POST", body: body() })).draft;
  } catch (error) {
    // A draft started in another tab: continue that one instead of failing.
    const existing = (error as { status?: number; data?: { draft?: SubmissionDraft } });
    if (existing.status === 409 && existing.data?.draft) {
      return (await request(token, `/${existing.data.draft._id}`, { method: "PATCH", body: body() })).draft;
    }
    throw error;
  }
}
