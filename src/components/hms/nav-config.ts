import {
  LayoutDashboard, Users, CalendarCheck, Pill, FlaskConical, Wallet,
  Settings, FileText, Stethoscope, Building2, ClipboardList,
} from "lucide-react";
import type { NavItem } from "./DashboardShell";

export type RoleKey =
  | "super_admin" | "hospital_admin" | "doctor" | "patient" | "nurse"
  | "pharmacist" | "lab_tech" | "receptionist" | "accountant";

export const ROLE_LABEL: Record<RoleKey, string> = {
  super_admin: "Super Admin",
  hospital_admin: "Hospital Admin",
  doctor: "Doctor",
  patient: "Patient",
  nurse: "Nurse",
  pharmacist: "Pharmacist",
  lab_tech: "Lab Technician",
  receptionist: "Receptionist",
  accountant: "Accountant",
};

export function navFor(role: RoleKey): NavItem[] {
  if (role === "patient") {
    return [
      { label: "Overview", icon: LayoutDashboard, to: "/dashboard" },
      { label: "My Appointments", icon: CalendarCheck, to: "/appointments" },
      { label: "Prescriptions", icon: Pill, to: "/prescriptions" },
      { label: "Medical Records", icon: FileText, to: "/medical-records" },
      { label: "Lab Results", icon: FlaskConical },
      { label: "Billing", icon: Wallet },
      { label: "Settings", icon: Settings },
    ];
  }
  if (role === "doctor") {
    return [
      { label: "Overview", icon: LayoutDashboard, to: "/dashboard" },
      { label: "My Patients", icon: Users, to: "/patients" },
      { label: "Appointments", icon: CalendarCheck, to: "/appointments" },
      { label: "Medical Records", icon: FileText, to: "/medical-records" },
      { label: "Prescriptions", icon: Pill, to: "/prescriptions" },
      { label: "Lab Requests", icon: FlaskConical },
      { label: "Messages", icon: Stethoscope },
      { label: "Settings", icon: Settings },
    ];
  }
  return [
    { label: "Overview", icon: LayoutDashboard, to: "/dashboard" },
    { label: "Appointments", icon: CalendarCheck, to: "/appointments" },
    { label: "Patients", icon: Users, to: "/patients" },
    { label: "Medical Records", icon: FileText, to: "/medical-records" },
    { label: "Prescriptions", icon: Pill, to: "/prescriptions" },
    { label: "Hospitals", icon: Building2 },
    { label: "Staff", icon: Users },
    { label: "Departments", icon: ClipboardList },
    { label: "Pharmacy", icon: Pill },
    { label: "Laboratory", icon: FlaskConical },
    { label: "Billing", icon: Wallet },
    { label: "Reports", icon: FileText },
    { label: "Settings", icon: Settings },
  ];
}

const ORDER: RoleKey[] = ["super_admin","hospital_admin","doctor","nurse","pharmacist","lab_tech","receptionist","accountant","patient"];

export function pickPrimaryRole(roles: RoleKey[]): RoleKey {
  return ORDER.find((r) => roles.includes(r)) ?? "patient";
}
