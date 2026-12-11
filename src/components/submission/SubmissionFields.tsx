import { useEffect, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { FilePreview } from "@/components/FilePreview";
import { cn } from "@/lib/utils";
import { findByName, useMasterOptions, type MasterOption } from "@/lib/masters";
import {
  Box, CheckCircle, FileCheck, FileText, Image as ImageIcon,
  MapPin, Music, Shield, Upload as UploadIcon, Video, X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

// One form for creating a submission (pages/user/Upload) and amending one (EditSubmissionModal).

// Countries, states, villages, tribes, languages and cultural domains come from the admin-managed
// master lists (lib/masters). The lists below are fixed by the backend schema.
const CONSENT_TYPES = ["Individual Consent", "Collective / Community Consent", "Custodian Consent"];
const PERMISSION_TYPES = ["Educational", "Research", "Cultural Display", "All the above"];

const ACCESS_TIERS = {
  Public: "Open for general or educational sharing",
  Restricted: "For approved researchers or verified community members only",
  "Confidential/Sacred": "Viewable only with explicit community consent",
};

const MAX_FILE_SIZE = 10 * 1024 * 1024;

export type ContentFileType = "audio" | "video" | "image" | "text" | "3d";
type ConsentFileType = "pdf" | "audio" | "video";

export const CONTENT_TYPE_CONFIG: Record<ContentFileType, { icon: typeof Music; label: string; formats: string; accept: string }> = {
  audio: { icon: Music, label: "Audio", formats: ".mp3, .wav", accept: "audio/mp3,audio/wav" },
  video: { icon: Video, label: "Video", formats: ".mp4, .mov", accept: "video/mp4,video/quicktime" },
  image: { icon: ImageIcon, label: "Image", formats: ".jpg, .png", accept: "image/jpeg,image/png" },
  text: { icon: FileText, label: "Text", formats: ".pdf, .docx", accept: "application/pdf,.docx" },
  "3d": { icon: Box, label: "3D Model", formats: ".obj, .glb", accept: ".obj,.glb" },
};

const CONSENT_FILE_TYPES: { value: ConsentFileType; label: string; icon: typeof Music; accept: string }[] = [
  { value: "pdf", label: "PDF (Written Consent)", icon: FileText, accept: "application/pdf" },
  { value: "audio", label: "Audio Recording", icon: Music, accept: "audio/*" },
  { value: "video", label: "Video Recording", icon: Video, accept: "video/*" },
];

// Each step shows a few form sections (rendered and validated per section below).
const SECTION_TITLES: Record<number, string> = {
  1: "Place & community",
  2: "Description",
  3: "Content file",
  6: "Supporting documents (optional)",
  4: "Consent",
  5: "Access",
};

export const SUBMISSION_STEPS = [
  { title: "About the material", icon: MapPin, description: "Where it comes from and what it is", sections: [1, 2] },
  { title: "Media", icon: UploadIcon, description: "The recording or file, plus any supporting documents", sections: [3, 6] },
  { title: "Consent & access", icon: Shield, description: "Consent records and who may see it", sections: [4, 5] },
];

/**
 * Master-list fields hold the chosen entry's id (sent to the server) and its name (for display only;
 * the server stores the name of the id it resolves).
 */
export interface SubmissionFormValues {
  countryId: string;
  country: string;
  stateRegionId: string;
  stateRegion: string;
  villageId: string;
  village: string;
  tribeId: string;
  tribe: string;
  clanId: string;
  clan: string;
  culturalDomainId: string;
  culturalDomain: string;
  languageId: string;
  language: string;
  keywordIds: string[];
  keywords: string[];
  contentWarningIds: string[];
  title: string;
  description: string;
  culturalSignificance: string;
  recordingYear: string;
  recordingMonth: string;
  recordingDay: string;
  contentFileType: ContentFileType;
  contentFile: File | null;
  consentFileType: ConsentFileType;
  consentFile: File | null;
  consentType: string;
  consentNames: string;
  consentDate: string;
  permissionType: string[];
  consentDuration: string;
  digitalSignature: string;
  accessTier: string;
  contentWarnings: string[];
  warningOtherText: string;
  translationFile: File | null;
  backgroundInfo: string;
  verificationDoc: File | null;
}

/** URLs of files already stored for a submission being amended; absent when creating. */
export interface ExistingFiles {
  content?: string;
  consent?: string;
  translation?: string;
  verification?: string;
}

export const emptySubmissionForm: SubmissionFormValues = {
  countryId: "", country: "", stateRegionId: "", stateRegion: "", villageId: "", village: "",
  tribeId: "", tribe: "", clanId: "", clan: "", culturalDomainId: "", culturalDomain: "",
  languageId: "", language: "", keywordIds: [], keywords: [], contentWarningIds: [],
  title: "", description: "", culturalSignificance: "",
  recordingYear: "", recordingMonth: "", recordingDay: "",
  contentFileType: "audio", contentFile: null,
  consentFileType: "pdf", consentFile: null, consentType: "", consentNames: "", consentDate: "",
  permissionType: [], consentDuration: "", digitalSignature: "",
  accessTier: "", contentWarnings: [], warningOtherText: "",
  translationFile: null, backgroundInfo: "", verificationDoc: null,
};

// Stored dates are UTC midnight ISO strings; reading the date part avoids a timezone day shift.
const isoDate = (value?: string) => (value ? value.slice(0, 10) : "");

export interface EditableSubmission {
  countryId?: string;
  stateRegionId?: string;
  villageId?: string;
  tribeId?: string;
  clanId?: string;
  culturalDomainId?: string;
  languageId?: string;
  keywordIds?: string[];
  contentWarningIds?: string[];
  country?: string;
  stateRegion?: string;
  tribe?: string;
  clan?: string;
  village?: string;
  culturalDomain?: string;
  title?: string;
  description?: string;
  keywords?: string | string[];
  language?: string;
  dateOfRecording?: string;
  culturalSignificance?: string;
  contentFileType?: string;
  contentUrl?: string;
  consent?: {
    fileType?: string;
    fileUrl?: string;
    consentType?: string;
    consentNames?: string;
    consentDate?: string;
    permissionType?: string[];
    duration?: string;
    digitalSignature?: string;
  };
  accessTier?: string;
  contentWarnings?: string[];
  warningOtherText?: string;
  backgroundInfo?: string;
  translationFileUrl?: string;
  verificationDocUrl?: string;
}

export function submissionToForm(s: EditableSubmission): SubmissionFormValues {
  const [recordingYear = "", recordingMonth = "", recordingDay = ""] = isoDate(s.dateOfRecording).split("-").filter(Boolean);
  return {
    ...emptySubmissionForm,
    countryId: s.countryId || "",
    country: s.country || "",
    stateRegionId: s.stateRegionId || "",
    stateRegion: s.stateRegion || "",
    villageId: s.villageId || "",
    village: s.village || "",
    tribeId: s.tribeId || "",
    tribe: s.tribe || "",
    clanId: s.clanId || "",
    clan: s.clan || "",
    culturalDomainId: s.culturalDomainId || "",
    culturalDomain: s.culturalDomain || "",
    languageId: s.languageId || "",
    language: s.language || "",
    // Names line up with ids; values saved before linking (no ids) have to be chosen again.
    keywordIds: s.keywordIds || [],
    keywords: s.keywordIds?.length && Array.isArray(s.keywords) ? s.keywords : [],
    contentWarningIds: s.contentWarningIds || [],
    title: s.title || "",
    description: s.description || "",
    culturalSignificance: s.culturalSignificance || "",
    recordingYear,
    recordingMonth,
    recordingDay,
    contentFileType: (s.contentFileType as ContentFileType) || "audio",
    consentFileType: (s.consent?.fileType as ConsentFileType) || "pdf",
    consentType: s.consent?.consentType || "",
    consentNames: s.consent?.consentNames || "",
    consentDate: isoDate(s.consent?.consentDate),
    permissionType: s.consent?.permissionType || [],
    consentDuration: s.consent?.duration || "",
    digitalSignature: s.consent?.digitalSignature || "",
    accessTier: s.accessTier || "",
    contentWarnings: s.contentWarningIds?.length ? s.contentWarnings || [] : [],
    warningOtherText: s.warningOtherText || "",
    backgroundInfo: s.backgroundInfo || "",
  };
}

export const existingFilesOf = (s: EditableSubmission): ExistingFiles => ({
  content: s.contentUrl,
  consent: s.consent?.fileUrl,
  translation: s.translationFileUrl,
  verification: s.verificationDocUrl,
});

const sizeError = (file: File | null, name: string) =>
  file && file.size > MAX_FILE_SIZE
    ? `${name} exceeds 10MB limit. Current: ${(file.size / 1024 / 1024).toFixed(2)}MB`
    : "";

/** Returns the first problem in one of the steps (1-based), or "" when the step is valid. */
export function stepError(step: number, v: SubmissionFormValues, existing: ExistingFiles = {}): string {
  for (const section of SUBMISSION_STEPS[step - 1]?.sections ?? []) {
    const error = sectionError(section, v, existing);
    if (error) return error;
  }
  return "";
}

function sectionError(section: number, v: SubmissionFormValues, existing: ExistingFiles): string {
  switch (section) {
    case 1:
      return !v.countryId || !v.stateRegionId || !v.tribeId || !v.culturalDomainId || !v.title
        ? "Please complete all required fields in this step" : "";
    case 2:
      return !v.description || v.keywordIds.length === 0 ? "Description and at least one keyword are required" : "";
    case 3:
      if (!v.contentFile && !existing.content) return "Please upload your cultural heritage content";
      if (v.contentFileType !== "image" && !v.languageId) return "Please choose the language used";
      return sizeError(v.contentFile, "Content file");
    case 4:
      if ((!v.consentFile && !existing.consent) || !v.consentType || !v.consentNames || !v.consentDate
        || v.permissionType.length === 0 || !v.consentDuration) return "All consent fields are mandatory";
      return sizeError(v.consentFile, "Consent document");
    case 5:
      return v.accessTier ? "" : "Please select an access tier";
    case 6:
      return sizeError(v.translationFile, "Translation file") || sizeError(v.verificationDoc, "Verification document");
    default:
      return "";
  }
}

/** Multipart body shared by POST /api/submissions and POST /api/amendments. */
export function toSubmissionFormData(v: SubmissionFormValues): FormData {
  const body = new FormData();
  const { recordingYear: y, recordingMonth: m, recordingDay: d } = v;
  // Master-list fields go as ids only; the server looks up their names.
  const text: Record<string, string> = {
    countryId: v.countryId, stateRegionId: v.stateRegionId, villageId: v.villageId, tribeId: v.tribeId,
    clanId: v.clanId, culturalDomainId: v.culturalDomainId, languageId: v.languageId,
    keywordIds: JSON.stringify(v.keywordIds), contentWarningIds: JSON.stringify(v.contentWarningIds),
    title: v.title, description: v.description, dateOfRecording: y && m && d ? `${y}-${m}-${d}` : "",
    culturalSignificance: v.culturalSignificance, contentFileType: v.contentFileType,
    consentFileType: v.consentFileType, consentType: v.consentType, consentNames: v.consentNames,
    consentDate: v.consentDate, permissionType: JSON.stringify(v.permissionType),
    consentDuration: v.consentDuration, digitalSignature: v.digitalSignature, accessTier: v.accessTier,
    warningOtherText: v.warningOtherText,
    backgroundInfo: v.backgroundInfo,
  };
  for (const [key, value] of Object.entries(text)) body.append(key, value);
  const files = { contentFile: v.contentFile, consentFile: v.consentFile, translationFile: v.translationFile, verificationDoc: v.verificationDoc };
  for (const [key, file] of Object.entries(files)) if (file) body.append(key, file);
  return body;
}

export interface FormChange {
  label: string;
  before: string;
  after: string;
}

const longDate = (iso: string) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "";

/** Every field that is sent, as readable text. Master-list fields are compared by name, as the server does. */
const readable = (v: SubmissionFormValues): [string, string][] => [
  ["Title", v.title],
  ["Description", v.description],
  ["Cultural significance", v.culturalSignificance],
  ["Keywords", v.keywords.join(", ")],
  ["Date of recording", v.recordingYear && v.recordingMonth && v.recordingDay
    ? longDate(`${v.recordingYear}-${v.recordingMonth}-${v.recordingDay}`) : ""],
  ["Country", v.country],
  ["State / Region", v.stateRegion],
  ["Village", v.village],
  ["Tribe / Community", v.tribe],
  ["Clan / Sub-group", v.clan],
  ["Cultural domain", v.culturalDomain],
  ["Language", v.language],
  ["Content type", CONTENT_TYPE_CONFIG[v.contentFileType]?.label ?? v.contentFileType],
  ["Consent document type", CONSENT_FILE_TYPES.find((t) => t.value === v.consentFileType)?.label ?? v.consentFileType],
  ["Consent type", v.consentType],
  ["Consent date", longDate(v.consentDate)],
  ["Consenting person(s)", v.consentNames],
  ["Permissions", v.permissionType.join(", ")],
  ["Duration", v.consentDuration],
  ["Digital signature", v.digitalSignature],
  ["Access tier", v.accessTier],
  ["Content warnings", v.contentWarnings.join(", ")],
  ["Other warning", v.warningOtherText],
  ["Background information", v.backgroundInfo],
];

const FILE_FIELDS = [
  ["contentFile", "content", "Content file"],
  ["consentFile", "consent", "Consent document"],
  ["translationFile", "translation", "Translation file"],
  ["verificationDoc", "verification", "Verification document"],
] as const;

// Stray spaces at either end and Windows line endings are not edits; the server ignores them too.
const tidy = (text: string) => text.replace(/\r\n?/g, "\n").trim();

/** What an amendment would change: the form as loaded (`before`) against the form now. */
export function formChanges(before: SubmissionFormValues, after: SubmissionFormValues, existing: ExistingFiles = {}): FormChange[] {
  const now = readable(after);
  const fields = readable(before)
    .map(([label, value], i) => ({ label, before: value, after: now[i][1] }))
    .filter((change) => tidy(change.before) !== tidy(change.after));
  const files = FILE_FIELDS.filter(([key]) => after[key]).map(([key, stored, label]) => ({
    label,
    before: existing[stored] ? "Current file" : "",
    after: `New file: ${after[key].name}`,
  }));
  return [...fields, ...files];
}

const choiceCard = (active: boolean) =>
  `flex items-center space-x-3 border-2 rounded-sm p-4 cursor-pointer transition-all ${
    active ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"
  }`;

const Required = () => <span className="text-destructive">*</span>;

function FilePicker({ id, label, required, file, onFile, accept, existingUrl, hint }: {
  id: string;
  label: string;
  required?: boolean;
  file: File | null;
  onFile: (file: File) => void;
  accept: string;
  existingUrl?: string;
  hint?: string;
}) {
  const blobUrl = useMemo(() => (file ? URL.createObjectURL(file) : ""), [file]);
  useEffect(() => () => { if (blobUrl) URL.revokeObjectURL(blobUrl); }, [blobUrl]);
  const previewUrl = blobUrl || existingUrl;

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>
        {existingUrl ? `Replace ${label} (Optional)` : label} {required && !existingUrl && <Required />}
      </Label>
      {existingUrl && !file && (
        <div className="p-3 bg-tier-public/5 border border-tier-public/30 rounded-sm flex items-center gap-2 text-sm text-tier-public">
          <CheckCircle className="h-4 w-4" />
          Current file is saved. Choose a new file below to replace it.
        </div>
      )}
      <div className="border-2 border-dashed rounded-sm p-6 text-center hover:border-primary transition-colors">
        <Input
          id={id}
          type="file"
          className="hidden"
          accept={accept}
          onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
        />
        <label htmlFor={id} className="cursor-pointer block">
          {file ? (
            <>
              <FileCheck className="h-10 w-10 mx-auto text-primary mb-2" />
              <p className="font-medium text-primary">{file.name}</p>
              <p className="text-xs text-muted-foreground mt-1">{(file.size / 1024 / 1024).toFixed(2)} MB · click to change</p>
            </>
          ) : (
            <>
              <UploadIcon className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
              <p className="text-sm text-muted-foreground">Click to {existingUrl ? "replace" : "upload"} {label.toLowerCase()}</p>
              {hint && <p className="text-xs text-muted-foreground mt-1">{hint}</p>}
            </>
          )}
        </label>
      </div>
      {previewUrl && <FilePreview url={previewUrl} title={file?.name ?? label} />}
    </div>
  );
}

const range = (length: number, at: (i: number) => string) => Array.from({ length }, (_, i) => at(i));
const YEARS = range(100, (i) => String(new Date().getFullYear() - i));
const MONTHS = range(12, (i) => String(i + 1).padStart(2, "0"));
const DAYS = range(31, (i) => String(i + 1).padStart(2, "0"));

function OptionSelect({ value, onChange, placeholder, options, className }: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  options: string[];
  className?: string;
}) {
  // A saved value missing from the list (e.g. later removed by an admin) stays selectable.
  const all = value && !options.includes(value) ? [value, ...options] : options;
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent className={cn("max-h-72", className)}>
        {all.map((option) => (
          <SelectItem key={option} value={option}>{option}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

const NONE = "__none";

/** A master-list choice stored by id. A saved entry missing from the list (e.g. now inactive) stays shown. */
export function IdSelect({ label, value, name, options, onChange, placeholder, optional, disabled }: {
  label: string;
  value: string;
  name: string;
  options: MasterOption[];
  onChange: (id: string, name: string) => void;
  placeholder: string;
  optional?: boolean;
  disabled?: boolean;
}) {
  const all = value && !options.some((o) => o._id === value)
    ? [{ _id: value, name: name || "Saved value", parent: null }, ...options]
    : options;
  return (
    <Select
      value={value || (optional ? NONE : "")}
      onValueChange={(id) => (id === NONE ? onChange("", "") : onChange(id, all.find((o) => o._id === id)?.name ?? ""))}
      disabled={disabled}
    >
      <SelectTrigger aria-label={label}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent className="max-h-72">
        {optional && <SelectItem value={NONE}>None</SelectItem>}
        {all.map((o) => <SelectItem key={o._id} value={o._id}>{o.name}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

/** Keywords as removable chips, chosen only from the keyword master list. */
function KeywordPicker({ id, ids, names, options, onChange }: {
  id: string;
  ids: string[];
  names: string[];
  options: MasterOption[];
  onChange: (ids: string[], names: string[]) => void;
}) {
  const [draft, setDraft] = useState("");
  const [missing, setMissing] = useState("");

  const add = (raw: string) => {
    if (!raw.trim()) return;
    const match = findByName(options, raw);
    if (!match) return setMissing(raw.trim());
    setMissing("");
    setDraft("");
    if (!ids.includes(match._id)) onChange([...ids, match._id], [...names, match.name]);
  };
  const remove = (index: number) => onChange(ids.filter((_, i) => i !== index), names.filter((_, i) => i !== index));

  return (
    <div className="space-y-2">
      {ids.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Chosen keywords">
          {ids.map((keywordId, index) => (
            <li key={keywordId}>
              <Badge variant="secondary" className="gap-1 pr-1 text-xs normal-case tracking-normal">
                {names[index]}
                <button type="button" onClick={() => remove(index)} aria-label={`Remove ${names[index]}`} className="rounded-sm p-0.5 hover:bg-foreground/10">
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            </li>
          ))}
        </ul>
      )}
      <Input
        id={id}
        list={`${id}-options`}
        value={draft}
        autoComplete="off"
        placeholder={ids.length ? "Add another keyword" : "Start typing and choose a keyword"}
        aria-describedby={`${id}-hint`}
        onChange={(e) => {
          const next = e.target.value;
          setMissing("");
          // Picking from the suggestion list fires a plain Event rather than an InputEvent.
          if (!(e.nativeEvent instanceof InputEvent) && findByName(options, next)) add(next);
          else setDraft(next);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            add(draft);
          } else if (e.key === "Backspace" && !draft && ids.length) {
            remove(ids.length - 1);
          }
        }}
      />
      <datalist id={`${id}-options`}>
        {options.filter((o) => !ids.includes(o._id)).map((o) => <option key={o._id} value={o.name} />)}
      </datalist>
      <p id={`${id}-hint`} className={cn("text-xs", missing ? "text-destructive" : "text-muted-foreground")}>
        {missing
          ? `“${missing}” isn't in the keyword list. Choose one of the suggestions, or ask an admin to add it.`
          : "Choose from the suggestions; press Enter to add."}
      </p>
    </div>
  );
}

function CheckboxGroup({ prefix, options, selected, onToggle }: {
  prefix: string;
  options: string[];
  selected: string[];
  onToggle: (value: string) => void;
}) {
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
      {options.map((option) => (
        <div key={option} className="flex items-center space-x-2 border rounded-sm p-3">
          <Checkbox id={`${prefix}-${option}`} checked={selected.includes(option)} onCheckedChange={() => onToggle(option)} />
          <Label htmlFor={`${prefix}-${option}`} className="cursor-pointer flex-1">{option}</Label>
        </div>
      ))}
    </div>
  );
}

/** Renders one step's sections. The parent owns the values and the step navigation. */
export function SubmissionFields({ step, values: v, onChange, existing = {} }: {
  step: number;
  values: SubmissionFormValues;
  onChange: (patch: Partial<SubmissionFormValues>) => void;
  existing?: ExistingFiles;
}) {
  const toggle = (field: "permissionType", value: string) =>
    onChange({ [field]: v[field].includes(value) ? v[field].filter((x) => x !== value) : [...v[field], value] });
  const text = (field: keyof SubmissionFormValues) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange({ [field]: e.target.value });

  const countries = useMasterOptions("country");
  const states = useMasterOptions(v.countryId ? "state" : null, v.countryId);
  const villages = useMasterOptions(v.stateRegionId ? "village" : null, v.stateRegionId);
  const tribes = useMasterOptions("tribe");
  const clans = useMasterOptions(v.tribeId ? "clan" : null, v.tribeId);
  const languages = useMasterOptions("language");
  const domains = useMasterOptions("culturalDomain");
  const keywords = useMasterOptions("keyword");
  const warnings = useMasterOptions("contentWarning");

  // Warnings already on the record stay ticked and visible even if since deactivated.
  const savedWarnings = v.contentWarningIds.map((_id, i) => ({ _id, name: v.contentWarnings[i] ?? "", parent: null }));
  const warningOptions = [...warnings, ...savedWarnings.filter((s) => !warnings.some((w) => w._id === s._id))];
  const toggleWarning = (option: MasterOption) => {
    const selected = savedWarnings.filter((s) => s._id !== option._id);
    const next = v.contentWarningIds.includes(option._id) ? selected : [...savedWarnings, option];
    onChange({ contentWarningIds: next.map((w) => w._id), contentWarnings: next.map((w) => w.name) });
  };
  const describesOther = v.contentWarnings.some((w) => w.toLowerCase() === "other");

  return (
    <div className="divide-y">
      {(SUBMISSION_STEPS[step - 1]?.sections ?? []).map((n) => (
        <section key={n} aria-labelledby={`sf-section-${n}`} className="space-y-5 py-8 first:pt-0 last:pb-0">
          <h3 id={`sf-section-${n}`} className="font-label text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            {SECTION_TITLES[n]}
          </h3>
          {section(n)}
        </section>
      ))}
    </div>
  );

  function section(n: number) {
  switch (n) {
    case 1:
      return (
        <div className="space-y-6">
          <div className="grid md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Country <Required /></Label>
              <IdSelect
                label="Country"
                value={v.countryId}
                name={v.country}
                options={countries}
                placeholder="Select country"
                onChange={(countryId, country) =>
                  onChange({ countryId, country, stateRegionId: "", stateRegion: "", villageId: "", village: "" })
                }
              />
            </div>
            <div className="space-y-2">
              <Label>State / Region <Required /></Label>
              <IdSelect
                label="State / region"
                value={v.stateRegionId}
                name={v.stateRegion}
                options={states}
                disabled={!v.countryId}
                placeholder={!v.countryId ? "Select a country first" : states.length ? "Select state / region" : "None set up for this country yet"}
                onChange={(stateRegionId, stateRegion) => onChange({ stateRegionId, stateRegion, villageId: "", village: "" })}
              />
            </div>
            <div className="space-y-2">
              <Label>Village (Optional)</Label>
              <IdSelect
                label="Village"
                optional
                value={v.villageId}
                name={v.village}
                options={villages}
                disabled={!v.stateRegionId}
                placeholder="Select a state first"
                onChange={(villageId, village) => onChange({ villageId, village })}
              />
            </div>
            <div className="space-y-2">
              <Label>Tribe / Community <Required /></Label>
              <IdSelect
                label="Tribe / community"
                value={v.tribeId}
                name={v.tribe}
                options={tribes}
                placeholder="Select tribe / community"
                onChange={(tribeId, tribe) => onChange({ tribeId, tribe, clanId: "", clan: "" })}
              />
            </div>
            <div className="space-y-2">
              <Label>Clan / Sub-group (Optional)</Label>
              <IdSelect
                label="Clan / sub-group"
                optional
                value={v.clanId}
                name={v.clan}
                options={clans}
                disabled={!v.tribeId}
                placeholder="Select a tribe first"
                onChange={(clanId, clan) => onChange({ clanId, clan })}
              />
            </div>
            <div className="space-y-2">
              <Label>Cultural Domain <Required /></Label>
              <IdSelect
                label="Cultural domain"
                value={v.culturalDomainId}
                name={v.culturalDomain}
                options={domains}
                placeholder="Select cultural domain"
                onChange={(culturalDomainId, culturalDomain) => onChange({ culturalDomainId, culturalDomain })}
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Not in a list? Ask an administrator to add it under Master &amp; Configuration.
          </p>
          <div className="space-y-2">
            <Label htmlFor="sf-title">Title of Material <Required /></Label>
            <Input id="sf-title" value={v.title} onChange={text("title")} placeholder="Enter a descriptive title" />
          </div>
        </div>
      );

    case 2:
      return (
        <div className="grid gap-x-6 gap-y-6 lg:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="sf-description">Description <Required /></Label>
            <Textarea id="sf-description" value={v.description} onChange={text("description")} placeholder="Describe the cultural significance and context..." rows={6} maxLength={1500} />
            <p className="text-xs text-muted-foreground text-right">{v.description.length}/1500 characters</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="sf-significance">Cultural Significance (Optional)</Label>
            <Textarea id="sf-significance" value={v.culturalSignificance} onChange={text("culturalSignificance")} placeholder="Explain the cultural importance and context..." rows={6} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="sf-keywords">Keywords <Required /></Label>
            <KeywordPicker
              id="sf-keywords"
              ids={v.keywordIds}
              names={v.keywords}
              options={keywords}
              onChange={(keywordIds, names) => onChange({ keywordIds, keywords: names })}
            />
          </div>
          <div className="space-y-2">
            <Label>Date of Recording / Creation (Optional)</Label>
            <div className="grid grid-cols-3 gap-2">
              <OptionSelect value={v.recordingYear} onChange={(recordingYear) => onChange({ recordingYear })} placeholder="Year" options={YEARS} />
              <OptionSelect value={v.recordingMonth} onChange={(recordingMonth) => onChange({ recordingMonth })} placeholder="Month" options={MONTHS} />
              <OptionSelect value={v.recordingDay} onChange={(recordingDay) => onChange({ recordingDay })} placeholder="Day" options={DAYS} />
            </div>
          </div>
        </div>
      );

    case 3: {
      const config = CONTENT_TYPE_CONFIG[v.contentFileType];
      return (
        <div className="space-y-6">
          <div className="space-y-4">
            <Label>Content Type <Required /></Label>
            <RadioGroup value={v.contentFileType} onValueChange={(contentFileType: ContentFileType) => onChange({ contentFileType })}>
              <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {Object.entries(CONTENT_TYPE_CONFIG).map(([type, { icon: Icon, label, formats }]) => (
                  <div key={type} className={choiceCard(v.contentFileType === type)}>
                    <RadioGroupItem value={type} id={`sf-type-${type}`} />
                    <Label htmlFor={`sf-type-${type}`} className="flex items-center gap-3 cursor-pointer flex-1">
                      <Icon className="h-5 w-5" />
                      <div>
                        <p className="font-medium">{label}</p>
                        <p className="text-xs text-muted-foreground">{formats}</p>
                      </div>
                    </Label>
                  </div>
                ))}
              </div>
            </RadioGroup>
          </div>
          <div className="grid gap-6 lg:grid-cols-[1fr_2fr]">
            {v.contentFileType !== "image" && (
              <div className="space-y-2">
                <Label>Language / Dialect <Required /></Label>
                <IdSelect
                  label="Language / dialect"
                  value={v.languageId}
                  name={v.language}
                  options={languages}
                  placeholder="Select language"
                  onChange={(languageId, language) => onChange({ languageId, language })}
                />
              </div>
            )}
            <div className={cn(v.contentFileType === "image" && "lg:col-span-2")}>
              <FilePicker
                id="sf-contentFile"
                label="Content File"
                required
                file={v.contentFile}
                onFile={(contentFile) => onChange({ contentFile })}
                accept={config.accept}
                existingUrl={existing.content}
                hint={`Accepted formats: ${config.formats} · Maximum 10MB`}
              />
            </div>
          </div>
        </div>
      );
    }

    case 4:
      return (
        <div className="space-y-6">
          <Alert className="border-foreground/60 bg-muted">
            <Shield className="h-4 w-4 text-primary" />
            <AlertTitle>Ethical Consent Required</AlertTitle>
            <AlertDescription>All uploads must include documented consent from relevant stakeholders</AlertDescription>
          </Alert>
          <div className="space-y-4">
            <Label>Consent Document Type <Required /></Label>
            <RadioGroup value={v.consentFileType} onValueChange={(consentFileType: ConsentFileType) => onChange({ consentFileType })}>
              <div className="grid gap-3 md:grid-cols-3">
                {CONSENT_FILE_TYPES.map(({ value, label, icon: Icon }) => (
                  <div key={value} className={choiceCard(v.consentFileType === value)}>
                    <RadioGroupItem value={value} id={`sf-consent-${value}`} />
                    <Label htmlFor={`sf-consent-${value}`} className="flex items-center gap-2 cursor-pointer flex-1">
                      <Icon className="h-4 w-4" />
                      {label}
                    </Label>
                  </div>
                ))}
              </div>
            </RadioGroup>
          </div>
          <FilePicker
            id="sf-consentFile"
            label="Consent Document"
            required
            file={v.consentFile}
            onFile={(consentFile) => onChange({ consentFile })}
            accept={CONSENT_FILE_TYPES.find((t) => t.value === v.consentFileType)?.accept ?? "*"}
            existingUrl={existing.consent}
          />
          <div className="grid md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Consent Type <Required /></Label>
              <OptionSelect value={v.consentType} onChange={(consentType) => onChange({ consentType })} placeholder="Select consent type" options={CONSENT_TYPES} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sf-consentDate">Consent Date <Required /></Label>
              <Input id="sf-consentDate" type="date" value={v.consentDate} onChange={text("consentDate")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sf-consentNames">Name(s) of Consenting Person(s) <Required /></Label>
              <Input id="sf-consentNames" value={v.consentNames} onChange={text("consentNames")} placeholder="Enter full name(s)" />
            </div>
          </div>
          <div className="space-y-3">
            <Label>Permission Type <Required /></Label>
            <CheckboxGroup prefix="sf-permission" options={PERMISSION_TYPES} selected={v.permissionType} onToggle={(value) => toggle("permissionType", value)} />
          </div>
          <div className="grid md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Duration / Validity <Required /></Label>
              <Select value={v.consentDuration} onValueChange={(consentDuration) => onChange({ consentDuration })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select duration" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="permanent">Permanent</SelectItem>
                  <SelectItem value="temporary">Temporary (specify in notes)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="sf-signature">Digital Signature (Optional)</Label>
              <Input id="sf-signature" value={v.digitalSignature} onChange={text("digitalSignature")} placeholder="Enter digital signature" />
            </div>
          </div>
        </div>
      );

    case 5:
      return (
        <div className="space-y-6">
          <div className="space-y-4">
            <Label>Access Tier <Required /></Label>
            <RadioGroup value={v.accessTier} onValueChange={(accessTier) => onChange({ accessTier })}>
              <div className="grid gap-3 md:grid-cols-3">
                {Object.entries(ACCESS_TIERS).map(([tier, description]) => (
                  <div key={tier} className={cn(choiceCard(v.accessTier === tier), "items-start")}>
                    <RadioGroupItem value={tier} id={`sf-tier-${tier}`} className="mt-1" />
                    <Label htmlFor={`sf-tier-${tier}`} className="cursor-pointer flex-1">
                      <p className="font-medium mb-1">{tier}</p>
                      <p className="text-xs text-muted-foreground">{description}</p>
                    </Label>
                  </div>
                ))}
              </div>
            </RadioGroup>
          </div>
          <Separator />
          <div className="space-y-3">
            <Label>Content Warnings (Optional)</Label>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {warningOptions.map((option) => (
                <div key={option._id} className="flex items-center space-x-2 border rounded-sm p-3">
                  <Checkbox
                    id={`sf-warning-${option._id}`}
                    checked={v.contentWarningIds.includes(option._id)}
                    onCheckedChange={() => toggleWarning(option)}
                  />
                  <Label htmlFor={`sf-warning-${option._id}`} className="cursor-pointer flex-1">{option.name}</Label>
                </div>
              ))}
            </div>
            {describesOther && (
              <Input placeholder="Specify other warning" value={v.warningOtherText} onChange={text("warningOtherText")} />
            )}
          </div>
        </div>
      );

    case 6:
      return (
        <div className="space-y-6">
          <p className="text-sm text-muted-foreground">Not required, but they help reviewers understand the material.</p>
          <div className="grid gap-6 lg:grid-cols-2">
            <FilePicker
              id="sf-translationFile"
              label="Translation File"
              file={v.translationFile}
              onFile={(translationFile) => onChange({ translationFile })}
              accept=".pdf,.docx,.txt"
              existingUrl={existing.translation}
            />
            <FilePicker
              id="sf-verificationDoc"
              label="Verification Document from Community Elders/Scholars"
              file={v.verificationDoc}
              onFile={(verificationDoc) => onChange({ verificationDoc })}
              accept=".pdf,.jpg,.png"
              existingUrl={existing.verification}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="sf-background">Background Information</Label>
            <Textarea id="sf-background" value={v.backgroundInfo} onChange={text("backgroundInfo")} placeholder="Additional historical or cultural context..." rows={4} />
          </div>
        </div>
      );

    default:
      return null;
  }
  }
}
