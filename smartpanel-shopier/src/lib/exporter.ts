import { SidepanelAnalysis } from "./parser";

export function exportToCSV(analysis: SidepanelAnalysis): string {
  const headers = [
    "id",
    "title",
    "price",
    "currency",
    "location",
    "contains_no_agent",
    "fsbo",
    "phones",
    "names",
    "url",
  ];

  const lines = [headers.join(",")];

  analysis.listings.forEach((listing) => {
    const row = [
      escapeCsv(listing.id),
      escapeCsv(listing.title),
      String(listing.price ?? ""),
      escapeCsv(listing.currency),
      escapeCsv(listing.location),
      listing.containsNoAgentText ? "1" : "0",
      listing.isFsbo ? "1" : "0",
      escapeCsv(listing.contact.phones.join(" | ")), 
      escapeCsv(listing.contact.names.join(" | ")), 
      escapeCsv(listing.url ?? ""),
    ];
    lines.push(row.join(","));
  });

  return `\uFEFF${lines.join("\n")}`;
}

export function exportToPDF(analysis: SidepanelAnalysis): Buffer {
  const lines: string[] = [];
  const lineLimit = 48;
  const pushLine = (value: string) => {
    if (lines.length < lineLimit) {
      lines.push(value);
    }
  };

  pushLine("SmartPanel Sidepanel Analizi");
  pushLine(`Toplam ilan: ${analysis.stats.total}`);
  pushLine(`Ortalama fiyat: ${analysis.stats.averagePrice}`);
  pushLine(`Medyan fiyat: ${analysis.stats.medianPrice}`);
  pushLine(`FSBO sayısı: ${analysis.stats.fsboCount}`);
  pushLine(`%20 altı ilan sayısı: ${analysis.stats.belowAverageCount}`);
  pushLine(" ");

  if (analysis.locationInsights.length) {
    pushLine("Bölge bazlı fiyat sapmaları:");
    analysis.locationInsights.forEach((insight) => {
      pushLine(
        `${insight.location} (${insight.listingCount} ilan): ${insight.averagePrice} ${analysis.stats.currency} | Sapma: ${insight.deviationFromOverall}`
      );
    });
    pushLine(" ");
  }

  for (const listing of analysis.listings) {
    const block: string[] = [];
    block.push(`Başlık: ${listing.title}`);
    block.push(`Fiyat: ${listing.price} ${listing.currency}`);
    if (listing.location) {
      block.push(`Lokasyon: ${listing.location}`);
    }
    if (listing.containsNoAgentText) {
      block.push("Not: Emlakçı aramasın");
    }
    if (listing.isFsbo) {
      block.push("Not: FSBO");
    }
    if (listing.contact.phones.length) {
      block.push(`Telefon: ${listing.contact.phones.join(", ")}`);
    }
    if (listing.contact.names.length) {
      block.push(`İsim: ${listing.contact.names.join(", ")}`);
    }
    if (listing.url) {
      block.push(`URL: ${listing.url}`);
    }
    block.push(" ");

    if (lines.length + block.length > lineLimit) {
      break;
    }

    block.forEach((line) => pushLine(line));
  }

  return Buffer.from(generatePdf(lines), "binary");
}

function generatePdf(lines: string[]): string {
  const header = "%PDF-1.4\n";
  const objects: Array<{ id: number; body?: string; stream?: string }> = [];
  const content = buildContentStream(lines);

  objects.push({ id: 1, body: "<< /Type /Catalog /Pages 2 0 R >>" });
  objects.push({ id: 2, body: "<< /Type /Pages /Kids [3 0 R] /Count 1 >>" });
  objects.push({
    id: 3,
    body: "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
  });
  objects.push({ id: 4, stream: content });
  objects.push({ id: 5, body: "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>" });

  let offset = header.length;
  let result = header;
  const xref: string[] = ["0000000000 65535 f \n"];

  objects.forEach((object) => {
    const start = offset;
    const body = object.stream
      ? `<< /Length ${object.stream.length} >>\nstream\n${object.stream}\nendstream`
      : object.body ?? "";
    const serialized = `${object.id} 0 obj\n${body}\nendobj\n`;
    result += serialized;
    xref.push(String(start).padStart(10, "0") + " 00000 n \n");
    offset += serialized.length;
  });

  const xrefOffset = offset;
  result += `xref\n0 ${objects.length + 1}\n`;
  result += xref.join("");
  result += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return result;
}

function buildContentStream(lines: string[]): string {
  const commands: string[] = [];
  lines.forEach((line, index) => {
    if (index === 0) {
      commands.push(`${escapePdfString(line)} Tj`);
    } else {
      commands.push("0 -16 Td");
      commands.push(`${escapePdfString(line)} Tj`);
    }
  });
  return `BT /F1 12 Tf 40 800 Td ${commands.join(" ")} ET`;
}

function escapeCsv(value: string): string {
  const safe = value.replace(/[\r\n]+/g, " ");
  const needsQuotes = /[",\n]/.test(safe);
  const escaped = safe.replace(/"/g, '""');
  return needsQuotes ? `"${escaped}"` : escaped;
}

function escapePdfString(value: string): string {
  return `(${value.replace(/[\r\n]+/g, " ").replace(/([\\()])/g, "\\$1")})`;
}
