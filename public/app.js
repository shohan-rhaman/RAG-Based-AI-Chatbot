const escapeMap = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, (ch) => escapeMap[ch]);
}

const routeBadge = {
  rag_policy: {
    label: "RAG Policy",
    cls: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
  },
  live_sql_order: {
    label: "Live SQL Order",
    cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  },
  human_handoff: {
    label: "Human Handoff",
    cls: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  },
  verification_required: {
    label: "Verification Required",
    cls: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  },
  order_not_found: {
    label: "Order Not Found",
    cls: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  },
};

function appendMessage(role, text, meta = {}) {
  const feed = document.getElementById("chat-feed");
  const item = document.createElement("div");

  if (role === "user") {
    item.className = "ml-auto max-w-[82%] rounded-2xl bg-indigo-600/25 border border-indigo-500/35 px-4 py-3 text-sm text-slate-100";
    item.textContent = text;
  } else {
    const badge = routeBadge[meta.route] || {
      label: meta.route || "Assistant",
      cls: "bg-slate-800 text-slate-300 border-slate-700",
    };

    const citations = Array.isArray(meta.citations) && meta.citations.length
      ? `<div class="mt-2.5 flex flex-wrap gap-1.5">${meta.citations
          .map((c) => `<span class="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-[11px] text-slate-300">Source: ${esc(c)}</span>`)
          .join("")}</div>`
      : "";

    item.className = "mr-auto max-w-[90%] rounded-2xl bg-slate-950 border border-slate-800 px-4 py-3.5 space-y-2";
    item.innerHTML = `
      <div class="flex items-center justify-between gap-2">
        <span class="px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badge.cls}">${esc(badge.label)}</span>
      </div>
      <p class="text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">${esc(text)}</p>
      ${citations}
    `;
  }

  feed.appendChild(item);
  feed.scrollTop = feed.scrollHeight;
}

async function loadOverview() {
  const res = await fetch("/api/support/overview");
  const { documents = [], tickets = [] } = await res.json();

  const docList = document.getElementById("doc-list");
  docList.innerHTML = documents.length
    ? documents
        .map(
          (d) => `<li class="flex items-center justify-between rounded-lg bg-slate-950 border border-slate-800 px-3 py-2">
            <span class="truncate pr-2">${esc(d.doc_title)}</span>
            <span class="shrink-0 text-[11px] text-slate-400">${esc(d.chunk_count)} chunk(s)</span>
          </li>`
        )
        .join("")
    : `<li class="text-slate-500">No documents indexed yet.</li>`;

  document.getElementById("ticket-count").textContent = `${tickets.length} logged`;
  const ticketList = document.getElementById("ticket-list");
  ticketList.innerHTML = tickets.length
    ? tickets
        .map(
          (t) => `<div class="rounded-xl bg-slate-950 border border-slate-800 p-3 space-y-1">
            <div class="flex items-center justify-between text-xs">
              <span class="font-semibold text-amber-300">Ticket #${esc(t.id)}</span>
              <span class="text-slate-400">${esc(t.reason)}</span>
            </div>
            <p class="text-xs text-slate-300 line-clamp-2">${esc(t.question)}</p>
          </div>`
        )
        .join("")
    : `<p class="text-xs text-slate-500">No handoff tickets yet.</p>`;
}

document.querySelectorAll(".sample-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.getElementById("question").value = btn.dataset.prompt || "";
    if (btn.dataset.email) {
      document.getElementById("customerEmail").value = btn.dataset.email;
    }
  });
});

document.getElementById("chat-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const questionEl = document.getElementById("question");
  const emailEl = document.getElementById("customerEmail");
  const orderEl = document.getElementById("orderNumber");
  const sendBtn = document.getElementById("send-btn");

  const question = questionEl.value.trim();
  if (!question) return;

  appendMessage("user", question);
  questionEl.value = "";
  sendBtn.disabled = true;
  sendBtn.textContent = "Thinking...";

  try {
    const res = await fetch("/api/support/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question,
        customerEmail: emailEl.value.trim() || null,
        orderNumber: orderEl.value.trim() || null,
      }),
    });
    const data = await res.json();
    appendMessage("assistant", data.answer || data.error || "Unable to respond.", data);
    loadOverview();
  } finally {
    sendBtn.disabled = false;
    sendBtn.textContent = "Send";
  }
});

document.getElementById("doc-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const note = document.getElementById("doc-note");
  note.textContent = "Generating embeddings...";

  const res = await fetch("/api/support/docs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: String(fd.get("title")),
      content: String(fd.get("content")),
    }),
  });

  const data = await res.json();
  if (res.ok) {
    note.textContent = `Indexed "${data.title}" (${data.chunkCount} chunks).`;
    e.target.reset();
    loadOverview();
  } else {
    note.textContent = data.error || "Failed to index document.";
  }
});

loadOverview();
