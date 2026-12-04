import { useEffect, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { FilePreview } from "@/components/FilePreview";
import { cn } from "@/lib/utils";
import { findByName, useMasterOptions } from "@/lib/masters";
import {
  AlertCircle, Box, CheckCircle, Eye, EyeOff, FileCheck, FileText, Image as ImageIcon, Info, Lock,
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

export const SUBMISSION_STEPS = [
  { title: "Location & Category", icon: MapPin, description: "Where and what type of cultural content" },
  { title: "Content Details", icon: FileText, description: "Describe your cultural heritage material" },
  { title: "Upload Content", icon: UploadIcon, description: "Upload your cultural heritage file" },
  { title: "Consent Documentation", icon: Shield, description: "Provide ethical consent documentation" },
  { title: "Access & Permissions", icon: Lock, description: "Set access levels and permissions" },
  { title: "Additional Information", icon: Info, description: "Optional supporting documents" },
];

export interface SubmissionFormValues {
  country: string;
  stateRegion: string;
  tribe: string;
  clan: string;
  village: string;
  culturalDomain: string;
  title: string;
  description: string;
  keywords: string;
  language: string;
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
  country: "", stateRegion: "", tribe: "", clan: "", village: "", culturalDomain: "", title: "",
  description: "", keywords: "", language: "", culturalSignificance: "",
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
    country: s.country || "",
    stateRegion: s.stateRegion || "",
    tribe: s.tribe || "",
    clan: s.clan || "",
    village: s.village || "",
    culturalDomain: s.culturalDomain || "",
    title: s.title || "",
    description: s.description || "",
    keywords: Array.isArray(s.keywords) ? s.keywords.join(", ") : s.keywords || "",
    language: s.language || "",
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
    contentWarnings: s.contentWarnings || [],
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

/** Returns the first problem with steps 1–6, or "" when the step is valid. */
export function stepError(step: number, v: SubmissionFormValues, existing: ExistingFiles = {}): string {
  switch (step) {
    case 1:
      return !v.country || !v.stateRegion || !v.tribe || !v.culturalDomain || !v.title
        ? "Please complete all required fields in this step" : "";
    case 2:
      return !v.description || !v.keywords ? "Description and keywords are required" : "";
    case 3:
      if (!v.contentFile && !existing.content) return "Please upload your cultural heritage content";
      if (v.contentFileType !== "image" && !v.language) return "Please specify the language used";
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
  const text: Record<string, string> = {
    country: v.country, stateRegion: v.stateRegion, tribe: v.tribe, clan: v.clan, village: v.village,
    culturalDomain: v.culturalDomain, title: v.title, description: v.description, keywords: v.keywords,
    language: v.language, dateOfRecording: y && m && d ? `${y}-${m}-${d}` : "",
    culturalSignificance: v.culturalSignificance, contentFileType: v.contentFileType,
    consentFileType: v.consentFileType, consentType: v.consentType, consentNames: v.consentNames,
    consentDate: v.consentDate, permissionType: JSON.stringify(v.permissionType),
    consentDuration: v.consentDuration, digitalSignature: v.digitalSignature, accessTier: v.accessTier,
    contentWarnings: JSON.stringify(v.contentWarnings), warningOtherText: v.warningOtherText,
    backgroundInfo: v.backgroundInfo,
  };
  for (const [key, value] of Object.entries(text)) body.append(key, value);
  const files = { contentFile: v.contentFile, consentFile: v.consentFile, translationFile: v.translationFile, verificationDoc: v.verificationDoc };
  for (const [key, file] of Object.entries(files)) if (file) body.append(key, file);
  return body;
}

const choiceCard = (active: boolean) =>
  `flex items-center space-x-3 border-2 rounded-sm p-4 cursor-pointer transition-all ${
    active ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"
  }`;

const Required = () => <span className="text-destructive">*</span>;

function FilePicker({ id, label, required, file, onFile, accept, existingUrl, previewType, hint }: {
  id: string;
  label: string;
  required?: boolean;
  file: File | null;
  onFile: (file: File) => void;
  accept: string;
  existingUrl?: string;
  /** Show a preview toggle, rendering stored files as this type. */
  previewType?: string;
  hint?: string;
}) {
  const [showPreview, setShowPreview] = useState(false);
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
      {previewType !== undefined && previewUrl && (
        <>
          <Button type="button" variant="outline" className="w-full" onClick={() => setShowPreview(!showPreview)}>
            {showPreview ? <EyeOff className="h-4 w-4 mr-2" /> : <Eye className="h-4 w-4 mr-2" />}
            {showPreview ? "Hide Preview" : "Show Preview"}
          </Button>
          {showPreview && (
            <div className="border rounded-sm p-4 bg-muted">
              <FilePreview url={previewUrl} type={file?.type || previewType} title={label} />
            </div>
          )}
        </>
      )}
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

/** Free text with the master list offered as suggestions (new names are still allowed). */
function SuggestInput({ id, value, onChange, placeholder, suggestions }: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  suggestions: { _id: string; name: string }[];
}) {
  return (
    <>
      <Input id={id} list={`${id}-options`} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} autoComplete="off" />
      <datalist id={`${id}-options`}>
        {suggestions.map((item) => <option key={item._id} value={item.name} />)}
      </datalist>
    </>
  );
}

/** Keywords as removable chips with suggestions from the keyword master list; stored comma-separated. */
function KeywordInput({ id, value, onChange, suggestions }: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  suggestions: { _id: string; name: string }[];
}) {
  const [draft, setDraft] = useState("");
  const tags = value.split(",").map((tag) => tag.trim()).filter(Boolean);
  const has = (tag: string) => tags.some((t) => t.toLowerCase() === tag.toLowerCase());

  const add = (raw: string) => {
    const tag = raw.split(",").join(" ").trim();
    if (tag && !has(tag)) onChange([...tags, tag].join(", "));
    setDraft("");
  };
  const remove = (tag: string) => onChange(tags.filter((t) => t !== tag).join(", "));

  return (
    <div className="space-y-2">
      {tags.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Chosen keywords">
          {tags.map((tag) => (
            <li key={tag}>
              <Badge variant="secondary" className="gap-1 pr-1 text-xs normal-case tracking-normal">
                {tag}
                <button type="button" onClick={() => remove(tag)} aria-label={`Remove ${tag}`} className="rounded-sm p-0.5 hover:bg-foreground/10">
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
        placeholder={tags.length ? "Add another keyword" : "Type a keyword and press Enter"}
        onChange={(e) => {
          const next = e.target.value;
          // Picking from the suggestion list fires a plain Event rather than an InputEvent.
          const picked = !(e.nativeEvent instanceof InputEvent) && suggestions.some((s) => s.name === next);
          if (picked || next.endsWith(",")) add(next);
          else setDraft(next);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            add(draft);
          } else if (e.key === "Backspace" && !draft && tags.length) {
            remove(tags[tags.length - 1]);
          }
        }}
        onBlur={() => draft.trim() && add(draft)}
      />
      <datalist id={`${id}-options`}>
        {suggestions.filter((s) => !has(s.name)).map((s) => <option key={s._id} value={s.name} />)}
      </datalist>
      <p className="text-xs text-muted-foreground">Press Enter or a comma after each keyword.</p>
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
    <div className="grid md:grid-cols-2 gap-3">
      {options.map((option) => (
        <div key={option} className="flex items-center space-x-2 border rounded-sm p-3">
          <Checkbox id={`${prefix}-${option}`} checked={selected.includes(option)} onCheckedChange={() => onToggle(option)} />
          <Label htmlFor={`${prefix}-${option}`} className="cursor-pointer flex-1">{option}</Label>
        </div>
      ))}
    </div>
  );
}

/** Renders one of steps 1–6. The parent owns the values and the step navigation. */
export function SubmissionFields({ step, values: v, onChange, existing = {} }: {
  step: number;
  values: SubmissionFormValues;
  onChange: (patch: Partial<SubmissionFormValues>) => void;
  existing?: ExistingFiles;
}) {
  const toggle = (field: "permissionType" | "contentWarnings", value: string) =>
    onChange({ [field]: v[field].includes(value) ? v[field].filter((x) => x !== value) : [...v[field], value] });
  const text = (field: keyof SubmissionFormValues) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange({ [field]: e.target.value });

  const countries = useMasterOptions("country");
  const countryId = findByName(countries, v.country)?._id;
  const states = useMasterOptions(countryId ? "state" : null, countryId);
  const stateId = findByName(states, v.stateRegion)?._id;
  const villages = useMasterOptions(stateId ? "village" : null, stateId);
  const tribes = useMasterOptions("tribe");
  const tribeId = findByName(tribes, v.tribe)?._id;
  const clans = useMasterOptions(tribeId ? "clan" : null, tribeId);
  const languages = useMasterOptions("language");
  const domains = useMasterOptions("culturalDomain");
  const keywords = useMasterOptions("keyword");
  const warnings = useMasterOptions("contentWarning");
  const names = (items: { name: string }[]) => items.map((item) => item.name);
  // Warnings already on the record stay ticked and visible even if since removed from the list.
  const warningOptions = [...names(warnings), ...v.contentWarnings.filter((w) => !names(warnings).includes(w))];
  const describesOther = v.contentWarnings.some((w) => w.toLowerCase() === "other");

  switch (step) {
    case 1:
      return (
        <div className="space-y-6">
          <div className="grid md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Country <Required /></Label>
              <OptionSelect value={v.country} onChange={(country) => onChange({ country, stateRegion: "", village: "" })} placeholder="Select country" options={names(countries)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sf-stateRegion">State / Region <Required /></Label>
              {states.length > 0 ? (
                <OptionSelect value={v.stateRegion} onChange={(stateRegion) => onChange({ stateRegion, village: "" })} placeholder="Select state / region" options={names(states)} />
              ) : (
                <Input id="sf-stateRegion" value={v.stateRegion} onChange={text("stateRegion")} placeholder="Enter state/region" />
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="sf-village">Village (Optional)</Label>
              <SuggestInput id="sf-village" value={v.village} onChange={(village) => onChange({ village })} placeholder="Choose or type a village" suggestions={villages} />
            </div>
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="sf-tribe">Tribe / Community <Required /></Label>
              <SuggestInput id="sf-tribe" value={v.tribe} onChange={(tribe) => onChange({ tribe })} placeholder="Choose or type a tribe/community" suggestions={tribes} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sf-clan">Clan / Sub-group (Optional)</Label>
              <SuggestInput id="sf-clan" value={v.clan} onChange={(clan) => onChange({ clan })} placeholder={v.tribe ? "Choose or type a clan" : "Choose a tribe first for suggestions"} suggestions={clans} />
            </div>
          </div>
          <Separator />
          <div className="space-y-2">
            <Label>Cultural Domain <Required /></Label>
            <OptionSelect value={v.culturalDomain} onChange={(culturalDomain) => onChange({ culturalDomain })} placeholder="Select cultural domain" options={names(domains)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="sf-title">Title of Material <Required /></Label>
            <Input id="sf-title" value={v.title} onChange={text("title")} placeholder="Enter a descriptive title" />
          </div>
        </div>
      );

    case 2:
      return (
        <div className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="sf-description">Description <Required /></Label>
            <Textarea id="sf-description" value={v.description} onChange={text("description")} placeholder="Describe the cultural significance and context..." rows={6} maxLength={1500} />
            <p className="text-xs text-muted-foreground text-right">{v.description.length}/1500 characters</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="sf-keywords">Keywords <Required /></Label>
            <KeywordInput id="sf-keywords" value={v.keywords} onChange={(value) => onChange({ keywords: value })} suggestions={keywords} />
          </div>
          <div className="space-y-2">
            <Label>Date of Recording / Creation (Optional)</Label>
            <div className="grid grid-cols-3 gap-2">
              <OptionSelect value={v.recordingYear} onChange={(recordingYear) => onChange({ recordingYear })} placeholder="Year" options={YEARS} />
              <OptionSelect value={v.recordingMonth} onChange={(recordingMonth) => onChange({ recordingMonth })} placeholder="Month" options={MONTHS} />
              <OptionSelect value={v.recordingDay} onChange={(recordingDay) => onChange({ recordingDay })} placeholder="Day" options={DAYS} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="sf-significance">Cultural Significance (Optional)</Label>
            <Textarea id="sf-significance" value={v.culturalSignificance} onChange={text("culturalSignificance")} placeholder="Explain the cultural importance and context..." rows={4} />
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
              <div className="grid md:grid-cols-2 gap-3">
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
          {v.contentFileType !== "image" && (
            <div className="space-y-2">
              <Label htmlFor="sf-language">Language / Dialect <Required /></Label>
              <SuggestInput id="sf-language" value={v.language} onChange={(language) => onChange({ language })} placeholder="Choose or type a language, e.g. Nagamese" suggestions={languages} />
            </div>
          )}
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>File Size Limit</AlertTitle>
            <AlertDescription>Maximum file size: 10MB</AlertDescription>
          </Alert>
          <FilePicker
            id="sf-contentFile"
            label="Content File"
            required
            file={v.contentFile}
            onFile={(contentFile) => onChange({ contentFile })}
            accept={config.accept}
            existingUrl={existing.content}
            previewType={v.contentFileType}
            hint={`Accepted formats: ${config.formats}`}
          />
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
              <div className="space-y-2">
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
            previewType={v.consentFileType}
          />
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Consent Type <Required /></Label>
              <OptionSelect value={v.consentType} onChange={(consentType) => onChange({ consentType })} placeholder="Select consent type" options={CONSENT_TYPES} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sf-consentDate">Consent Date <Required /></Label>
              <Input id="sf-consentDate" type="date" value={v.consentDate} onChange={text("consentDate")} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="sf-consentNames">Name(s) of Consenting Person(s) <Required /></Label>
            <Input id="sf-consentNames" value={v.consentNames} onChange={text("consentNames")} placeholder="Enter full name(s)" />
          </div>
          <div className="space-y-3">
            <Label>Permission Type <Required /></Label>
            <CheckboxGroup prefix="sf-permission" options={PERMISSION_TYPES} selected={v.permissionType} onToggle={(value) => toggle("permissionType", value)} />
          </div>
          <div className="grid md:grid-cols-2 gap-4">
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
              <div className="space-y-3">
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
            <CheckboxGroup prefix="sf-warning" options={warningOptions} selected={v.contentWarnings} onToggle={(value) => toggle("contentWarnings", value)} />
            {describesOther && (
              <Input placeholder="Specify other warning" value={v.warningOtherText} onChange={text("warningOtherText")} />
            )}
          </div>
        </div>
      );

    case 6:
      return (
        <div className="space-y-6">
          <Alert>
            <Info className="h-4 w-4" />
            <AlertTitle>Optional Information</AlertTitle>
            <AlertDescription>These fields are optional but help provide additional context</AlertDescription>
          </Alert>
          <FilePicker
            id="sf-translationFile"
            label="Translation File"
            file={v.translationFile}
            onFile={(translationFile) => onChange({ translationFile })}
            accept=".pdf,.docx,.txt"
            existingUrl={existing.translation}
          />
          <div className="space-y-2">
            <Label htmlFor="sf-background">Background Information</Label>
            <Textarea id="sf-background" value={v.backgroundInfo} onChange={text("backgroundInfo")} placeholder="Additional historical or cultural context..." rows={5} />
          </div>
          <FilePicker
            id="sf-verificationDoc"
            label="Verification Document from Community Elders/Scholars"
            file={v.verificationDoc}
            onFile={(verificationDoc) => onChange({ verificationDoc })}
            accept=".pdf,.jpg,.png"
            existingUrl={existing.verification}
          />
        </div>
      );

    default:
      return null;
  }
}
