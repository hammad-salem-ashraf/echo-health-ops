import {
  LayoutDashboard, Users, CalendarCheck, Pill, FlaskConical, Wallet,
  Settings, FileText, MessageSquare, Building2, ClipboardList, BedDouble,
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
  const common: NavItem = { label: "Messages", icon: MessageSquare, to: "/messages" };
  const settings: NavItem = { label: "Settings", icon: Settings, to: "/settings" };

  if (role === "patient") {
    return [
      { label: "Overview", icon: LayoutDashboard, to: "/dashboard" },
      { label: "My Appointments", icon: CalendarCheck, to: "/appointments" },
      { label: "Prescriptions", icon: Pill, to: "/prescriptions" },
      { label: "Medical Records", icon: FileText, to: "/medical-records" },
      { label: "Lab Results", icon: FlaskConical, to: "/laboratory" },
      { label: "Billing", icon: Wallet, to: "/billing" },
      common,
      settings,
    ];
  }
  if (role === "doctor") {
    return [
      { label: "Overview", icon: LayoutDashboard, to: "/dashboard" },
      { label: "My Patients", icon: Users, to: "/patients" },
      { label: "Appointments", icon: CalendarCheck, to: "/appointments" },
      { label: "Medical Records", icon: FileText, to: "/medical-records" },
      { label: "Prescriptions", icon: Pill, to: "/prescriptions" },
      { label: "Lab Orders", icon: FlaskConical, to: "/laboratory" },
      common,
      settings,
    ];
  }
  if (role === "pharmacist") {
    return [
      { label: "Overview", icon: LayoutDashboard, to: "/dashboard" },
      { label: "Prescriptions", icon: Pill, to: "/prescriptions" },
      { label: "Inventory", icon: Pill, to: "/pharmacy" },
      common,
      settings,
    ];
  }
  if (role === "lab_tech") {
    return [
      { label: "Overview", icon: LayoutDashboard, to: "/dashboard" },
      { label: "Lab Orders", icon: FlaskConical, to: "/laboratory" },
      common,
      settings,
    ];
  }
  if (role === "accountant") {
    return [
      { label: "Overview", icon: LayoutDashboard, to: "/dashboard" },
      { label: "Billing", icon: Wallet, to: "/billing" },
      { label: "Patients", icon: Users, to: "/patients" },
      common,
      settings,
    ];
  }
  if (role === "nurse") {
    return [
      { label: "Overview", icon: LayoutDashboard, to: "/dashboard" },
      { label: "Appointments", icon: CalendarCheck, to: "/appointments" },
      { label: "Patients", icon: Users, to: "/patients" },
      { label: "Beds & Wards", icon: BedDouble, to: "/beds" },
      { label: "Medical Records", icon: FileText, to: "/medical-records" },
      common,
      settings,
    ];
  }
  if (role === "receptionist") {
    return [
      { label: "Overview", icon: LayoutDashboard, to: "/dashboard" },
      { label: "Appointments", icon: CalendarCheck, to: "/appointments" },
      { label: "Patients", icon: Users, to: "/patients" },
      { label: "Billing", icon: Wallet, to: "/billing" },
      { label: "Beds & Wards", icon: BedDouble, to: "/beds" },
      common,
      settings,
    ];
  }
  // hospital_admin / super_admin
  return [
    { label: "Overview", icon: LayoutDashboard, to: "/dashboard" },
    { label: "Appointments", icon: CalendarCheck, to: "/appointments" },
    { label: "Patients", icon: Users, to: "/patients" },
    { label: "Medical Records", icon: FileText, to: "/medical-records" },
    { label: "Prescriptions", icon: Pill, to: "/prescriptions" },
    { label: "Departments", icon: Building2, to: "/departments" },
    { label: "Beds & Wards", icon: BedDouble, to: "/beds" },
    { label: "Pharmacy", icon: ClipboardList, to: "/pharmacy" },
    { label: "Laboratory", icon: FlaskConical, to: "/laboratory" },
    { label: "Billing", icon: Wallet, to: "/billing" },
    common,
    settings,
  ];
}

const ORDER: RoleKey[] = ["super_admin","hospital_admin","doctor","nurse","pharmacist","lab_tech","receptionist","accountant","patient"];

export function pickPrimaryRole(roles: RoleKey[]): RoleKey {
  return ORDER.find((r) => roles.includes(r)) ?? "patient";
}
