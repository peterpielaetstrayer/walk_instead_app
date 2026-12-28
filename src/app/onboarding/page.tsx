import { redirect } from "next/navigation";

// Keep bookmarked prototype URLs useful without putting intake in front of a pause.
export default function LegacyOnboardingPage() {
  redirect("/settings");
}
