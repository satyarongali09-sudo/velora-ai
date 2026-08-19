import type { SupabaseClient } from "@supabase/supabase-js";

import type { Profile } from "@/features/profile/types";
import { throwIfSupabaseError } from "@/lib/supabase/errors";
import type { Database } from "@/types/supabase";

const profileColumns =
  "id, display_name, avatar_url, timezone, preferences, created_at, updated_at";

export class ProfileRepository {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async findById(userId: string): Promise<Profile | null> {
    const { data, error } = await this.client
      .from("profiles")
      .select(profileColumns)
      .eq("id", userId)
      .maybeSingle();

    return throwIfSupabaseError(data as Profile | null, error);
  }

  async ensureForUser(userId: string): Promise<Profile> {
    const existingProfile = await this.findById(userId);

    if (existingProfile) {
      return existingProfile;
    }

    const { data, error } = await this.client
      .from("profiles")
      .upsert({ id: userId }, { onConflict: "id" })
      .select(profileColumns)
      .single();

    return throwIfSupabaseError(data as Profile, error);
  }
}
