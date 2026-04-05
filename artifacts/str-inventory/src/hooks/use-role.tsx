import React, { createContext, useContext, useEffect, useState } from "react";

type Role = "cleaner" | "manager" | null;

interface RoleContextType {
  role: Role;
  setRole: (role: Role) => void;
}

const RoleContext = createContext<RoleContextType | undefined>(undefined);

export function RoleProvider({ children }: { children: React.ReactNode }) {
  const [role, setRoleState] = useState<Role>(() => {
    const saved = localStorage.getItem("supplytrack_role");
    return (saved as Role) || null;
  });

  const setRole = (newRole: Role) => {
    if (newRole) {
      localStorage.setItem("supplytrack_role", newRole);
    } else {
      localStorage.removeItem("supplytrack_role");
    }
    setRoleState(newRole);
  };

  return (
    <RoleContext.Provider value={{ role, setRole }}>
      {children}
    </RoleContext.Provider>
  );
}

export function useRole() {
  const context = useContext(RoleContext);
  if (context === undefined) {
    throw new Error("useRole must be used within a RoleProvider");
  }
  return context;
}
