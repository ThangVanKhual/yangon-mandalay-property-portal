import { z } from "zod";

const emptyToUndefined = (value: unknown) => (value === "" || value == null ? undefined : value);

const optionalNonnegativeInt = z.preprocess(emptyToUndefined, z.coerce.number().int().min(0).optional());
const optionalPositiveInt = z.preprocess(emptyToUndefined, z.coerce.number().int().positive().optional());
const optionalEnum = (values: [string, ...string[]]) => z.preprocess(emptyToUndefined, z.enum(values).optional());

export const PROPERTY_TYPES = ["HOUSE", "CONDO", "APARTMENT", "LAND", "COMMERCIAL", "WAREHOUSE", "ROOM"] as const;

export const AMENITIES = ["parking", "generator", "lift", "pool", "security", "garden", "air-conditioning", "balcony"];

export const listingSchema = z.object({
  title: z.string().min(8),
  description: z.string().min(20),
  purpose: z.enum(["SALE", "RENT"]),
  type: z.enum(PROPERTY_TYPES),
  price: z.coerce.number().int().positive(),
  currency: z.enum(["MMK", "USD"]),
  rentPeriod: optionalEnum(["MONTHLY", "YEARLY"]),
  bedrooms: optionalNonnegativeInt,
  bathrooms: optionalNonnegativeInt,
  areaSqft: optionalPositiveInt,
  floorLevel: optionalNonnegativeInt,
  furnishing: optionalEnum(["FURNISHED", "SEMI_FURNISHED", "UNFURNISHED"]),
  ownershipType: optionalEnum(["FREEHOLD", "GRANT", "FOREIGNER_ALLOWED", "OTHER"]),
  amenities: z.array(z.string()).optional(),
  address: z.string().max(240).optional(),
  townshipId: z.coerce.number().int().positive(),
});

export type ListingFormInput = z.input<typeof listingSchema>;
export type ListingFormOutput = z.output<typeof listingSchema>;
