import { z } from 'zod'

/** Address fields. */
export const AddressSchema = z.object({
  placeName: z.string().nullable(),
  placeId: z.string().nullable(),
  country: z.string().nullable(),
  countryCode: z.string().length(2).nullable(),
  city: z.string().nullable(),
  postalCode: z.string().nullable(),
  streetName: z.string().nullable(),
  streetNumber: z.string().nullable(),
  unit: z.string().nullable(),
  coordinates: z.object({ latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180) }).nullable(),
})
export type AddressDto = z.infer<typeof AddressSchema>
