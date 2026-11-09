// One-time, idempotent backfill: every institution needs a URL-safe, unique
// slug for its branded login route (/login/<slug>). New institutions get one
// at creation; this script fills in the ones created before slugs existed.
//
// Safe to rerun: it only touches documents whose slug is missing or empty and
// never deletes or renames anything. Dry-run unless --apply is passed.
//
//   node scripts/backfill-institution-slugs.js            (report only)
//   node scripts/backfill-institution-slugs.js --apply     (write)
require("dotenv").config();
const mongoose = require("mongoose");
const Institution = require("../models/Institution");
const { slugify } = require("../utils/institutionIdentity");

const APPLY = process.argv.includes("--apply");
const MISSING = [{ slug: null }, { slug: "" }, { slug: { $exists: false } }];

const uniqueSlugFor = async (name, id) => {
  const base = slugify(name);
  let candidate = base;
  let suffix = 1;
  while (await Institution.exists({ slug: candidate, _id: { $ne: id } })) {
    candidate = `${base}-${suffix++}`;
  }
  return candidate;
};

const run = async () => {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error("❌  MONGO_URI is required. Set it for the target environment before running this migration.");
    process.exit(1);
  }

  await mongoose.connect(uri);
  // Log the database name only — never the connection string with credentials.
  console.log(`Database: ${mongoose.connection.name}${APPLY ? "" : "  (dry run — pass --apply to write)"}`);

  // Ensure the unique index exists before filling values in, so a duplicate
  // can never be persisted.
  await Institution.createIndexes();

  const missing = await Institution.find({ $or: MISSING }).select("name slug").lean();
  console.log(`Institutions without a slug: ${missing.length}`);

  let updated = 0;
  let skipped = 0;
  const failed = [];

  for (const institution of missing) {
    let written = false;
    for (let attempt = 0; attempt < 3 && !written; attempt++) {
      const slug = await uniqueSlugFor(institution.name, institution._id);
      if (!APPLY) {
        console.log(`  would set  ${institution.name} → ${slug}`);
        written = true;
        updated++;
        continue;
      }
      try {
        // Conditional update: if another process filled it in the meantime,
        // this matches nothing and the value is left alone.
        const result = await Institution.updateOne(
          { _id: institution._id, $or: MISSING },
          { $set: { slug } }
        );
        if (result.modifiedCount) {
          console.log(`  set       ${institution.name} → ${slug}`);
          updated++;
        } else {
          skipped++;
        }
        written = true;
      } catch (err) {
        if (err.code === 11000 && attempt < 2) continue; // lost a race — try the next suffix
        failed.push({ name: institution.name, error: err.message });
        written = true;
      }
    }
  }

  // Verify the outcome rather than trusting the loop.
  const remaining = await Institution.countDocuments({ $or: MISSING });
  const all = await Institution.find().select("name slug").lean();
  const invalid = all.filter((i) => i.slug && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(i.slug));
  const duplicates = all
    .map((i) => i.slug)
    .filter((slug, index, list) => slug && list.indexOf(slug) !== index);

  console.log(`\nUpdated: ${updated}  Skipped: ${skipped}  Failed: ${failed.length}  Still missing: ${remaining}`);
  if (invalid.length) console.log(`⚠️  Slugs that are not URL-safe (left untouched): ${invalid.map((i) => `${i.name}="${i.slug}"`).join(", ")}`);
  if (duplicates.length) console.log(`❌  Duplicate slugs: ${[...new Set(duplicates)].join(", ")}`);
  for (const failure of failed) console.error(`❌  ${failure.name}: ${failure.error}`);

  await mongoose.disconnect();
  if (failed.length || duplicates.length || (APPLY && remaining > 0)) process.exit(1);
};

run().catch(async (err) => {
  console.error("❌  Migration failed:", err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
