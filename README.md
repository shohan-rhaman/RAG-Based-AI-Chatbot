# RAG Customer Support & Live SQL Order Copilot

A hybrid AI support engine built with **Node.js (Express)**, **PostgreSQL + `pgvector` (Supabase)**, **Gemini**, and **n8n**. It combines grounded vector retrieval for store policies with verified live SQL order lookups and automatic human handoff when confidence is low or a customer requests a refund.

## Architecture

```mermaid
flowchart TD
    A[Customer Question] --> B[Express Router /api/support/ask]
    B -->|Refund / Complaint| C[Create PostgreSQL Handoff Ticket]
    C --> D[n8n Escalation Webhook]
    B -->|Order Tracking Intent| E{Order # + Email Provided?}
    E -->|No| F[Request Verification Details]
    E -->|Yes| G[Parameterized SQL Query on orders]
    B -->|Policy / Product Question| H[Gemini Embedding 768d]
    H --> I[pgvector Cosine Search]
    I -->|Similarity >= 0.45| J[Gemini Grounded Answer + Citations]
    I -->|Low Similarity / Unanswered| C
```

## Core Capabilities

- **Grounded Policy RAG (`pgvector`):** Splits policy documents into chunks, generates 768-dimension embeddings, retrieves top matching context via cosine similarity, and returns answers with source citations.
- **Email-Verified Live SQL Order Lookup:** Queries the `orders` table using parameterized SQL only when both `order_number` and `customer_email` match, preventing unauthorized order snooping.
- **Zero-Hallucination Human Handoff:** Escalates refund requests, complaints, and low-similarity questions to `handoff_tickets` and triggers an authenticated n8n webhook (`x-webhook-secret`).
- **Live Knowledge Ingestion UI:** Built-in Tailwind CSS support simulator and admin panel to embed new policy documents and monitor escalated tickets.

## Local Setup

1. **Install dependencies and build CSS:**

```bash
npm install
npx @tailwindcss/cli -i ./input.css -o ./public/output.css
```

2. **Initialize database tables:**

Run `schema.sql` in Supabase SQL Editor (`vector` extension, `kb_chunks`, `orders`, `handoff_tickets`).

3. **Configure `.env`:**

```env
PORT=4100
DATABASE_URL='postgresql://postgres.PROJECT_REF:URL_ENCODED_PASSWORD@HOST:5432/postgres?sslmode=require'
GEMINI_API_KEY=your-gemini-api-key
N8N_HANDOFF_WEBHOOK_URL=http://localhost:5678/webhook/support-handoff
N8N_WEBHOOK_SECRET=support_engine_secret_change_me
```

4. **Seed knowledge base & start server:**

```bash
node ingest.js
node server.js
```

Open `http://localhost:4100` to test RAG policy answers, live SQL order lookups (`ORD-1041` / `sadia@example.com`), and human handoff escalation.
