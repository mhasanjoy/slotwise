export const SYSTEM_ROLES = [
    { name: "SUPER_ADMIN", description: "Full platform access" },
    { name: "ADMIN", description: "Clinic administration" },
    { name: "DOCTOR", description: "Provides appointments" },
    { name: "RECEPTIONIST", description: "Manages bookings and patients" },
    { name: "PATIENT", description: "Books appointments" },
] as const;

export type SystemRoleName = (typeof SYSTEM_ROLES)[number]["name"];
