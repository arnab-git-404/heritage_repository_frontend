import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import AppRoutes from "./routes/AppRoutes";

const App = () => (
  <>
    <Toaster />
    <Sonner />
    <AppRoutes />
  </>
);

export default App;
