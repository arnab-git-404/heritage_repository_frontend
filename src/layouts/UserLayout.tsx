import { Outlet } from "react-router-dom";
import Navigation from "@/components/Navigation";

const UserLayout= () => {
  return (
    <div className="min-h-screen">
      <Navigation />
      <main className="flex-1">
        <Outlet />
      </main>
    </div>
  );
};

export default UserLayout;
