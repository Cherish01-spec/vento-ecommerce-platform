// Manual use only. Read-only by default, additive with --apply.
import { readdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import mongoose from 'mongoose';

function matches([key, options], actual) {
  const text = Object.keys(key).filter(field => key[field] === 'text');
  if (text.length) {
    // listIndexes represents this all-text key as _fts/_ftsx and expands weight 1.
    const weights = Object.fromEntries(text.map(field => [field, options.weights?.[field] ?? 1]));
    if (!isDeepStrictEqual(actual.key, { _fts: 'text', _ftsx: 1 })
      || !isDeepStrictEqual(actual.weights, weights)
      || actual.default_language !== (options.default_language ?? 'english')
      || actual.language_override !== (options.language_override ?? 'language')) return false;
  } else if (!isDeepStrictEqual(Object.entries(actual.key), Object.entries(key))) return false;

  return ['unique', 'sparse', 'hidden'].every(k => Boolean(actual[k]) === Boolean(options[k]))
    && ['expireAfterSeconds', 'partialFilterExpression', 'collation'].every(k =>
      isDeepStrictEqual(actual[k], options[k]));
}

async function inventory(collection) {
  try {
    return await collection.listIndexes().toArray();
  } catch (error) {
    if (error.code === 26) return []; // NamespaceNotFound on a new database
    throw error;
  }
}

async function inspect(db, model, apply) {
  const collection = db.collection(model.collection.name);
  const definitions = model.schema.indexes();
  const before = await inventory(collection);
  let created = 0;
  if (apply) {
    for (const [key, options] of definitions) {
      if (before.some(index => matches([key, options], index))) continue;
      // Let MongoDB reject conflicting definitions or duplicate values. Never rebuild.
      try {
        await collection.createIndex(key, options);
        created++;
      } catch (error) {
        console.error(collection.collectionName, key, 'creation failed', error.codeName ?? error.code ?? error.name);
        process.exitCode = 1;
      }
    }
  }
  const after = apply ? await inventory(collection) : before;
  const missing = definitions.filter(spec => !after.some(index => matches(spec, index)));
  if (!after.some(index => isDeepStrictEqual(index.key, { _id: 1 }))) missing.unshift([{ _id: 1 }, {}]);
  const extra = after.filter(index => index.name !== '_id_' && !definitions.some(spec => matches(spec, index)));
  if (missing.length) {
    process.exitCode = 1;
    console.error(collection.collectionName, 'missing or conflicting', JSON.stringify(missing));
  }
  if (extra.length) console.warn(collection.collectionName, 'preserved', extra.map(index => index.name));
  return {
    collection: collection.collectionName, required: definitions.length + 1,
    verified: definitions.length + 1 - missing.length, created, missing: missing.length, extra: extra.length,
  };
}

async function main() {
  const args = process.argv.slice(2);
  const usage = 'Usage: node database/shema.js [--check|--apply]';
  if (args.length === 1 && args[0] === '--help') {
    console.log(usage);
    console.log('The default check only reads indexes. Use --apply to create missing indexes.');
    return;
  }
  if (args.length > 1 || (args.length && !['--check', '--apply'].includes(args[0]))) {
    console.error(usage);
    process.exitCode = 1;
    return;
  }
  // db.js disables Mongoose autoCreate and autoIndex in production. Set this
  // before importing config even for local checks so a check never writes.
  process.env.NODE_ENV = 'production';
  const { connectDb, disconnectDb } = await import('../src/config/db.js');
  try {
    const dir = new URL('../src/models/', import.meta.url);
    for (const file of (await readdir(dir)).sort()) {
      if (file.endsWith('.js')) await import(new URL(file, dir));
    }
    const connection = await connectDb();
    const rows = [];
    for (const model of Object.values(mongoose.models)) {
      rows.push(await inspect(connection.db, model, args[0] === '--apply'));
    }
    console.table(rows);
    console.log(process.exitCode ? 'Index verification failed.' : 'All required indexes verified.');
  } finally {
    await disconnectDb();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    // Driver messages may include server addresses or duplicate field values.
    console.error('Index command failed', error.codeName ?? error.code ?? error.name);
    process.exitCode = 1;
  });
}
