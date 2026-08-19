import type { Profile } from "@/features/profile/types";

export function getProfileDisplayName(profile?: Profile | null) {
  const displayName = profile?.display_name?.trim();

  if (!displayName || displayName.toLowerCase() === "velora user") {
    return null;
  }

  return displayName;
}

export function getProfileInitials(
  profile?: Profile | null,
  email?: string | null,
) {
  const displayName = getProfileDisplayName(profile);
  const source = displayName ?? email?.split("@")[0]?.trim();

  if (!source) {
    return null;
  }

  const words = source.split(/\s+/).filter(Boolean);

  if (words.length > 1) {
    return `${words[0][0]}${words.at(-1)?.[0] ?? ""}`.toUpperCase();
  }

  return source.slice(0, 2).toUpperCase();
}
