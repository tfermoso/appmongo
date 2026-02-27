// Extract site script
require("dotenv").config();
const mongoose = require("mongoose");

const { fetchHtml } = require("../src/lib/http");
const { extractSiteInfo } = require("../src/lib/extract");
const Site = require("../src/models/Site");

function requireUrlArg() {
  const url = process.argv[2];
  if (!url) {
    console.error("Uso: node scripts/extractSite.js <url>");
    process.exit(1);
  }
  return url;
}

async function connectMongo() {
  // Si no defines MONGO_URI, usamos tu usuario root por el puerto expuesto.
  const uri =
    process.env.MONGO_URI ||
    "mongodb://root:root123@localhost:27017/appdb?authSource=admin";

  await mongoose.connect(uri);
}

async function upsertSite(info) {
  // upsert por url
  await Site.updateOne(
    { url: info.url },
    { $set: { name: info.name, emails: info.emails, phones: info.phones } },
    { upsert: true }
  );
}

async function main() {
  const inputUrl = requireUrlArg();

  await connectMongo();

  const res = await fetchHtml(inputUrl);
  if (!res.ok) {
    console.error(`Error HTTP ${res.status} al descargar ${inputUrl}`);
    process.exit(2);
  }
  if (!res.contentType.includes("text/html")) {
    console.error(`Content-Type no es HTML: ${res.contentType}`);
    process.exit(3);
  }

  const info = extractSiteInfo(
    { url: res.finalUrl || inputUrl, html: res.html },
    { defaultCountryCode: "+34" }
  );

  await upsertSite(info);

  console.log(JSON.stringify(info, null, 2));

  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error(err);
  try { await mongoose.disconnect(); } catch {}
  process.exit(99);
});