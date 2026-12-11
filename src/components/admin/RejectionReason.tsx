import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMasterOptions } from "@/lib/masters";

/** The text stored and emailed for a rejection: the standard reason, then the reviewer's note. */
export const withReason = (reason: string, note: string) => [reason, note.trim()].filter(Boolean).join(" — ");

/** Standard rejection reasons from the rejectionReason master list. */
export function RejectionReasonSelect({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const reasons = useMasterOptions("rejectionReason");
  return (
    <div className="space-y-2">
      <Label htmlFor="rejection-reason">Rejection reason</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id="rejection-reason">
          <SelectValue placeholder={reasons.length ? "Choose a reason" : "No reasons configured — write a note instead"} />
        </SelectTrigger>
        <SelectContent className="max-h-72">
          {reasons.map((reason) => (
            <SelectItem key={reason._id} value={reason.name}>{reason.name}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
