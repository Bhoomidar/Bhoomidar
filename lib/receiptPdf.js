// Draws one payment receipt as a PDF and downloads it. Browser only; jsPDF is loaded when the button is pressed.
// The receipt data comes from the server page that already checked who is asking.

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

const below100 = (n) => (n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ""}`);
const below1000 = (n) => (n >= 100 ? `${ONES[Math.floor(n / 100)]} Hundred${n % 100 ? ` ${below100(n % 100)}` : ""}` : below100(n));

// 10000 -> "Ten Thousand" (Indian grouping: thousand, lakh, crore)
export function amountInWords(amount) {
  let n = Math.floor(Number(amount) || 0);
  if (n <= 0) return "Zero";
  const parts = [];
  for (const [size, name] of [[10000000, "Crore"], [100000, "Lakh"], [1000, "Thousand"]]) {
    if (n >= size) {
      parts.push(`${below1000(Math.floor(n / size))} ${name}`);
      n %= size;
    }
  }
  if (n > 0) parts.push(below1000(n));
  return parts.join(" ");
}

const dateOnly = (iso) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
const timeOnly = (iso) =>
  new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

const MODES = ["Cash", "UPI", "Bank transfer", "Other"];
// "UPI · 4127..." -> { mode: "UPI", reference: "4127..." }
function splitNote(note) {
  const parts = String(note || "").split(" · ");
  if (MODES.includes(parts[0])) return { mode: parts[0], reference: parts.slice(1).join(" · ") };
  return { mode: "", reference: String(note || "") };
}

// The logo, scaled down so the PDF stays small. Falls back to text when it cannot be loaded.
async function loadLogo() {
  try {
    const res = await fetch("/images/bhoomidar-logo-v3.png");
    const bitmap = await createImageBitmap(await res.blob());
    const w = 640;
    const h = Math.round((bitmap.height / bitmap.width) * w);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d").drawImage(bitmap, 0, 0, w, h);
    return { data: canvas.toDataURL("image/png"), ratio: h / w };
  } catch {
    return null;
  }
}

const COPPER = [150, 85, 40];
const COPPER_LIGHT = [196, 120, 62];
const CREAM = [251, 247, 240];
const LINE = [232, 222, 208];
const INK = [38, 30, 24];
const MUTED = [125, 115, 105];

export async function downloadReceipt(r) {
  const [{ jsPDF }, logo] = await Promise.all([import("jspdf"), loadLogo()]);
  const doc = new jsPDF({ unit: "pt", format: "a5" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const L = 30;
  const R = W - 30;
  const fill = (c) => doc.setFillColor(c[0], c[1], c[2]);
  const color = (c) => doc.setTextColor(c[0], c[1], c[2]);
  const stroke = (c) => doc.setDrawColor(c[0], c[1], c[2]);
  const small = (text, x, y, opts) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    color(MUTED);
    doc.text(text.toUpperCase(), x, y, { charSpace: 0.8, ...opts });
  };

  // top bar
  fill(COPPER);
  doc.rect(0, 0, W, 8, "F");
  fill(COPPER_LIGHT);
  doc.rect(0, 8, W, 2, "F");

  // header: logo left, receipt title right
  if (logo) {
    const lw = 168;
    doc.addImage(logo.data, "PNG", L, 28, lw, lw * logo.ratio);
  } else {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(20);
    color(COPPER);
    doc.text("BHOOMIDAR", L, 52);
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  color(COPPER);
  doc.text("PAYMENT RECEIPT", R, 46, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  color(MUTED);
  doc.text(r.no, R, 60, { align: "right" });

  stroke(LINE);
  doc.setLineWidth(0.8);
  doc.line(L, 84, R, 84);

  // status pill + date
  const paid = !r.voided;
  fill(paid ? [222, 245, 232] : [253, 226, 228]);
  doc.roundedRect(L, 98, 74, 20, 10, 10, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  color(paid ? [21, 120, 70] : [185, 28, 48]);
  doc.text(paid ? "PAYMENT PAID" : "CANCELLED", L + 37, 111.5, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  color(INK);
  doc.text(`${dateOnly(r.receivedAt)}  |  ${timeOnly(r.receivedAt)}`, R, 111.5, { align: "right" });

  // received from
  let y = 146;
  small("Received from", L, y);
  y += 20;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  color(INK);
  const nameLines = doc.splitTextToSize(r.partner.name || "Partner", R - L);
  doc.text(nameLines, L, y);
  y += nameLines.length * 18 - 2;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  color(MUTED);
  const meta = [r.partner.code && `Partner ID  ${r.partner.code}`, r.partner.phone && `Mobile  ${r.partner.phone}`].filter(Boolean).join("     ");
  if (meta) {
    doc.text(meta, L, y + 4);
    y += 16;
  }
  if (r.partner.email) {
    doc.text(doc.splitTextToSize(r.partner.email, R - L), L, y + 4);
    y += 16;
  }

  // details card
  y += 14;
  const { mode, reference } = splitNote(r.note);
  const rows = [
    ["Payment for", r.for],
    ["Payment mode", mode || "-"],
    ["Reference", reference || "-"],
  ];
  const rowH = 30;
  fill(CREAM);
  stroke(LINE);
  doc.setLineWidth(0.6);
  doc.roundedRect(L, y, R - L, rows.length * rowH, 8, 8, "FD");
  rows.forEach(([label, value], i) => {
    const ry = y + i * rowH;
    if (i > 0) doc.line(L + 14, ry, R - 14, ry);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    color(MUTED);
    doc.text(label, L + 14, ry + 18.5);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    color(INK);
    doc.text(doc.splitTextToSize(String(value), 190)[0], R - 14, ry + 18.5, { align: "right" });
  });
  y += rows.length * rowH + 22;

  // amount block
  fill(COPPER);
  doc.roundedRect(L, y, R - L, 96, 10, 10, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(255, 235, 215);
  doc.text("AMOUNT RECEIVED", L + 18, y + 26, { charSpace: 1 });
  doc.setFontSize(30);
  doc.setTextColor(255);
  doc.text(`Rs. ${r.amount.toLocaleString("en-IN")}`, L + 18, y + 62);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(255, 235, 215);
  doc.text(doc.splitTextToSize(`Rupees ${amountInWords(r.amount)} Only`, R - L - 36)[0], L + 18, y + 82);
  y += 96;

  // note on the left, authorised signatory on the right
  if (!r.voided) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    color(MUTED);
    doc.text(doc.splitTextToSize("Please keep this receipt for your records. It is proof of the payment received.", 160), L, y + 34);
  }
  const sy = y + 66;
  stroke(MUTED);
  doc.setLineWidth(0.6);
  doc.line(R - 130, sy, R, sy);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  color(INK);
  doc.text("For Bhoomidar", R - 65, sy - 8, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  color(MUTED);
  doc.text("Authorised Signatory", R - 65, sy + 12, { align: "center" });

  if (r.voided) {
    doc.saveGraphicsState();
    doc.setGState(new doc.GState({ opacity: 0.13 }));
    doc.setFont("helvetica", "bold");
    doc.setFontSize(64);
    doc.setTextColor(185, 28, 48);
    doc.text("CANCELLED", W / 2, H / 2 + 30, { align: "center", angle: 30 });
    doc.restoreGraphicsState();
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(185, 28, 48);
    doc.text("This payment was reversed. This receipt is no longer valid.", L, y + 20);
  }

  // footer
  const fy = H - 70;
  stroke(LINE);
  doc.setLineWidth(0.8);
  doc.line(L, fy, R, fy);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  color(MUTED);
  doc.text("This is a computer generated receipt issued by Bhoomidar.", W / 2, fy + 16, { align: "center" });
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  color(COPPER);
  doc.text("Thank you for being a Bhoomidar partner", W / 2, fy + 32, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  color(MUTED);
  doc.text("bhoomidar.com  |  Trusted Land, Brighter Tomorrow", W / 2, fy + 46, { align: "center" });

  doc.save(`receipt-${r.no}.pdf`);
}
