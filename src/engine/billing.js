/**
 * GTA: Rimavská Sobota — Ad Campaign Scheduler & Slovak Billing System
 *  - Exact date-range scheduling (startDate / endDate) with automatic 3D expiration & time-preview simulator
 *  - Real RSNET / Holding supplier profiles (pre-filled from Adam: IČO, DIČ, IČ DPH, ORSR)
 *  - Zone pricing engine (Zone A Centrum, Zone B Commercial, Zone C Custom) + LED fee + multi-month discounts + VAT (23 %)
 *  - Invoice lifecycle (Unpaid -> Paid / Overdue), 1-click +1 month renewal, printable A4 Slovak invoice (PDF/Print)
 *  - Stormware POHODA XML v2.0 export (dat:dataPack -> inv:invoice issuedInvoice) & Excel UTF-8 BOM CSV export
 */

export const BILLING_STORAGE_KEY = 'gta_rs_billing_v1';

export const HOLDING_SUPPLIERS = [
  {
    id: 'rsnet',
    name: 'RSNET s.r.o.',
    ico: '36631221',
    dic: '2021895810',
    icDph: 'SK7120002153',
    registration: 'OR OS Banská Bystrica, odd. Sro, vl. č. 9702/S',
    street: 'Hlavné námestie 1',
    city: 'Rimavská Sobota',
    zip: '979 01',
    email: 'rado@cegledy.sk',
    web: 'rsnet.sk',
    vatPayer: true,
  },
  {
    id: 'rsnet_holding',
    name: 'RSNET HOLDING s.r.o.',
    ico: '54173191',
    dic: '2121585939',
    icDph: 'SK7120002153',
    registration: 'OR OS Banská Bystrica, odd. Sro, vl. č. 42355/S',
    street: 'Rimavská Sobota',
    city: 'Rimavská Sobota',
    zip: '979 01',
    email: 'rado@cegledy.sk',
    web: 'cegledy.sk',
    vatPayer: true,
  },
  {
    id: 'mimesis',
    name: 'MIMESIS NÁBYTOK, s.r.o.',
    ico: '47101962',
    dic: '2023742226',
    icDph: 'SK7120002153',
    registration: 'OR OS Banská Bystrica, odd. Sro, vl. č. 23962/S',
    street: 'Rimavská Sobota',
    city: 'Rimavská Sobota',
    zip: '979 01',
    email: 'rado@cegledy.sk',
    web: 'mimesis.sk',
    vatPayer: true,
  },
  {
    id: 'imm',
    name: 'Inštitút modernej medicíny s.r.o.',
    ico: '56844654',
    dic: '2122468557',
    icDph: 'SK7120002153',
    registration: 'OR OS Banská Bystrica, odd. Sro, vl. č. 51702/S',
    street: 'Hatvániho 2',
    city: 'Rimavská Sobota',
    zip: '979 01',
    email: 'rado@cegledy.sk',
    web: 'cegledy.sk',
    vatPayer: true,
  },
  {
    id: 'margaretka',
    name: 'Lekáreň Margarétka s.r.o.',
    ico: '53185757',
    dic: '2121304504',
    icDph: 'SK2121304504',
    registration: 'OR OS Banská Bystrica, odd. Sro, vl. č. 39375/S',
    street: 'Hostinského 2593',
    city: 'Rimavská Sobota',
    zip: '979 01',
    email: 'rado@cegledy.sk',
    web: 'lekarenmargaretka.sk',
    vatPayer: true,
  },
];

export const DEFAULT_BILLING_CONFIG = {
  supplierId: 'rsnet',
  supplierName: 'RSNET s.r.o.',
  supplierIco: '36631221',
  supplierDic: '2021895810',
  supplierIcDph: 'SK7120002153',
  supplierReg: 'OR OS Banská Bystrica, odd. Sro, vl. č. 9702/S',
  supplierStreet: 'Hlavné námestie 1',
  supplierCity: 'Rimavská Sobota',
  supplierZip: '979 01',
  supplierEmail: 'rado@cegledy.sk',
  iban: '',
  bic: '',
  vatRate: 23,
  dueDays: 14,
  invoicePrefix: String(new Date().getFullYear()),
  nextSeq: 1,
  tierA: 190,
  tierB: 120,
  tierC: 70,
  ledFee: 15,
  requirePaid: false,
};

// -------------------- Date Utilities (Local YYYY-MM-DD) --------------------

export function formatIsoDate(d) {
  const yr = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const da = String(d.getDate()).padStart(2, '0');
  return `${yr}-${mo}-${da}`;
}

export function todayIso() {
  return formatIsoDate(new Date());
}

export function parseIsoDate(iso) {
  if (!iso || typeof iso !== 'string') return null;
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0, 0);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function addDaysIso(iso, days) {
  const d = parseIsoDate(iso) || new Date();
  d.setDate(d.getDate() + days);
  return formatIsoDate(d);
}

export function addMonthsIso(iso, months) {
  const d = parseIsoDate(iso) || new Date();
  const origDay = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  const maxDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(origDay, maxDay));
  return formatIsoDate(d);
}

export function diffDaysIso(fromIso, toIso) {
  const a = parseIsoDate(fromIso);
  const b = parseIsoDate(toIso);
  if (!a || !b) return 0;
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

export function formatSkDate(iso) {
  const d = parseIsoDate(iso);
  if (!d) return '—';
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
}

export function formatEur(amount) {
  const n = Number(amount) || 0;
  return `${n.toFixed(2).replace('.', ',')} €`;
}

// -------------------- Schedule Evaluation & Pricing --------------------

export function evaluateSlotSchedule(slot, refIso = todayIso(), invoices = [], config = DEFAULT_BILLING_CONFIG) {
  if (!slot || !slot.enabled) {
    return {
      state: 'disabled',
      visible: false,
      label: 'Vypnutá',
      shortLabel: '',
      daysLeft: null,
      expiringSoon: false,
    };
  }

  // Optional strict billing gate: require paid invoice for scheduled paid campaigns
  if (config?.requirePaid && slot.scheduleEnabled) {
    const slotInvs = (invoices || []).filter((inv) => inv.slotId === slot.id);
    const hasCoveringPaid = slotInvs.some(
      (inv) =>
        inv.status === 'paid' &&
        (!inv.periodStart || inv.periodStart <= refIso) &&
        (!inv.periodEnd || inv.periodEnd >= refIso)
    );
    if (!hasCoveringPaid) {
      return {
        state: 'unpaid',
        visible: false,
        label: 'Čaká na úhradu faktúry (skrytá v 3D)',
        shortLabel: '€?',
        daysLeft: null,
        expiringSoon: false,
      };
    }
  }

  if (!slot.scheduleEnabled) {
    return {
      state: 'always',
      visible: true,
      label: 'Aktívna bez časového limitu',
      shortLabel: '∞',
      daysLeft: null,
      expiringSoon: false,
    };
  }

  const start = slot.startDate || refIso;
  const end = slot.endDate || addMonthsIso(start, 1);

  if (refIso < start) {
    const waitDays = diffDaysIso(refIso, start);
    return {
      state: 'scheduled',
      visible: false,
      label: `Naplánovaná od ${formatSkDate(start)} (za ${waitDays} d.) — zatiaľ skrytá v 3D`,
      shortLabel: `o ${waitDays}d`,
      daysLeft: null,
      daysUntilStart: waitDays,
      expiringSoon: false,
    };
  }

  if (refIso > end) {
    return {
      state: 'expired',
      visible: false,
      label: `Expirovala ${formatSkDate(end)} — automaticky skrytá z budovy`,
      shortLabel: 'Exp',
      daysLeft: 0,
      expiringSoon: false,
    };
  }

  const left = diffDaysIso(refIso, end); // 0 = končí dnes (stále viditeľná do konca dňa!)
  const expiringSoon = left <= 7;
  const leftText = left === 0 ? 'končí dnes' : left === 1 ? 'zostáva 1 deň' : left <= 4 ? `zostávajú ${left} dni` : `zostáva ${left} dní`;
  return {
    state: expiringSoon ? 'expiring' : 'active',
    visible: true,
    label: `Aktívna do ${formatSkDate(end)} (${leftText})`,
    shortLabel: left === 0 ? '0d' : `${left}d`,
    daysLeft: left,
    expiringSoon,
  };
}

export function getZoneInfo(slot, config = DEFAULT_BILLING_CONFIG) {
  const tier = slot?.tier || (slot?.builtin ? 'B' : 'C');
  if (tier === 'A') return { tier: 'A', name: 'Zóna A — TOP Hlavné námestie', rate: Number(config.tierA) || 190 };
  if (tier === 'B') return { tier: 'B', name: 'Zóna B — Obchodný / Kultúrny uzol', rate: Number(config.tierB) || 120 };
  return { tier: 'C', name: 'Zóna C — Budova v meste RS', rate: Number(config.tierC) || 70 };
}

export function calculateSlotPrice(slot, config = DEFAULT_BILLING_CONFIG) {
  const zone = getZoneInfo(slot, config);
  const customRate = Number(slot?.customMonthlyPrice);
  const baseMonthly = customRate > 0 ? customRate : zone.rate;
  const ledMonthly = slot?.glow ? (Number(config.ledFee) || 0) : 0;
  const totalMonthly = baseMonthly + ledMonthly;

  let days = 30;
  if (slot?.scheduleEnabled && slot.startDate && slot.endDate) {
    days = Math.max(1, diffDaysIso(slot.startDate, slot.endDate));
  }

  // Exact calendar-month billing for standard 1/2/3/6/12-month contracts (avoids 31/30 overcharge in 31-day months)
  let monthsEq = days / 30;
  if (slot?.scheduleEnabled && slot.startDate && slot.endDate) {
    for (const m of [1, 2, 3, 6, 12]) {
      if (addMonthsIso(slot.startDate, m) === slot.endDate) {
        monthsEq = m;
        break;
      }
    }
  } else {
    monthsEq = 1;
  }
  let discountPct = 0;
  if (monthsEq >= 12 || days >= 360) discountPct = 20;
  else if (monthsEq >= 3 || days >= 85) discountPct = 10;

  const subtotal = totalMonthly * monthsEq;
  const discountAmount = subtotal * (discountPct / 100);
  const net = Math.round((subtotal - discountAmount) * 100) / 100;
  const vatRate = Math.max(0, Number(config.vatRate ?? 23));
  const vat = Math.round(net * (vatRate / 100) * 100) / 100;
  const gross = Math.round((net + vat) * 100) / 100;

  return {
    zone,
    days,
    monthsEq: Number(monthsEq.toFixed(2)),
    baseMonthly,
    ledMonthly,
    totalMonthly,
    discountPct,
    discountAmount: Math.round(discountAmount * 100) / 100,
    net,
    vatRate,
    vat,
    gross,
  };
}

// -------------------- XML / CSV / Printable Invoice Exporters --------------------

function escXml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildPohodaXml(invoices, config) {
  const list = Array.isArray(invoices) ? invoices : [invoices];
  const supplierIco = config.supplierIco || '36631221';
  const packId = `GTARS-${Date.now()}`;

  const itemsXml = list
    .map((inv, idx) => {
      const vatType = inv.vatRate > 0 ? 'high' : 'none';
      const note = `Prenájom 3D reklamnej plochy: ${inv.slotLabel} (${formatSkDate(inv.periodStart)} – ${formatSkDate(inv.periodEnd)})`;
      return `  <dat:dataPackItem id="INV-${idx + 1}" version="2.0">
    <inv:invoice version="2.0">
      <inv:invoiceHeader>
        <inv:invoiceType>issuedInvoice</inv:invoiceType>
        <inv:number><typ:numberRequested>${escXml(inv.number)}</typ:numberRequested></inv:number>
        <inv:symVar>${escXml(inv.vs)}</inv:symVar>
        <inv:date>${escXml(inv.issuedAt)}</inv:date>
        <inv:dateTax>${escXml(inv.deliveryDate || inv.issuedAt)}</inv:dateTax>
        <inv:dateDue>${escXml(inv.dueDate)}</inv:dateDue>
        <inv:text>${escXml(note)}</inv:text>
        <inv:partnerIdentity>
          <typ:address>
            <typ:company>${escXml(inv.clientName || 'Klient')}</typ:company>
            <typ:street>${escXml(inv.clientAddress || '')}</typ:street>
            <typ:ico>${escXml(inv.clientIco || '')}</typ:ico>
            <typ:dic>${escXml(inv.clientDic || '')}</typ:dic>
            <typ:icDph>${escXml(inv.clientIcDph || '')}</typ:icDph>
            <typ:email>${escXml(inv.clientEmail || '')}</typ:email>
          </typ:address>
        </inv:partnerIdentity>
        <inv:paymentType><typ:paymentType>draft</typ:paymentType></inv:paymentType>
        <inv:account>
          <typ:accountNo>${escXml((config.iban || '').replace(/\s+/g, ''))}</typ:accountNo>
        </inv:account>
      </inv:invoiceHeader>
      <inv:invoiceDetail>
        <inv:invoiceItem>
          <inv:text>${escXml(note)}</inv:text>
          <inv:quantity>1</inv:quantity>
          <inv:unit>ks</inv:unit>
          <inv:rateVAT>${vatType}</inv:rateVAT>
          <inv:homeCurrency>
            <typ:unitPrice>${Number(inv.net).toFixed(2)}</typ:unitPrice>
            <typ:price>${Number(inv.net).toFixed(2)}</typ:price>
            <typ:priceVAT>${Number(inv.vat).toFixed(2)}</typ:priceVAT>
            <typ:priceSum>${Number(inv.gross).toFixed(2)}</typ:priceSum>
          </inv:homeCurrency>
        </inv:invoiceItem>
      </inv:invoiceDetail>
      <inv:invoiceSummary>
        <inv:roundingDocument>math2one</inv:roundingDocument>
        <inv:homeCurrency>
          <typ:priceNone>${inv.vatRate === 0 ? Number(inv.net).toFixed(2) : '0.00'}</typ:priceNone>
          <typ:priceHigh>${inv.vatRate > 0 ? Number(inv.net).toFixed(2) : '0.00'}</typ:priceHigh>
          <typ:priceHighVAT>${inv.vatRate > 0 ? Number(inv.vat).toFixed(2) : '0.00'}</typ:priceHighVAT>
          <typ:priceHighSum>${inv.vatRate > 0 ? Number(inv.gross).toFixed(2) : '0.00'}</typ:priceHighSum>
        </inv:homeCurrency>
      </inv:invoiceSummary>
    </inv:invoice>
  </dat:dataPackItem>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<dat:dataPack id="${escXml(packId)}" ico="${escXml(supplierIco)}" application="GTA Rimavska Sobota Billing" version="2.0" note="Export vydanych faktur za 3D reklamne plochy"
  xmlns:dat="http://www.stormware.cz/schema/version_2/data.xsd"
  xmlns:inv="http://www.stormware.cz/schema/version_2/invoice.xsd"
  xmlns:typ="http://www.stormware.cz/schema/version_2/type.xsd">
${itemsXml}
</dat:dataPack>
`;
}

export function downloadTextFile(filename, content, mime = 'application/octet-stream') {
  const blob = new Blob([content], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function exportInvoicesCsv(invoices) {
  const headers = ['Cislo_FA', 'VS', 'Stav', 'Klient', 'ICO', 'Plocha', 'Od', 'Do', 'Dni', 'Zaklad_EUR', 'DPH_EUR', 'Spolu_EUR', 'Vystavena', 'Splatnost', 'Uhradena'];
  const rows = invoices.map((inv) => [
    inv.number,
    inv.vs,
    inv.status === 'paid' ? 'Uhradena' : 'Neuhradena',
    inv.clientName || '',
    inv.clientIco || '',
    inv.slotLabel || '',
    inv.periodStart || '',
    inv.periodEnd || '',
    inv.days || 30,
    Number(inv.net).toFixed(2),
    Number(inv.vat).toFixed(2),
    Number(inv.gross).toFixed(2),
    inv.issuedAt || '',
    inv.dueDate || '',
    inv.paidAt || '',
  ]);
  const csv =
    '\uFEFF' +
    [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';'))
      .join('\r\n');
  downloadTextFile(`rimavska-sobota-faktury-${todayIso()}.csv`, csv, 'text/csv;charset=utf-8');
}

export function openPrintableInvoice(inv, config) {
  const isPaid = inv.status === 'paid';
  const html = `<!DOCTYPE html>
<html lang="sk">
<head>
<meta charset="UTF-8" />
<title>Faktúra ${escHtml(inv.number)} — ${escHtml(config.supplierName)}</title>
<style>
  @page { size: A4; margin: 16mm; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", sans-serif; color: #0f172a; margin: 0; padding: 24px; background: #f1f5f9; }
  .sheet { max-width: 820px; margin: 0 auto; background: #fff; padding: 36px 40px; border-radius: 12px; box-shadow: 0 12px 36px rgba(15,23,42,0.10); position: relative; }
  .toolbar { max-width: 820px; margin: 0 auto 14px; display: flex; justify-content: flex-end; gap: 10px; }
  .btn { padding: 9px 16px; border-radius: 9px; border: 1px solid #cbd5e1; background: #fff; font-weight: 600; font-size: 13px; cursor: pointer; }
  .btn-primary { background: #1d4ed8; color: #fff; border-color: #1d4ed8; }
  .top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 16px; margin-bottom: 22px; }
  .brand h1 { margin: 0; font-size: 22px; letter-spacing: -0.02em; }
  .brand p { margin: 4px 0 0; font-size: 12px; color: #475569; }
  .inv-no { text-align: right; }
  .inv-no .tag { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #64748b; font-weight: 700; }
  .inv-no .num { font-size: 24px; font-weight: 800; color: #0f172a; }
  .paid-stamp { display: inline-block; margin-top: 6px; padding: 3px 10px; border: 2px solid #16a34a; color: #15803d; border-radius: 6px; font-weight: 800; font-size: 11px; letter-spacing: 0.06em; }
  .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 28px; margin-bottom: 22px; }
  .box h3 { margin: 0 0 8px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #64748b; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
  .box p { margin: 2px 0; font-size: 13px; line-height: 1.45; }
  .box .strong { font-weight: 700; font-size: 14.5px; color: #0f172a; }
  .meta-bar { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 14px; margin-bottom: 22px; }
  .meta-bar div span { display: block; font-size: 10.5px; color: #64748b; text-transform: uppercase; font-weight: 600; }
  .meta-bar div strong { font-size: 13.5px; color: #0f172a; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
  th { text-align: left; font-size: 11px; text-transform: uppercase; color: #475569; border-bottom: 2px solid #cbd5e1; padding: 8px 6px; }
  td { padding: 11px 6px; border-bottom: 1px solid #e2e8f0; font-size: 13px; vertical-align: top; }
  .num-col { text-align: right; white-space: nowrap; }
  .summary { display: flex; justify-content: flex-end; margin-bottom: 24px; }
  .sum-table { width: 320px; }
  .sum-table tr td { padding: 6px 4px; border: none; }
  .sum-table .grand td { border-top: 2px solid #0f172a; padding-top: 10px; font-size: 16px; font-weight: 800; }
  .pay-box { background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 10px; padding: 14px 16px; font-size: 13px; line-height: 1.55; }
  .foot { margin-top: 26px; font-size: 11px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 10px; display: flex; justify-content: space-between; }
  @media print { body { background: #fff; padding: 0; } .toolbar { display: none; } .sheet { box-shadow: none; padding: 0; border-radius: 0; } }
</style>
</head>
<body>
  <div class="toolbar">
    <button class="btn btn-primary" onclick="window.print()">Tlačiť / Uložiť ako PDF</button>
    <button class="btn" onclick="window.close()">Zavrieť</button>
  </div>
  <div class="sheet">
    <div class="top">
      <div class="brand">
        <h1>${escHtml(config.supplierName)}</h1>
        <p>Virtuálny reklamný priestor • GTA Rimavská Sobota 3D (gta.cegledy.sk)</p>
      </div>
      <div class="inv-no">
        <div class="tag">Faktúra — daňový doklad</div>
        <div class="num">${escHtml(inv.number)}</div>
        ${isPaid ? `<div class="paid-stamp">UHRADENÉ ${escHtml(formatSkDate(inv.paidAt))}</div>` : ''}
      </div>
    </div>

    <div class="grid2">
      <div class="box">
        <h3>Dodávateľ</h3>
        <p class="strong">${escHtml(config.supplierName)}</p>
        <p>${escHtml(config.supplierStreet)}, ${escHtml(config.supplierZip)} ${escHtml(config.supplierCity)}</p>
        <p>IČO: <strong>${escHtml(config.supplierIco)}</strong> &nbsp;|&nbsp; DIČ: <strong>${escHtml(config.supplierDic)}</strong></p>
        ${config.supplierIcDph ? `<p>IČ DPH: <strong>${escHtml(config.supplierIcDph)}</strong> (platiteľ DPH)</p>` : '<p>Nie je platiteľom DPH</p>'}
        ${config.supplierReg ? `<p style="font-size:11.5px;color:#475569;margin-top:4px;">${escHtml(config.supplierReg)}</p>` : ''}
      </div>
      <div class="box">
        <h3>Odberateľ (Inzerent)</h3>
        <p class="strong">${escHtml(inv.clientName || 'Zákazník — Inzerent')}</p>
        ${inv.clientAddress ? `<p>${escHtml(inv.clientAddress)}</p>` : ''}
        ${inv.clientIco ? `<p>IČO: <strong>${escHtml(inv.clientIco)}</strong>${inv.clientDic ? ` &nbsp;|&nbsp; DIČ: <strong>${escHtml(inv.clientDic)}</strong>` : ''}</p>` : ''}
        ${inv.clientIcDph ? `<p>IČ DPH: <strong>${escHtml(inv.clientIcDph)}</strong></p>` : ''}
        ${inv.clientEmail ? `<p>Kontakt: ${escHtml(inv.clientEmail)}</p>` : ''}
      </div>
    </div>

    <div class="meta-bar">
      <div><span>Variabilný symbol</span><strong>${escHtml(inv.vs)}</strong></div>
      <div><span>Dátum vystavenia</span><strong>${escHtml(formatSkDate(inv.issuedAt))}</strong></div>
      <div><span>Dátum dodania</span><strong>${escHtml(formatSkDate(inv.deliveryDate || inv.issuedAt))}</strong></div>
      <div><span>Dátum splatnosti</span><strong>${escHtml(formatSkDate(inv.dueDate))}</strong></div>
    </div>

    <table>
      <thead>
        <tr>
          <th>Popis položky</th>
          <th class="num-col">Obdobie</th>
          <th class="num-col">Základ</th>
          <th class="num-col">DPH ${escHtml(inv.vatRate)} %</th>
          <th class="num-col">Spolu s DPH</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>
            <strong>Prenájom 3D reklamnej plochy — ${escHtml(inv.slotLabel)}</strong><br/>
            <span style="font-size:12px;color:#475569;">
              ${escHtml(inv.zoneName || '')}${inv.glow ? ' • Vrátane nočného LED podsvietenia' : ''}${inv.discountPct ? ` • Zľava ${inv.discountPct} % za dlhodobý prenájom` : ''}
            </span>
          </td>
          <td class="num-col">${escHtml(formatSkDate(inv.periodStart))}<br/>– ${escHtml(formatSkDate(inv.periodEnd))}<br/><span style="font-size:11px;color:#64748b;">(${inv.days} dní)</span></td>
          <td class="num-col">${escHtml(formatEur(inv.net))}</td>
          <td class="num-col">${escHtml(formatEur(inv.vat))}</td>
          <td class="num-col"><strong>${escHtml(formatEur(inv.gross))}</strong></td>
        </tr>
      </tbody>
    </table>

    <div class="summary">
      <table class="sum-table">
        <tr><td>Základ DPH (${escHtml(inv.vatRate)} %)</td><td class="num-col">${escHtml(formatEur(inv.net))}</td></tr>
        <tr><td>DPH (${escHtml(inv.vatRate)} %)</td><td class="num-col">${escHtml(formatEur(inv.vat))}</td></tr>
        <tr class="grand"><td>Celkom k úhrade</td><td class="num-col">${escHtml(formatEur(inv.gross))}</td></tr>
      </table>
    </div>

    <div class="pay-box">
      <strong>Platobné údaje (Bankový prevod):</strong><br/>
      IBAN: <strong>${escHtml(config.iban || 'Doplňte IBAN v Nastaveniach billingu')}</strong>
      ${config.bic ? ` &nbsp;|&nbsp; SWIFT/BIC: <strong>${escHtml(config.bic)}</strong>` : ''}<br/>
      Variabilný symbol: <strong>${escHtml(inv.vs)}</strong> &nbsp;|&nbsp; Suma: <strong>${escHtml(formatEur(inv.gross))}</strong> &nbsp;|&nbsp; Splatnosť: <strong>${escHtml(formatSkDate(inv.dueDate))}</strong>
    </div>

    <div class="foot">
      <span>Vystavil: ${escHtml(config.supplierName)} (${escHtml(config.supplierEmail || 'rado@cegledy.sk')})</span>
      <span>Automaticky vygenerované v GTA Rimavská Sobota Billing</span>
    </div>
  </div>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=900,height=980');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
  }
}

// -------------------- Billing Manager Controller --------------------

// The tour uses the same visibility gates without creating the billing UI.
export function readBillingState() {
  let config = { ...DEFAULT_BILLING_CONFIG };
  let invoices = [];
  // Load persisted billing state
  try {
    const raw = localStorage.getItem(BILLING_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.config) config = { ...DEFAULT_BILLING_CONFIG, ...parsed.config };
      if (Array.isArray(parsed.invoices)) invoices = parsed.invoices;
    }
  } catch {
    // Ignore storage error
  }

  return {config, invoices};
}

export function createBillingManager({ getSlots, onSelectSlot, onSlotsChanged, onToast }) {
  let {config, invoices} = readBillingState();
  let previewDate = null; // null = live today; YYYY-MM-DD = Time-Travel preview!
  let modalOpen = false;
  let activeTab = 'invoices'; // 'invoices' | 'campaigns' | 'settings'

  function saveBilling() {
    try {
      localStorage.setItem(BILLING_STORAGE_KEY, JSON.stringify({ version: 1, config, invoices }));
    } catch {
      // Ignore quota exceeded
    }
  }

  function getRefDate() {
    return previewDate || todayIso();
  }

  function setPreviewDate(isoOrNull) {
    previewDate = isoOrNull && parseIsoDate(isoOrNull) ? isoOrNull : null;
    updatePreviewPill();
    onSlotsChanged?.();
    renderModal();
  }

  // Create a new Slovak invoice for a slot
  function createInvoiceForSlot(slot) {
    if (!slot) return null;
    const ref = todayIso();
    const start = slot.scheduleEnabled && slot.startDate ? slot.startDate : ref;
    const end = slot.scheduleEnabled && slot.endDate ? slot.endDate : addMonthsIso(start, 1);

    // Ensure the slot has schedule dates locked in when billed!
    if (!slot.scheduleEnabled) {
      slot.scheduleEnabled = true;
      slot.startDate = start;
      slot.endDate = end;
    }
    if (!slot.enabled) slot.enabled = true;

    const price = calculateSlotPrice(slot, config);
    const seq = Number(config.nextSeq) || 1;
    const prefix = (config.invoicePrefix || String(new Date().getFullYear())).trim();
    const number = `${prefix}${String(seq).padStart(4, '0')}`;
    config.nextSeq = seq + 1;

    const inv = {
      id: `inv_${Date.now()}_${seq}`,
      number,
      vs: number.replace(/\D/g, '') || String(seq),
      slotId: slot.id,
      slotLabel: slot.label,
      zoneName: price.zone.name,
      clientName: (slot.clientName || slot.title || 'Zákazník').trim(),
      clientIco: (slot.clientIco || '').trim(),
      clientDic: (slot.clientDic || '').trim(),
      clientIcDph: (slot.clientIcDph || '').trim(),
      clientAddress: (slot.clientAddress || '').trim(),
      clientEmail: (slot.clientEmail || '').trim(),
      periodStart: start,
      periodEnd: end,
      days: price.days,
      glow: !!slot.glow,
      discountPct: price.discountPct,
      net: price.net,
      vatRate: price.vatRate,
      vat: price.vat,
      gross: price.gross,
      issuedAt: ref,
      deliveryDate: ref,
      dueDate: addDaysIso(ref, Number(config.dueDays) || 14),
      status: 'unpaid',
      paidAt: '',
    };

    invoices.unshift(inv);
    saveBilling();
    onSlotsChanged?.();
    renderModal();
    onToast?.(`Faktúra ${inv.number} na ${formatEur(inv.gross)} vystavená!`, 3.2);
    return inv;
  }

  function toggleInvoicePaid(invId) {
    const inv = invoices.find((x) => x.id === invId);
    if (!inv) return;
    if (inv.status === 'paid') {
      inv.status = 'unpaid';
      inv.paidAt = '';
      onToast?.(`Faktúra ${inv.number} označená ako neuhradená`);
    } else {
      inv.status = 'paid';
      inv.paidAt = todayIso();
      onToast?.(`Faktúra ${inv.number} uhradená (${formatEur(inv.gross)})`);
    }
    saveBilling();
    onSlotsChanged?.();
    renderModal();
  }

  function deleteInvoice(invId) {
    invoices = invoices.filter((x) => x.id !== invId);
    saveBilling();
    onSlotsChanged?.();
    renderModal();
    onToast?.('Faktúra odstránená');
  }

  function renewSlot(slotId, months = 1, alsoBill = true) {
    const slots = getSlots();
    const slot = slots.find((s) => s.id === slotId);
    if (!slot) return;
    const ref = getRefDate();
    const baseStart = slot.scheduleEnabled && slot.endDate && slot.endDate >= ref ? slot.endDate : ref;
    slot.enabled = true;
    slot.scheduleEnabled = true;
    slot.startDate = baseStart;
    slot.endDate = addMonthsIso(baseStart, months);
    onSlotsChanged?.();
    if (alsoBill) {
      createInvoiceForSlot(slot);
    } else {
      onToast?.(`Banner "${slot.label}" predĺžený do ${formatSkDate(slot.endDate)}`);
      renderModal();
    }
  }

  // -------------------- Modal DOM Binding --------------------
  const modalEl = document.getElementById('billing-modal');
  const kpiActiveEl = document.getElementById('bill-kpi-active');
  const kpiPaidEl = document.getElementById('bill-kpi-paid');
  const kpiUnpaidEl = document.getElementById('bill-kpi-unpaid');
  const kpiExpiringEl = document.getElementById('bill-kpi-expiring');
  const bodyInvoicesEl = document.getElementById('bill-tab-invoices');
  const bodyCampaignsEl = document.getElementById('bill-tab-campaigns');
  const bodySettingsEl = document.getElementById('bill-tab-settings');
  const invTableBodyEl = document.getElementById('bill-invoices-tbody');
  const campTableBodyEl = document.getElementById('bill-campaigns-tbody');
  const inpPreviewDate = document.getElementById('bill-preview-date');
  const previewBannerEl = document.getElementById('ad-time-preview-pill');

  // Settings form inputs
  const selSupplier = document.getElementById('bill-supplier-preset');
  const inpSupName = document.getElementById('bill-sup-name');
  const inpSupIco = document.getElementById('bill-sup-ico');
  const inpSupDic = document.getElementById('bill-sup-dic');
  const inpSupIcDph = document.getElementById('bill-sup-icdph');
  const inpSupStreet = document.getElementById('bill-sup-street');
  const inpSupCity = document.getElementById('bill-sup-city');
  const inpSupIban = document.getElementById('bill-sup-iban');
  const inpSupBic = document.getElementById('bill-sup-bic');
  const inpVatRate = document.getElementById('bill-vat-rate');
  const inpDueDays = document.getElementById('bill-due-days');
  const inpPrefix = document.getElementById('bill-prefix');
  const inpTierA = document.getElementById('bill-tier-a');
  const inpTierB = document.getElementById('bill-tier-b');
  const inpTierC = document.getElementById('bill-tier-c');
  const inpLedFee = document.getElementById('bill-led-fee');
  const inpRequirePaid = document.getElementById('bill-require-paid');

  // Populate supplier presets dropdown from Adam
  if (selSupplier) {
    selSupplier.innerHTML = '';
    for (const sup of HOLDING_SUPPLIERS) {
      const opt = document.createElement('option');
      opt.value = sup.id;
      opt.textContent = `${sup.name} (IČO ${sup.ico})`;
      selSupplier.appendChild(opt);
    }
    selSupplier.addEventListener('change', () => {
      const sup = HOLDING_SUPPLIERS.find((x) => x.id === selSupplier.value);
      if (!sup) return;
      config.supplierId = sup.id;
      config.supplierName = sup.name;
      config.supplierIco = sup.ico;
      config.supplierDic = sup.dic;
      config.supplierIcDph = sup.icDph;
      config.supplierReg = sup.registration;
      config.supplierStreet = sup.street;
      config.supplierCity = sup.city;
      config.supplierZip = sup.zip;
      config.supplierEmail = sup.email;
      saveBilling();
      syncSettingsForm();
      onToast?.(`Dodávateľ zmenený na ${sup.name}`);
    });
  }

  function syncSettingsForm() {
    if (!inpSupName) return;
    if (selSupplier) selSupplier.value = config.supplierId || 'rsnet';
    inpSupName.value = config.supplierName || '';
    inpSupIco.value = config.supplierIco || '';
    inpSupDic.value = config.supplierDic || '';
    inpSupIcDph.value = config.supplierIcDph || '';
    inpSupStreet.value = config.supplierStreet || '';
    inpSupCity.value = `${config.supplierZip || '979 01'} ${config.supplierCity || 'Rimavská Sobota'}`.trim();
    inpSupIban.value = config.iban || '';
    inpSupBic.value = config.bic || '';
    inpVatRate.value = String(config.vatRate ?? 23);
    inpDueDays.value = String(config.dueDays ?? 14);
    inpPrefix.value = config.invoicePrefix || String(new Date().getFullYear());
    inpTierA.value = String(config.tierA ?? 190);
    inpTierB.value = String(config.tierB ?? 120);
    inpTierC.value = String(config.tierC ?? 70);
    inpLedFee.value = String(config.ledFee ?? 15);
    if (inpRequirePaid) inpRequirePaid.checked = !!config.requirePaid;
  }

  document.getElementById('bill-btn-save-settings')?.addEventListener('click', () => {
    config.supplierName = inpSupName.value.trim() || config.supplierName;
    config.supplierIco = inpSupIco.value.trim();
    config.supplierDic = inpSupDic.value.trim();
    config.supplierIcDph = inpSupIcDph.value.trim();
    config.supplierStreet = inpSupStreet.value.trim();
    const cityParts = inpSupCity.value.trim().match(/^(\d{3}\s?\d{2})\s+(.+)$/);
    if (cityParts) {
      config.supplierZip = cityParts[1];
      config.supplierCity = cityParts[2];
    } else if (inpSupCity.value.trim()) {
      config.supplierCity = inpSupCity.value.trim();
    }
    config.iban = inpSupIban.value.trim();
    config.bic = inpSupBic.value.trim();
    config.vatRate = Math.max(0, Math.min(30, parseFloat(inpVatRate.value) || 0));
    config.dueDays = Math.max(1, Math.min(90, parseInt(inpDueDays.value, 10) || 14));
    config.invoicePrefix = inpPrefix.value.trim() || String(new Date().getFullYear());
    config.tierA = Math.max(0, parseFloat(inpTierA.value) || 0);
    config.tierB = Math.max(0, parseFloat(inpTierB.value) || 0);
    config.tierC = Math.max(0, parseFloat(inpTierC.value) || 0);
    config.ledFee = Math.max(0, parseFloat(inpLedFee.value) || 0);
    config.requirePaid = !!inpRequirePaid?.checked;
    saveBilling();
    onSlotsChanged?.();
    renderModal();
    onToast?.('Nastavenia billingu a cenník uložené!');
  });

  function updatePreviewPill() {
    if (!previewBannerEl) return;
    if (previewDate) {
      previewBannerEl.classList.remove('hidden');
      const lbl = document.getElementById('ad-time-preview-label');
      if (lbl) lbl.textContent = `Náhľad 3D mesta k dátumu: ${formatSkDate(previewDate)}`;
    } else {
      previewBannerEl.classList.add('hidden');
    }
  }

  function switchTab(tab) {
    activeTab = tab;
    document.querySelectorAll('.bill-tab-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tab);
    });
    bodyInvoicesEl?.classList.toggle('hidden', tab !== 'invoices');
    bodyCampaignsEl?.classList.toggle('hidden', tab !== 'campaigns');
    bodySettingsEl?.classList.toggle('hidden', tab !== 'settings');
    if (tab === 'settings') syncSettingsForm();
  }

  document.querySelectorAll('.bill-tab-btn').forEach((b) => {
    b.addEventListener('click', () => switchTab(b.dataset.tab));
  });

  document.getElementById('bill-btn-close')?.addEventListener('click', () => setModalOpen(false));
  modalEl?.addEventListener('click', (e) => {
    if (e.target === modalEl) setModalOpen(false);
  });

  document.getElementById('bill-btn-pohoda-all')?.addEventListener('click', () => {
    if (!invoices.length) {
      onToast?.('Zatiaľ nie sú vystavené žiadne faktúry na export do Pohody');
      return;
    }
    const xml = buildPohodaXml(invoices, config);
    downloadTextFile(`pohoda-faktury-rs-${todayIso()}.xml`, xml, 'application/xml;charset=utf-8');
    onToast?.(`Exportovaných ${invoices.length} faktúr do POHODA XML v2.0!`);
  });

  document.getElementById('bill-btn-csv')?.addEventListener('click', () => {
    if (!invoices.length) {
      onToast?.('Zatiaľ nie sú vystavené žiadne faktúry');
      return;
    }
    exportInvoicesCsv(invoices);
    onToast?.('CSV prehľad faktúr pre Excel stiahnutý!');
  });

  inpPreviewDate?.addEventListener('change', () => {
    setPreviewDate(inpPreviewDate.value || null);
  });
  document.getElementById('bill-preview-today')?.addEventListener('click', () => {
    setPreviewDate(null);
    if (inpPreviewDate) inpPreviewDate.value = todayIso();
  });
  document.getElementById('bill-preview-plus35')?.addEventListener('click', () => {
    const future = addDaysIso(todayIso(), 35);
    setPreviewDate(future);
    if (inpPreviewDate) inpPreviewDate.value = future;
    onToast?.(`Simulujem 3D mesto k ${formatSkDate(future)} — mesačné bannery vypršali!`, 3.6);
  });
  document.getElementById('ad-time-preview-reset')?.addEventListener('click', () => {
    setPreviewDate(null);
    if (inpPreviewDate) inpPreviewDate.value = todayIso();
  });

  function renderModal() {
    const slots = getSlots();
    const ref = getRefDate();

    let activeCount = 0;
    let expiringCount = 0;
    for (const s of slots) {
      const st = evaluateSlotSchedule(s, ref, invoices, config);
      if (st.visible) activeCount++;
      if (st.state === 'expiring') expiringCount++;
    }

    let paidSum = 0;
    let unpaidSum = 0;
    let unpaidCount = 0;
    for (const inv of invoices) {
      if (inv.status === 'paid') paidSum += Number(inv.gross) || 0;
      else {
        unpaidSum += Number(inv.gross) || 0;
        unpaidCount++;
      }
    }

    if (kpiActiveEl) kpiActiveEl.textContent = String(activeCount);
    if (kpiPaidEl) kpiPaidEl.textContent = formatEur(paidSum);
    if (kpiUnpaidEl) kpiUnpaidEl.textContent = `${formatEur(unpaidSum)} (${unpaidCount})`;
    if (kpiExpiringEl) kpiExpiringEl.textContent = String(expiringCount);

    // Update badge on AdStudio Billing button
    const badgeEl = document.getElementById('ad-billing-badge');
    if (badgeEl) {
      const alerts = unpaidCount + expiringCount;
      badgeEl.textContent = alerts > 0 ? String(alerts) : '';
      badgeEl.classList.toggle('hidden', alerts === 0);
    }

    if (inpPreviewDate && !inpPreviewDate.matches(':focus')) {
      inpPreviewDate.value = ref;
    }

    // Tab 1: Invoices table
    if (invTableBodyEl) {
      if (!invoices.length) {
        invTableBodyEl.innerHTML = `<tr><td colspan="6" class="bill-empty">Zatiaľ nemáš vystavenú žiadnu faktúru. Vyber budovu v paneli <strong>Reklamy</strong>, nastav obdobie (napr. 1 mesiac) a klikni <strong>Vystaviť faktúru</strong>.</td></tr>`;
      } else {
        invTableBodyEl.innerHTML = '';
        for (const inv of invoices) {
          const isOverdue = inv.status !== 'paid' && inv.dueDate && ref > inv.dueDate;
          const badge =
            inv.status === 'paid'
              ? `<span class="bill-pill paid">Uhradená</span>`
              : isOverdue
              ? `<span class="bill-pill overdue">Po splatnosti</span>`
              : `<span class="bill-pill unpaid">Čaká na úhradu</span>`;
          const tr = document.createElement('tr');
          tr.innerHTML = `
            <td><strong>${escHtml(inv.number)}</strong><div class="bill-sub">VS ${escHtml(inv.vs)}</div></td>
            <td><strong>${escHtml(inv.clientName)}</strong><div class="bill-sub">${inv.clientIco ? `IČO ${escHtml(inv.clientIco)}` : 'Bez IČO'}</div></td>
            <td>${escHtml(inv.slotLabel)}<div class="bill-sub">${escHtml(formatSkDate(inv.periodStart))} – ${escHtml(formatSkDate(inv.periodEnd))} (${inv.days} d.)</div></td>
            <td class="num"><strong>${escHtml(formatEur(inv.gross))}</strong><div class="bill-sub">bez DPH ${escHtml(formatEur(inv.net))}</div></td>
            <td>${badge}<div class="bill-sub">Splatnosť ${escHtml(formatSkDate(inv.dueDate))}</div></td>
            <td class="actions">
              <button type="button" class="bill-act-btn ${inv.status === 'paid' ? '' : 'ok'}" data-act="pay">${inv.status === 'paid' ? 'Zrušiť úhr.' : 'Uhradiť'}</button>
              <button type="button" class="bill-act-btn" data-act="pdf">PDF</button>
              <button type="button" class="bill-act-btn" data-act="xml">POHODA</button>
              <button type="button" class="bill-act-btn danger" data-act="del" title="Zmazať">✕</button>
            </td>
          `;
          tr.querySelector('[data-act="pay"]')?.addEventListener('click', () => toggleInvoicePaid(inv.id));
          tr.querySelector('[data-act="pdf"]')?.addEventListener('click', () => openPrintableInvoice(inv, config));
          tr.querySelector('[data-act="xml"]')?.addEventListener('click', () => {
            downloadTextFile(`pohoda-fa-${inv.number}.xml`, buildPohodaXml([inv], config), 'application/xml;charset=utf-8');
            onToast?.(`Faktúra ${inv.number} exportovaná do POHODA XML`);
          });
          tr.querySelector('[data-act="del"]')?.addEventListener('click', () => deleteInvoice(inv.id));
          invTableBodyEl.appendChild(tr);
        }
      }
    }

    // Tab 2: Campaigns & Expirations table
    if (campTableBodyEl) {
      campTableBodyEl.innerHTML = '';
      for (const s of slots) {
        const st = evaluateSlotSchedule(s, ref, invoices, config);
        const pr = calculateSlotPrice(s, config);
        const periodStr = s.scheduleEnabled
          ? `${formatSkDate(s.startDate)} – ${formatSkDate(s.endDate)}`
          : s.enabled
          ? 'Bez časového limitu'
          : '—';
        const pillCls =
          st.state === 'active' || st.state === 'always'
            ? 'paid'
            : st.state === 'expiring'
            ? 'warn'
            : st.state === 'scheduled'
            ? 'sched'
            : st.state === 'expired' || st.state === 'unpaid'
            ? 'overdue'
            : 'muted';
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td><strong>${escHtml(s.label)}</strong><div class="bill-sub">${escHtml(pr.zone.name)}</div></td>
          <td>${escHtml(s.clientName || s.title || '—')}</td>
          <td>${escHtml(periodStr)}</td>
          <td><span class="bill-pill ${pillCls}">${escHtml(st.label)}</span></td>
          <td class="num"><strong>${escHtml(formatEur(pr.gross))}</strong><div class="bill-sub">${escHtml(formatEur(pr.totalMonthly))}/mes bez DPH</div></td>
          <td class="actions">
            <button type="button" class="bill-act-btn ok" data-act="renew">+1 mes. & FA</button>
            <button type="button" class="bill-act-btn" data-act="edit">Upraviť</button>
          </td>
        `;
        tr.querySelector('[data-act="renew"]')?.addEventListener('click', () => renewSlot(s.id, 1, true));
        tr.querySelector('[data-act="edit"]')?.addEventListener('click', () => {
          setModalOpen(false);
          onSelectSlot?.(s.id);
        });
        campTableBodyEl.appendChild(tr);
      }
    }
  }

  function setModalOpen(flag, tab) {
    modalOpen = !!flag;
    modalEl?.classList.toggle('hidden', !modalOpen);
    if (modalOpen) {
      if (tab) switchTab(tab);
      else switchTab(activeTab);
      renderModal();
    }
  }

  function exportPayload() {
    return { config, invoices };
  }

  function importPayload(payload) {
    if (!payload) return;
    if (payload.config) config = { ...DEFAULT_BILLING_CONFIG, ...payload.config };
    if (Array.isArray(payload.invoices)) invoices = payload.invoices;
    saveBilling();
    syncSettingsForm();
    renderModal();
  }

  function resetAll() {
    localStorage.removeItem(BILLING_STORAGE_KEY);
    config = { ...DEFAULT_BILLING_CONFIG };
    invoices = [];
    previewDate = null;
    updatePreviewPill();
    syncSettingsForm();
    renderModal();
  }

  syncSettingsForm();
  updatePreviewPill();

  return {
    getConfig: () => config,
    getInvoices: () => invoices,
    getRefDate,
    setPreviewDate,
    evaluateSlot: (slot) => evaluateSlotSchedule(slot, getRefDate(), invoices, config),
    calculatePrice: (slot) => calculateSlotPrice(slot, config),
    createInvoiceForSlot,
    toggleInvoicePaid,
    renewSlot,
    setModalOpen,
    isModalOpen: () => modalOpen,
    renderModal,
    exportPayload,
    importPayload,
    resetAll,
  };
}
