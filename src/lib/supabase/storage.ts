import type { SupabaseClient } from "@supabase/supabase-js";

import { throwIfSupabaseError } from "@/lib/supabase/errors";
import type { Database } from "@/types/supabase";

type SupabaseAppClient = SupabaseClient<Database>;

export type UploadOptions = {
  contentType?: string;
  cacheControl?: string;
  upsert?: boolean;
};

export async function uploadFile(
  client: SupabaseAppClient,
  bucket: string,
  path: string,
  file: File | Blob | ArrayBuffer,
  options: UploadOptions = {},
) {
  const { data, error } = await client.storage.from(bucket).upload(path, file, {
    contentType: options.contentType,
    cacheControl: options.cacheControl,
    upsert: options.upsert ?? false,
  });

  return throwIfSupabaseError(data, error);
}

export async function downloadFile(
  client: SupabaseAppClient,
  bucket: string,
  path: string,
) {
  const { data, error } = await client.storage.from(bucket).download(path);

  return throwIfSupabaseError(data, error);
}

export function getPublicFileUrl(
  client: SupabaseAppClient,
  bucket: string,
  path: string,
) {
  return client.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

export async function createSignedFileUrl(
  client: SupabaseAppClient,
  bucket: string,
  path: string,
  expiresInSeconds = 60,
) {
  const { data, error } = await client.storage
    .from(bucket)
    .createSignedUrl(path, expiresInSeconds);

  return throwIfSupabaseError(data, error);
}

export async function removeFiles(
  client: SupabaseAppClient,
  bucket: string,
  paths: string[],
) {
  const { data, error } = await client.storage.from(bucket).remove(paths);

  return throwIfSupabaseError(data, error);
}
