import { z } from "zod";

const locationNameSchema = z
  .string()
  .trim()
  .min(1, "Choose a location.")
  .max(120, "Location names must be 120 characters or fewer.");

const optionalLocationTextSchema = z
  .string()
  .trim()
  .max(120, "Location details must be 120 characters or fewer.")
  .nullable();

export const weatherSearchQuerySchema = z
  .string()
  .trim()
  .min(2, "Enter at least two characters.")
  .max(80, "Searches must be 80 characters or fewer.");

export const browserCoordinatesSchema = z
  .object({
    latitude: z.number().finite().min(-90).max(90),
    longitude: z.number().finite().min(-180).max(180),
  })
  .strict();

export const weatherLocationSchema = z
  .object({
    country: optionalLocationTextSchema,
    latitude: z.number().finite().min(-90).max(90),
    longitude: z.number().finite().min(-180).max(180),
    name: locationNameSchema,
    region: optionalLocationTextSchema,
    source: z.enum(["browser", "manual"]),
    timezone: z
      .string()
      .trim()
      .min(1)
      .max(80, "Timezones must be 80 characters or fewer."),
  })
  .strict();

export type BrowserCoordinatesInput = z.infer<typeof browserCoordinatesSchema>;
