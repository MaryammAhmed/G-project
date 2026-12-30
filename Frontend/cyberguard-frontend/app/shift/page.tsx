import type { Metadata } from "next";
import ShiftDesk from "@/components/shift/ShiftDesk";

export const metadata: Metadata = { title: "CyberGuard: The Shift" };

export default function ShiftPage() {
  return <ShiftDesk />;
}
