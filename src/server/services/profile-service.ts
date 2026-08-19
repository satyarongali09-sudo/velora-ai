import type { SupabaseClient } from "@supabase/supabase-js";

import type { Profile } from "@/features/profile/types";
import { ProfileRepository } from "@/server/repositories/profile-repository";
import type { Database } from "@/types/supabase";

export class ProfileService {
  private readonly repository: ProfileRepository;

  constructor(private readonly client: SupabaseClient<Database>) {
    this.repository = new ProfileRepository(client);
  }

  async ensureProfile(userId: string): Promise<Profile> {
    return this.repository.ensureForUser(userId);
  }
}
