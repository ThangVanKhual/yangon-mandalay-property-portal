import type { UseFormRegister } from "react-hook-form";
import type { City } from "../lib/api";
import { AMENITIES, PROPERTY_TYPES, type ListingFormInput } from "../lib/listing-form";
import { Input } from "./ui/input";
import { t } from "../i18n";

type ListingFormFieldsProps = {
  /** "create" shows placeholder hints for a new listing; "edit" shows the saved values as-is. */
  mode: "create" | "edit";
  register: UseFormRegister<ListingFormInput>;
  cities: City[] | undefined;
  onPhotosChange: (files: FileList | null) => void;
};

/** The shared fields of the owner's create and edit listing forms. */
export function ListingFormFields({ mode, register, cities, onPhotosChange }: ListingFormFieldsProps) {
  const creating = mode === "create";
  return (
    <>
      {creating ? (
        <label>Listing title<Input {...register("title")} placeholder="A home in Bahan" /></label>
      ) : (
        <label className="form-full">Listing title<Input {...register("title")} /></label>
      )}
      <label>
        Purpose
        <select {...register("purpose")}>
          <option value="SALE">For sale</option>
          <option value="RENT">For rent</option>
        </select>
      </label>
      <label>
        Property type
        <select {...register("type")}>
          {PROPERTY_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
        </select>
      </label>
      <label>Price<Input {...register("price")} type="number" /></label>
      <label>
        {t("Currency")}
        <select {...register("currency")}>
          <option value="MMK">MMK</option>
          <option value="USD">USD</option>
        </select>
      </label>
      <label>
        Rent period
        <select {...register("rentPeriod")}>
          <option value="MONTHLY">Monthly</option>
          <option value="YEARLY">Yearly</option>
        </select>
      </label>
      <label>Bedrooms<Input {...register("bedrooms")} type="number" min="0" /></label>
      <label>Bathrooms<Input {...register("bathrooms")} type="number" min="0" /></label>
      <label>Area (sq ft)<Input {...register("areaSqft")} type="number" min="1" /></label>
      <label>Floor level<Input {...register("floorLevel")} type="number" /></label>
      <label>
        Furnishing
        <select {...register("furnishing")}>
          <option value="FURNISHED">Furnished</option>
          <option value="SEMI_FURNISHED">Semi furnished</option>
          <option value="UNFURNISHED">Unfurnished</option>
        </select>
      </label>
      <label>
        Ownership/title
        <select {...register("ownershipType")}>
          <option value="">Not specified</option>
          <option value="FREEHOLD">Freehold</option>
          <option value="GRANT">Grant</option>
          <option value="FOREIGNER_ALLOWED">Foreigner allowed</option>
          <option value="OTHER">Other</option>
        </select>
      </label>
      <label>
        Township
        <select {...register("townshipId", { valueAsNumber: true })}>
          {creating && <option value="">Choose township</option>}
          {cities?.flatMap((city) =>
            city.townships.map((township) => (
              <option key={township.slug} value={township.id}>{township.name}, {city.name}</option>
            )),
          )}
        </select>
      </label>
      <label className="form-full">
        Address
        <Input {...register("address")} placeholder={creating ? "Street or neighborhood" : undefined} />
      </label>
      <div className="form-full amenity-grid">
        {AMENITIES.map((item) => (
          <label key={item}><input type="checkbox" value={item} {...register("amenities")} /> {item}</label>
        ))}
      </div>
      <label className="form-full">
        Description
        <textarea {...register("description")} placeholder={creating ? "Share the details that make this place special…" : undefined} />
      </label>
      <label className="form-full">
        {creating ? "Photos (up to 10, JPEG / PNG / WebP)" : "Add photos (JPEG / PNG / WebP)"}
        <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(event) => onPhotosChange(event.target.files)} />
      </label>
    </>
  );
}
