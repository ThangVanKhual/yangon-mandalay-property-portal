import "dotenv/config";
import bcrypt from "bcryptjs";
import fs from "node:fs";
import path from "node:path";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../src/generated/prisma/client.ts";

const databaseUrl = process.env.DATABASE_URL ?? "file:./dev.db";
const prisma = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: databaseUrl }) });
const root = path.resolve(process.env.UPLOAD_DIR ?? "./uploads");
const seedImages = path.join(root, "seed");
const slugify = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

const townshipNames: Record<string, string[]> = {
  Yangon: ["Ahlone", "Bahan", "Botahtaung", "Dagon", "Dala", "Dawbon", "Hlaing", "Insein", "Kamayut", "Kyauktada", "Kyimyindaing", "Lanmadaw", "Latha", "Mayangone", "Mingalar Taung Nyunt", "Pabedan", "Pazundaung", "Sanchaung", "South Okkalapa", "Tamwe", "Thaketa", "Thingangyun", "Yankin"],
  Mandalay: ["Aungmyaythazan", "Chanayethazan", "Chanmyathazi", "Maha Aungmye", "Pyigyitagon", "Amarapura"],
};

const scenes = [
  ["#e6e4dc", "#b77555", "#51655e", "Courtyard house"],
  ["#dce8ea", "#668492", "#b8795f", "City apartment"],
  ["#dce3d9", "#697d65", "#c19865", "Garden residence"],
  ["#e9ded5", "#a16f55", "#71838a", "Condominium"],
  ["#dfe4e5", "#586a70", "#c4976a", "Urban home"],
  ["#e8e1d4", "#886d52", "#71846e", "Private retreat"],
];
function illustration(scene: string[]) {
  const [sky, building, accent, label] = scene;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="760" viewBox="0 0 1200 760"><rect width="1200" height="760" fill="${sky}"/><circle cx="960" cy="135" r="55" fill="#f7e9c8" opacity=".85"/><path d="M0 590 Q220 500 430 590 T850 560 T1200 600 V760 H0Z" fill="#aeb8a8"/><rect x="270" y="260" width="650" height="370" rx="8" fill="${building}"/><path d="M220 280 600 90 980 280Z" fill="${accent}"/><rect x="340" y="350" width="125" height="135" fill="#d9e1dc"/><rect x="510" y="350" width="125" height="135" fill="#d9e1dc"/><rect x="680" y="350" width="125" height="135" fill="#d9e1dc"/><rect x="520" y="500" width="135" height="130" fill="#795a48"/><rect y="630" width="1200" height="130" fill="#879580"/><path d="M130 660V455m0 0q-65 15-63-58 63 7 63 58m0-34q65 15 63-58-63 7-63 58" stroke="#657d63" stroke-width="22" fill="none"/><text x="70" y="710" fill="#fff" font-family="Arial,sans-serif" font-size="30" letter-spacing="5">${label.toUpperCase()} · YANGON &amp; MANDALAY</text></svg>`;
}

async function main() {
  if (process.env.NODE_ENV === "production") { console.log("Skipping demo seed in production."); return; }
  fs.mkdirSync(seedImages, { recursive: true });
  scenes.forEach((scene, i) => fs.writeFileSync(path.join(seedImages, `property-${i + 1}.svg`), illustration(scene)));

  const [adminHash, ownerHash, guestHash] = await Promise.all(["Admin@12345", "Owner@12345", "Guest@12345"].map((password) => bcrypt.hash(password, 12)));
  const accounts = [
    { email: "admin@propertyportal.test", name: "Portal Admin", role: "ADMIN" as const, hash: adminHash, phone: "+95 9 4200 10001" },
    { email: "owner1@propertyportal.test", name: "Thiri Aung", role: "OWNER" as const, hash: ownerHash, phone: "+95 9 4200 10002" },
    { email: "owner2@propertyportal.test", name: "Min Khant", role: "OWNER" as const, hash: ownerHash, phone: "+95 9 4200 10003" },
    { email: "guest@propertyportal.test", name: "May Thu", role: "GUEST" as const, hash: guestHash, phone: "+95 9 4200 10004" },
  ];
  const users: Record<string, string> = {};
  for (const account of accounts) {
    const user = await prisma.user.upsert({ where: { email: account.email }, update: { name: account.name, role: account.role, phone: account.phone, passwordHash: account.hash, isActive: true }, create: { email: account.email, name: account.name, role: account.role, phone: account.phone, passwordHash: account.hash } });
    users[account.email] = user.id;
  }

  const townshipRows: { id: number; name: string; city: string }[] = [];
  for (const [cityName, names] of Object.entries(townshipNames)) {
    const city = await prisma.city.upsert({ where: { slug: slugify(cityName) }, update: { name: cityName }, create: { name: cityName, slug: slugify(cityName) } });
    for (const name of names) {
      const township = await prisma.township.upsert({ where: { cityId_slug: { cityId: city.id, slug: slugify(name) } }, update: { name }, create: { cityId: city.id, name, slug: slugify(name) } });
      townshipRows.push({ id: township.id, name, city: cityName });
    }
  }
  const type = ["CONDO", "HOUSE", "APARTMENT", "LAND", "COMMERCIAL", "ROOM", "WAREHOUSE"] as const;
  const names = ["Sunlit corner residence", "Quiet family home", "Modern city apartment", "Prime development plot", "Street-front retail space", "Private room in a shared home", "Flexible warehouse unit", "High-floor river view condo", "Tree-lined townhouse", "Newly renovated apartment"];
  const ownerEmails = ["owner1@propertyportal.test", "owner2@propertyportal.test"];
  for (let i = 0; i < 40; i++) {
    const isYangon = i % 5 !== 0 && i < 24 || i % 5 < 3 && i >= 24;
    const townChoices = townshipRows.filter((t) => t.city === (isYangon ? "Yangon" : "Mandalay"));
    const township = townChoices[(i * 7 + 3) % townChoices.length]!;
    const kind = type[i % type.length]!;
    const purpose = i % 2 === 0 ? "SALE" : "RENT";
    const currency = purpose === "SALE" && (kind === "CONDO" && i % 3 === 0) || purpose === "RENT" && kind === "CONDO" && i % 4 === 1 ? "USD" : "MMK";
    const status = i === 8 || i === 18 || i === 28 ? "PENDING" : i === 35 || i === 36 ? "DRAFT" : i === 37 ? "REJECTED" : i >= 38 ? "CLOSED" : "PUBLISHED";
    const price = currency === "USD" ? (purpose === "SALE" ? 245000 + i * 9000 : 500 + i * 60) : (purpose === "SALE" ? 80000000 + i * 44000000 : 300000 + i * 78000);
    const listingId = `sample-listing-${String(i + 1).padStart(2, "0")}`;
    const listing = await prisma.listing.upsert({
      where: { id: listingId },
      update: {},
      create: {
        id: listingId,
        title: `${names[i % names.length]} in ${township.name}`,
        description: `A well-kept ${kind.toLowerCase()} in ${township.name}, ${township.city}, with thoughtful natural light and an easy connection to nearby shops, schools and daily amenities. Contact the owner to arrange a private viewing and learn more about the property.` ,
        purpose, type: kind, status, price, currency, rentPeriod: purpose === "RENT" ? (i % 3 === 0 ? "YEARLY" : "MONTHLY") : null,
        bedrooms: kind === "LAND" || kind === "COMMERCIAL" ? null : 1 + i % 4, bathrooms: kind === "LAND" ? null : 1 + i % 3,
        areaSqft: 650 + (i * 137) % 2800, floorLevel: kind === "CONDO" || kind === "APARTMENT" ? 2 + i % 15 : null,
        furnishing: purpose === "RENT" && i % 3 !== 0 ? "FURNISHED" : "SEMI_FURNISHED", ownershipType: i % 3 === 0 ? "FREEHOLD" : null,
        amenities: ["parking", "security", i % 2 ? "generator" : "garden"].join(","), address: `${township.name} Township, ${township.city}`,
        isFeatured: i < 6, publishedAt: status === "PUBLISHED" ? new Date(Date.now() - i * 86400000) : null,
        rejectReason: status === "REJECTED" ? "Please add clearer ownership details before resubmitting." : null,
        ownerId: users[ownerEmails[i % 2]!]!, townshipId: township.id,
      },
    });
    const photos = await prisma.listingPhoto.findMany({ where: { listingId: listing.id }, orderBy: { position: "asc" } });
    const examples = purpose === "SALE" ? ["listing-sale-house.jpg", "listing-sale-condo.jpg"] : ["listing-rent-apartment.jpg", "listing-rent-house.jpg"];
    const photoUrls = [0, 1, 2].map((photo) => `/uploads/seed/${examples[(i + photo) % examples.length]}`);
    if (photos.length === 0) {
      await prisma.listingPhoto.createMany({ data: photoUrls.map((url, position) => ({ listingId: listing.id, url, position, isCover: position === 0 })) });
    } else {
      await Promise.all(photos.slice(0, 3).map((photo, position) => prisma.listingPhoto.update({ where: { id: photo.id }, data: { url: photoUrls[position], isCover: position === 0, position } })));
    }
  }

  const favoriteIds = ["sample-listing-01", "sample-listing-03", "sample-listing-07", "sample-listing-12", "sample-listing-16"];
  for (const listingId of favoriteIds) await prisma.favorite.upsert({ where: { userId_listingId: { userId: users["guest@propertyportal.test"]!, listingId } }, update: {}, create: { userId: users["guest@propertyportal.test"]!, listingId } });
  for (const [i, listingId] of ["sample-listing-02", "sample-listing-04"].entries()) {
    const inquiryId = `sample-inquiry-${i + 1}`;
    await prisma.inquiry.upsert({ where: { id: inquiryId }, update: {}, create: { id: inquiryId, name: "May Thu", phone: "+95 9 4200 10004", message: i === 0 ? "Could I arrange a viewing this weekend? Please let me know what time works." : "Is the listed price negotiable? I would love to learn more about the property.", senderId: users["guest@propertyportal.test"]!, listingId } });
  }
  const ownerInquiries = [
    { id: "sample-owner-inquiry-1", listingId: "sample-listing-05", name: "Aye Chan", isRead: false, message: "Would you be able to share a few more details about the property?" },
    { id: "sample-owner-inquiry-2", listingId: "sample-listing-06", name: "Ko Lin", isRead: true, message: "I am interested in viewing this home next week." },
    { id: "sample-owner-inquiry-3", listingId: "sample-listing-09", name: "Su Myat", isRead: false, message: "Is this home still available? I would love to arrange a visit." },
    { id: "sample-owner-inquiry-4", listingId: "sample-listing-10", name: "Nay Win", isRead: true, message: "Could you let me know more about the neighborhood and nearby transport?" },
  ];
  for (const inquiry of ownerInquiries) await prisma.inquiry.upsert({ where: { id: inquiry.id }, update: {}, create: { ...inquiry, phone: "+95 9 4200 12000", senderId: null } });
  console.log("Seeded demo users, 29 townships, 40 listings and guest activity.");
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(async () => { await prisma.$disconnect(); });
