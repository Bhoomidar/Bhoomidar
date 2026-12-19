// Excel and PDF download of the Fee Collection list. Runs in the browser, on the rows already on the page
// (nothing new is fetched, so it can only export what the admin is already allowed to see).
// The libraries are loaded only when a button is pressed, so the page itself stays light.

const STATUS_TEXT = { paid: "Paid", credit: "On credit", unpaid: "Unpaid", off: "Switched off" };

const day = (iso) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

const stamp = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

const sum = (rows, key) => rows.reduce((t, r) => t + (Number(r[key]) || 0), 0);

// "fee-collection-paid-2026-12-18" style names; only safe characters.
function fileBase(label) {
  const slug = String(label || "all").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "all";
  return `fee-collection-${slug}-${stamp()}`;
}

function save(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// rows: the filtered list. label: short text for the file name. summary: one line saying which filter is on.
export async function exportExcel(rows, label, summary) {
  const { default: writeExcelFile } = await import("write-excel-file/universal-single-thread");

  const head = (value, align) => ({ value, fontWeight: "bold", backgroundColor: "#f6f0e7", align });
  const bold = (value, align) => ({ value, fontWeight: "bold", align });

  const data = [
    [bold("Fee Collection")],
    [{ value: summary }],
    [],
    [head("Name"), head("ID"), head("Phone"), head("Joined"), head("Status"), head("Paid (Rs)", "right"), head("From income (Rs)", "right"), head("Still to come (Rs)", "right")],
    ...rows.map((r) => [
      { value: r.name || "" },
      { value: r.code || "" },
      { value: r.phone || "" },
      { value: day(r.joinedAt) },
      { value: STATUS_TEXT[r.status] || r.status },
      { value: Number(r.paid) || 0 },
      { value: Number(r.fromIncome) || 0 },
      { value: Number(r.pending) || 0 },
    ]),
    [
      bold(`Total (${rows.length})`),
      null,
      null,
      null,
      null,
      bold(sum(rows, "paid"), "right"),
      bold(sum(rows, "fromIncome"), "right"),
      bold(sum(rows, "pending"), "right"),
    ],
  ];

  const blob = await writeExcelFile(data, {
    columns: [{ width: 28 }, { width: 16 }, { width: 16 }, { width: 14 }, { width: 14 }, { width: 14 }, { width: 18 }, { width: 18 }],
  }).toBlob();
  save(blob, `${fileBase(label)}.xlsx`);
}

export async function exportPdf(rows, label, summary) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);

  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const money = (n) => `Rs. ${Number(n || 0).toLocaleString("en-IN")}`;

  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text("Fee Collection", 40, 40);
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(90);
  doc.text(`${summary}   |   Exported ${stamp()}`, 40, 56);

  autoTable(doc, {
    startY: 70,
    head: [["Name", "ID", "Phone", "Joined", "Status", "Paid", "From income", "Still to come"]],
    body: rows.map((r) => [
      r.name || "",
      r.code || "",
      r.phone || "",
      day(r.joinedAt),
      STATUS_TEXT[r.status] || r.status,
      money(r.paid),
      money(r.fromIncome),
      money(r.pending),
    ]),
    foot: [[`Total (${rows.length})`, "", "", "", "", money(sum(rows, "paid")), money(sum(rows, "fromIncome")), money(sum(rows, "pending"))]],
    showFoot: "lastPage",
    styles: { fontSize: 8.5, cellPadding: 4, overflow: "linebreak" },
    headStyles: { fillColor: [150, 85, 40], textColor: 255 },
    footStyles: { fillColor: [246, 240, 231], textColor: 30, fontStyle: "bold" },
    columnStyles: { 5: { halign: "right" }, 6: { halign: "right" }, 7: { halign: "right" } },
    didDrawPage: () => {
      doc.setFontSize(8);
      doc.setTextColor(120);
      doc.text(`Page ${doc.getNumberOfPages()}`, doc.internal.pageSize.getWidth() - 70, doc.internal.pageSize.getHeight() - 20);
    },
  });

  doc.save(`${fileBase(label)}.pdf`);
}
