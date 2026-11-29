const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

const ASSETS = path.join(__dirname, '..', 'assets', 'certificate');
const SEAL = path.join(ASSETS, 'seal_gold.png');
const BADGE = path.join(ASSETS, 'badge.png');
const WATERMARK = path.join(ASSETS, 'watermark.png');
// Signature images. The secretary's file is optional: until
// signature_secretary.png is added, that block prints a blank signature line.
const SIG_PRESIDENT = path.join(ASSETS, 'signature_president.png');
const SIG_SECRETARY = path.join(ASSETS, 'signature_secretary.png');

// A4 landscape, points.
const W = 841.89, H = 595.28;
const NAVY = '#14325C', GOLD = '#A98534', INK = '#1F2430', GREY = '#5E6572';

function exists(p) { try { return fs.existsSync(p); } catch (e) { return false; } }

function centered(doc, text, y, opts = {}) {
  doc.text(text, 0, y, Object.assign({ width: W, align: 'center' }, opts));
}

function drawFrame(doc) {
  // Outer navy rule, gold inner rule, fine navy hairline, with corner squares.
  doc.lineWidth(3).strokeColor(NAVY).rect(24, 24, W - 48, H - 48).stroke();
  doc.lineWidth(1.2).strokeColor(GOLD).rect(33, 33, W - 66, H - 66).stroke();
  doc.lineWidth(0.5).strokeColor(NAVY).rect(40, 40, W - 80, H - 80).stroke();
  const s = 9;
  doc.fillColor(GOLD);
  [[24, 24], [W - 24 - s, 24], [24, H - 24 - s], [W - 24 - s, H - 24 - s]].forEach(([x, y]) => {
    doc.rect(x, y, s, s).fill();
  });
}

function drawDivider(doc, y) {
  const cx = W / 2;
  doc.lineWidth(0.8).strokeColor(GOLD);
  doc.moveTo(cx - 150, y).lineTo(cx - 12, y).stroke();
  doc.moveTo(cx + 12, y).lineTo(cx + 150, y).stroke();
  doc.save().translate(cx, y).rotate(45).rect(-3.5, -3.5, 7, 7).fill(GOLD).restore();
}

function signatureBlock(doc, cx, lineY, imgPath, name, title) {
  const blockW = 190;
  if (imgPath && exists(imgPath)) {
    doc.image(imgPath, cx - 55, lineY - 50, { fit: [110, 48], align: 'center', valign: 'bottom' });
  }
  doc.lineWidth(0.6).strokeColor(INK).moveTo(cx - blockW / 2, lineY).lineTo(cx + blockW / 2, lineY).stroke();
  doc.font('Times-Bold').fontSize(10.5).fillColor(INK);
  doc.text(name, cx - blockW / 2, lineY + 6, { width: blockW, align: 'center' });
  doc.font('Times-Roman').fontSize(9).fillColor(GREY);
  doc.text(title, cx - blockW / 2, lineY + 20, { width: blockW, align: 'center' });
}

/**
 * Generates the GSBS Certificate of Competence as a PDF buffer (A4 landscape),
 * filled in with a specific member's real data.
 */
function generateCertificatePdf({ name, credentialTitle, discipline, dateIssued, memberId, certNo }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: [W, H], margin: 0, info: { Title: 'GSBS Certificate of Competence', Author: 'Ghanaian Society for Biomedical Scientists' } });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    drawFrame(doc);

    // Faint watermark of the full GSBS shield, behind all text.
    doc.save();
    doc.opacity(0.06);
    const wmH = 300;
    doc.image(WATERMARK, W / 2 - (wmH * 0.7467) / 2, H / 2 - wmH / 2 - 30, { height: wmH });
    doc.restore();

    // Caduceus badge at top centre (the shield appears only as the watermark)
    doc.image(BADGE, W / 2 - 29, 47, { height: 60 });

    // Society name
    doc.font('Times-Bold').fontSize(11).fillColor(NAVY);
    centered(doc, 'GHANAIAN SOCIETY FOR BIOMEDICAL SCIENTISTS', 118, { characterSpacing: 2 });

    // Title
    doc.font('Times-Bold').fontSize(30).fillColor(NAVY);
    centered(doc, 'CERTIFICATE OF COMPETENCE', 140, { characterSpacing: 3 });
    drawDivider(doc, 184);

    doc.font('Times-Italic').fontSize(13).fillColor(GREY);
    centered(doc, 'This is to certify that', 200);

    // Member name, shrink to fit if long
    let size = 36;
    doc.font('Times-BoldItalic');
    while (size > 22 && doc.fontSize(size).widthOfString(name) > W - 200) size -= 1;
    doc.fillColor(INK).fontSize(size);
    centered(doc, name, 222);
    const nameBottom = 222 + size + 6;
    doc.lineWidth(0.6).strokeColor(GOLD).moveTo(W / 2 - 190, nameBottom).lineTo(W / 2 + 190, nameBottom).stroke();

    doc.font('Times-Roman').fontSize(12.5).fillColor(INK);
    centered(doc, 'has demonstrated the professional competence required to be recognized as a', nameBottom + 14);

    doc.font('Times-Bold').fontSize(20).fillColor(NAVY);
    centered(doc, credentialTitle, nameBottom + 38);

    doc.font('Times-Roman').fontSize(12.5).fillColor(INK);
    centered(doc, `in ${discipline}`, nameBottom + 68);

    doc.font('Times-Roman').fontSize(11).fillColor(GREY);
    centered(doc, `Awarded on ${dateIssued}`, nameBottom + 92);

    // Signature row: President (left), seal (center), Secretary (right)
    const lineY = 478;
    signatureBlock(doc, W / 2 - 235, lineY, SIG_PRESIDENT, 'Evans Kwabena Abor', 'Founding President');
    signatureBlock(doc, W / 2 + 235, lineY, exists(SIG_SECRETARY) ? SIG_SECRETARY : null, 'Humphrey P.K. Addy', 'Secretary');
    const sealSize = 84;
    doc.image(SEAL, W / 2 - sealSize / 2, lineY - sealSize + 24, { width: sealSize });

    // Footer: identifiers and verification note
    doc.font('Times-Roman').fontSize(8.5).fillColor(GREY);
    centered(doc, `Member ID ${memberId}   ·   Certificate No. ${certNo || '—'}   ·   Verify at www.ghanaianbiomedicalsociety.org`, 534);

    doc.end();
  });
}

module.exports = { generateCertificatePdf };
