import mongoose from 'mongoose';
import { pathToFileURL } from 'node:url';
import { isAvailableRestaurantSlug, isReservedRestaurantSlug } from '../../../shared/restaurant-slugs.mjs';

// Raw collection reads deliberately avoid model initialization and automatic index creation.
export async function auditRestaurantSlugs(connection) {
  const records = await connection.db.collection('restaurants').find({}, { projection: { slug: 1 } }).toArray();
  const conflicts = records.filter(({ slug }) => !isAvailableRestaurantSlug(slug)).map(({ _id, slug }) => ({
    id: String(_id), slug, reason: isReservedRestaurantSlug(slug) ? 'reserved' : 'invalid',
  }));
  return { database: connection.name, checked: records.length, conflicts };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let connection;
  try {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error('Missing database configuration');
    connection = await mongoose.createConnection(uri, {
      autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 10_000,
    }).asPromise();
    const result = await auditRestaurantSlugs(connection);
    console.log(JSON.stringify(result, null, 2));
    if (result.conflicts.length) process.exitCode = 1;
  } catch {
    console.error('Read-only restaurant slug audit failed; check database configuration and connectivity.');
    process.exitCode = 1;
  } finally { await connection?.close(); }
}
