import { AlertCircle, Download, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";

const open = (url: string) => window.open(url, "_blank", "noopener,noreferrer");

function download(url: string, name: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  // Browsers ignore `download` across origins; a new tab keeps the current page (and its form) open.
  link.target = "_blank";
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/** View / Download buttons for a stored or newly picked file; the file itself is not shown on the page. */
export function FilePreview({ url, title = "File" }: { url?: string; title?: string }) {
  if (!url) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <AlertCircle className="h-4 w-4" />
        {title} not available
      </p>
    );
  }

  // Keep the stored extension on the saved file. Blob URLs have none, so their title is the file name.
  const extension = url.match(/\.\w+$/)?.[0] ?? "";

  return (
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant="outline" size="sm" onClick={() => open(url)} aria-label={`View ${title}`}>
        <Eye className="h-4 w-4 mr-2" />
        View
      </Button>
      <Button type="button" variant="outline" size="sm" onClick={() => download(url, title + extension)} aria-label={`Download ${title}`}>
        <Download className="h-4 w-4 mr-2" />
        Download
      </Button>
    </div>
  );
}
