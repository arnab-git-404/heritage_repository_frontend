import { Image, Mail } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import EmailSettings from "@/pages/admin/settings/EmailSettings";
import BrandingSettings from "@/pages/admin/settings/BrandingSettings";

// A new settings area is one entry here plus its own component in ./settings.
const sections = [
  { id: "email", label: "Email", icon: Mail, Component: EmailSettings },
  { id: "branding", label: "Branding", icon: Image, Component: BrandingSettings },
];

export default function Settings() {
  return (
    <div>
      <PageHeader eyebrow="System · Configuration" title="Settings" />
      <Tabs defaultValue={sections[0].id}>
        <TabsList aria-label="Settings sections" className="flex w-full">
          {sections.map(({ id, label, icon: Icon }) => (
            <TabsTrigger key={id} value={id} className="gap-2">
              <Icon className="h-4 w-4" aria-hidden="true" /> {label}
            </TabsTrigger>
          ))}
        </TabsList>
        {/* Kept mounted so switching tabs does not throw away unsaved edits. */}
        {sections.map(({ id, Component }) => (
          <TabsContent key={id} value={id} forceMount className="mt-6 data-[state=inactive]:hidden">
            <Component />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
