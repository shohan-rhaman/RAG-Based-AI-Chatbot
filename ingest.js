import pg from "pg";
import dotenv from "dotenv";

dotenv.config();

const HOST = ["generativelanguage", "googleapis", "com"].join(".");
const EMBED_URL = `https://${HOST}/v1beta/models/gemini-embedding-001:embedContent`;


export async function embedText(text) {
  const res = await fetch(EMBED_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": process.env.GEMINI_API_KEY,
    },
    body: JSON.stringify({
      content: { parts: [{ text }] },
      outputDimensionality: 768,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Embedding failed (${res.status}): ${errText.slice(0, 180)}`);
  }

  const data = await res.json();
  const values = data.embedding?.values;
  if (!Array.isArray(values) || values.length !== 768) {
    throw new Error("Invalid embedding dimension returned");
  }
  return `[${values.join(",")}]`;
}

export function chunkText(text, maxChars = 420) {
  const paragraphs = String(text)
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const chunks = [];
  let current = "";

  for (const para of paragraphs) {
    if ((current + " " + para).trim().length <= maxChars) {
      current = (current + " " + para).trim();
    } else {
      if (current) chunks.push(current);
      current = para.slice(0, maxChars);
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

export async function ingestDocument(pool, title, content) {
  const chunks = chunkText(content);
  await pool.query("DELETE FROM kb_chunks WHERE doc_title = $1", [title]);

  for (let i = 0; i < chunks.length; i++) {
    const vectorLiteral = await embedText(chunks[i]);
    await pool.query(
      `INSERT INTO kb_chunks (doc_title, chunk_index, content, embedding)
       VALUES ($1, $2, $3, $4::vector)`,
      [title, i, chunks[i], vectorLiteral]
    );
  }
  return chunks.length;
}

const SAMPLE_DOCS = [
  {
    title: "Return & Exchange Policy",
    content: `Customers can request a return or size exchange within 7 days of delivery.
Items must be unworn, unwashed, and have original tags attached.
Discounted clearance items and innerwear are final sale and cannot be returned.
Once the returned parcel reaches our warehouse, exchanges ship within 2 business days.`,
  },
  {
    title: "Shipping & Delivery Guide",
    content: `Inside Dhaka delivery takes 1 to 2 business days with a flat 70 BDT shipping fee.
Outside Dhaka delivery takes 3 to 5 business days via Pathao or Steadfast with a 130 BDT fee.
Orders above 3,000 BDT qualify for free nationwide shipping.
Same-day dispatch applies to orders confirmed before 3:00 PM.`,
  },
  {
    title: "Size & Care Guide",
    content: `Linen Overshirt runs true to size: Medium fits 38-40 inch chest, Large fits 41-43 inch chest.
Wash linen garments in cold water on a gentle cycle and line dry in shade to avoid shrinkage.
Running Sneakers follow standard EU sizing; if between sizes, choose half a size up.`,
  },
];

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("ingest.js")) {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  try {
    for (const doc of SAMPLE_DOCS) {
      const count = await ingestDocument(pool, doc.title, doc.content);
      console.log(`Ingested "${doc.title}" (${count} chunks)`);
    }
  } finally {
    await pool.end();
  }
}
