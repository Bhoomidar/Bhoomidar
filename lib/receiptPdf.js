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

const dateTime = (iso) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

export async function downloadReceipt(r) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const L = 50;
  const R = W - 50;
  let y = 0;

  // header band
  doc.setFillColor(150, 85, 40);
  doc.rect(0, 0, W, 90, "F");
  doc.setTextColor(255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(24);
  doc.text("BHOOMIDAR", L, 50);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.text("Payment Receipt", L, 70);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(r.no, R, 50, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(dateTime(r.receivedAt), R, 68, { align: "right" });

  y = 130;
  doc.setTextColor(30);

  const label = (text, yy) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(120);
    doc.text(text.toUpperCase(), L, yy);
  };
  const value = (text, yy, size = 12) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(size);
    doc.setTextColor(30);
    const lines = doc.splitTextToSize(String(text || "-"), R - L);
    doc.text(lines, L, yy);
    return lines.length * (size + 3);
  };

  label("Received from", y);
  y += 16;
  y += value(r.partner.name, y, 15);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10.5);
  doc.setTextColor(90);
  const who = [r.partner.code && `Partner ID: ${r.partner.code}`, r.partner.phone && `Mobile: ${r.partner.phone}`, r.partner.email].filter(Boolean).join("   |   ");
  if (who) {
    doc.text(doc.splitTextToSize(who, R - L), L, y + 2);
    y += 18;
  }

  y += 22;
  doc.setDrawColor(225);
  doc.line(L, y, R, y);
  y += 28;

  label("Payment for", y);
  y += 16;
  y += value(r.for, y);
  y += 14;

  label("Mode / reference", y);
  y += 16;
  y += value(r.note || "-", y);

  // amount box
  y += 20;
  doc.setFillColor(251, 247, 240);
  doc.setDrawColor(235, 222, 205);
  doc.roundedRect(L, y, R - L, 78, 8, 8, "FD");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(120);
  doc.text("AMOUNT RECEIVED", L + 18, y + 24);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(26);
  doc.setTextColor(150, 85, 40);
  doc.text(`Rs. ${r.amount.toLocaleString("en-IN")}`, L + 18, y + 54);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(80);
  doc.text(`Rupees ${amountInWords(r.amount)} Only`, R - 18, y + 54, { align: "right", maxWidth: (R - L) / 2 });
  y += 78;

  if (r.voided) {
    y += 40;
    doc.setTextColor(190, 30, 50);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(20);
    doc.text("CANCELLED", L, y);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text("This payment was reversed. This receipt is no longer valid.", L, y + 18);
  }

  // footer
  doc.setDrawColor(225);
  doc.line(L, 760, R, 760);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(120);
  doc.text("This is a computer generated receipt and does not need a signature.", L, 778);
  doc.text("Thank you for being a Bhoomidar partner.", L, 792);

  doc.save(`receipt-${r.no}.pdf`);
}
