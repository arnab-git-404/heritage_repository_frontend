import { AlertCircle, Download, Eye, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";

const open = (url: string) => window.open(url, "_blank", "noopener,noreferrer");

function download(url: string, name: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// `type` is a stored content/consent type ("image", "video", "audio", "text", "pdf") or a MIME type;
// stored URLs also fall back to their extension. Blob URLs for local files have none, so pass a type.
export function FilePreview({ url, type = "", title = "File" }: { url?: string; type?: string; title?: string }) {
  if (!url) {
    return (
      <div className="flex items-center justify-center p-8 bg-muted/20 rounded text-muted-foreground">
        <AlertCircle className="h-5 w-5 mr-2" />
        {title} not available
      </div>
    );
  }

  const is = (kind: string, ext: RegExp) => type === kind || type.startsWith(`${kind}/`) || ext.test(url);

  if (is("image", /\.(jpg|jpeg|png|gif|webp)$/i)) {
    return (
      <img
        src={url}
        alt={title}
        className="w-full max-h-64 object-contain rounded-sm cursor-pointer hover:opacity-90 transition"
        onClick={() => open(url)}
      />
    );
  }
  if (is("video", /\.(mp4|webm|mov)$/i)) return <video src={url} controls className="w-full max-h-64 rounded-sm" />;
  if (is("audio", /\.(mp3|wav|ogg)$/i)) return <audio src={url} controls className="w-full" />;

  const isPdf = type === "text" || type === "pdf" || type === "application/pdf" || /\.pdf$/i.test(url);
  if (isPdf) {
    return (
      <div className="space-y-4">
        <div className="border rounded-sm overflow-hidden bg-muted">
          <iframe src={`${url}#toolbar=1&navpanes=0&scrollbar=1`} className="w-full h-96 border-0" title={title} />
        </div>
        <div className="flex gap-2 justify-center">
          <Button variant="outline" size="sm" onClick={() => open(url)}>
            <Eye className="h-4 w-4 mr-2" />
            Open in New Tab
          </Button>
          <Button variant="outline" size="sm" onClick={() => download(url, `${title}.pdf`)}>
            <Download className="h-4 w-4 mr-2" />
            Download
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4 p-8 bg-muted/20 rounded-sm">
      <FileText className="h-12 w-12 text-muted-foreground" />
      <p className="text-sm text-muted-foreground">{title}</p>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={() => open(url)}>
          <Eye className="h-4 w-4 mr-2" />
          View
        </Button>
        <Button variant="outline" size="sm" onClick={() => download(url, title)}>
          <Download className="h-4 w-4 mr-2" />
          Download
        </Button>
      </div>
    </div>
  );
}
