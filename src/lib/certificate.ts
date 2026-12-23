import { trackActivityEvent } from './activity';

export function downloadCertificate(name: string): void {
  const safeName = (name || 'Apprenant').replace(/[()\\]/g, '');
  const date = new Date().toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const lines = [
    'CERTIFICAT DE REUSSITE',
    '',
    'Netelier - L atelier reseau',
    '',
    `Delivre a : ${safeName}`,
    '',
    'Pour avoir complete le parcours des laboratoires reseau',
    '(VLAN, trunk, routage, ACL, depannage, cybersécurite).',
    '',
    `Date : ${date}`,
  ];

  const content = buildContent(lines);
  const pdf = buildPdf(content);
  const blob = new Blob([pdf], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'certificat-netelier.pdf';
  a.click();
  URL.revokeObjectURL(url);
  trackActivityEvent('certificate_downloaded', 'certificat-netelier.pdf', { name: safeName });
}

function buildContent(lines: string[]): string {
  let y = 720;
  const ops: string[] = ['BT', '/F1 24 Tf'];
  lines.forEach((line, i) => {
    const size = i === 0 ? 24 : 14;
    ops.push(`/F1 ${size} Tf`);
    ops.push(`1 0 0 1 72 ${y} Tm`);
    ops.push(`(${escapePdf(line)}) Tj`);
    y -= i === 0 ? 40 : 24;
  });
  ops.push('ET');
  return ops.join('\n');
}

function escapePdf(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function buildPdf(content: string): string {
  const stream = `${content}\n`;
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    `5 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}endstream\nendobj\n`,
  ];

  let body = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((obj) => {
    offsets.push(body.length);
    body += obj;
  });
  const xrefStart = body.length;
  body += `xref\n0 ${objects.length + 1}\n`;
  body += '0000000000 65535 f \n';
  offsets.forEach((off) => {
    body += `${String(off).padStart(10, '0')} 00000 n \n`;
  });
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\n`;
  body += `startxref\n${xrefStart}\n%%EOF\n`;
  return body;
}