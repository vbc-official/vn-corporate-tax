#!/usr/bin/env node
/**
 * Đối soát hóa đơn điện tử & tính chỉ tiêu [21]..[43] Tờ khai 01/GTGT (Thông tư 80/2021/TT-BTC).
 * Tích hợp chuẩn 2026:
 * - Ngưỡng thanh toán không dùng tiền mặt >= 5.000.000 đ (gồm VAT), bao gồm gộp nhiều HĐ cùng NCC trong ngày (NĐ 181/2025/NĐ-CP & NĐ 320/2025/NĐ-CP).
 * - Phân bổ thuế đầu vào dùng chung nếu có doanh thu không chịu thuế ([26] > 0).
 * - Tách thống kê doanh thu/thuế 8% phục vụ Phụ lục giảm thuế (NĐ 174/2025/NĐ-CP đến 31/12/2026).
 */
const fs = require("fs");
const path = require("path");

function parseArgs(argv) {
  const args = { format: "md", carryover: 0, "adj-decrease-37": 0, "adj-increase-38": 0, "handover-39a": 0, "inv-project-40b": 0, "refund-42": 0 };
  for (let i = 2; i < argv.length; i++) {
    const k = argv[i];
    if (k === "--help" || k === "-h") args.help = true;
    else if (k.startsWith("--")) {
      const key = k.slice(2);
      const val = argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[++i] : "true";
      args[key] = val;
    }
  }
  return args;
}

function parseCsvLine(line) {
  const out = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; }
      else inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function loadInvoices(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const raw = fs.readFileSync(path.resolve(filePath), "utf8").replace(/^\uFEFF/, "");
  if (ext === ".json") return JSON.parse(raw);
  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const headers = parseCsvLine(lines[0]);
  return lines.slice(1).map((line) => {
    const cols = parseCsvLine(line);
    const obj = {};
    headers.forEach((h, idx) => { obj[h] = cols[idx] ?? ""; });
    return obj;
  });
}

function fmt(n) {
  return Math.round(n).toLocaleString("vi-VN");
}

function main() {
  const args = parseArgs(process.argv);
  if (args.help || !args.invoices) {
    console.log("Su dung: node vat-reconcile.cjs --invoices <file.csv|json> [--carryover 0] [--adj-decrease-37 0] [--adj-increase-38 0] [--handover-39a 0] [--inv-project-40b 0] [--refund-42 0] [--format md|json]");
    process.exit(args.help ? 0 : 1);
  }

  const rows = loadInvoices(args.invoices);
  const CASH_THRESHOLD = 5_000_000;
  const warnings = [];

  // Gom nhóm hóa đơn mua vào trả tiền mặt theo (MST + ngày) để bắt lỗi cộng dồn >= 5 triệu
  const dailyCashGroups = new Map();
  const parsed = rows.map((r, idx) => {
    const type = String(r.type || "").toUpperCase();
    const rateRaw = String(r.tax_rate || "").toLowerCase();
    const rateNum = rateRaw === "exempt" || rateRaw === "kct" || rateRaw === "kkt" ? 0 : Number(rateRaw);
    const pretax = Math.round(Number(r.pretax_amount || 0));
    const vat = Math.round(Number(r.vat_amount || 0));
    const gross = pretax + vat;
    const payMethod = String(r.payment_method || "BANK").toUpperCase();
    const scope = String(r.deductible_scope || "taxable").toLowerCase();
    const item = {
      rowNum: idx + 2,
      type,
      date: String(r.date || "").trim(),
      invoiceNo: String(r.invoice_no || "").trim(),
      taxCode: String(r.counterparty_tax_code || "").trim(),
      name: String(r.counterparty_name || "").trim(),
      rateRaw,
      rateNum,
      pretax,
      vat,
      gross,
      payMethod,
      scope,
      reduced8: String(r.reduced_8pct_eligible || "").toLowerCase() === "true" || rateNum === 8,
      disallowedVat: false,
      disallowReason: ""
    };

    // Kiểm tra sai số tính thuế
    if (rateNum > 0) {
      const expectedVat = Math.round((pretax * rateNum) / 100);
      if (Math.abs(expectedVat - vat) > 2) {
        warnings.push(`Dòng ${item.rowNum} (HĐ ${item.invoiceNo}): Thuế GTGT ${fmt(vat)} đ lệch so với ${rateNum}% × ${fmt(pretax)} đ (= ${fmt(expectedVat)} đ).`);
      }
    }

    if (item.type === "PURCHASE" && item.payMethod === "CASH") {
      const key = `${item.taxCode}__${item.date}`;
      if (!dailyCashGroups.has(key)) dailyCashGroups.set(key, []);
      dailyCashGroups.get(key).push(item);
    }
    return item;
  });

  // Đánh dấu hóa đơn mua vào trả tiền mặt vi phạm ngưỡng 5 triệu (đơn lẻ hoặc gộp trong ngày)
  let cashDisallowedTndnBase = 0;
  for (const [, group] of dailyCashGroups.entries()) {
    const groupGross = group.reduce((s, x) => s + x.gross, 0);
    if (groupGross >= CASH_THRESHOLD) {
      for (const inv of group) {
        inv.disallowedVat = true;
        inv.disallowReason = group.length > 1
          ? `Trả tiền mặt (CASH), cộng dồn ${group.length} HĐ cùng NCC (${inv.taxCode}) ngày ${inv.date} = ${fmt(groupGross)} đ >= 5.000.000 đ.`
          : `Trả tiền mặt (CASH) có tổng thanh toán ${fmt(inv.gross)} đ >= 5.000.000 đ.`;
        cashDisallowedTndnBase += inv.gross;
        warnings.push(`LOẠI KHẤU TRỪ GTGT & CẢNH BÁO TNDN B4 - HĐ ${inv.invoiceNo} (${inv.name}): ${inv.disallowReason}`);
      }
    }
  }

  let ind23 = 0, ind24 = 0;
  let directEligibleVat = 0, sharedEligibleVat = 0;
  let ind26 = 0, ind29 = 0, ind30 = 0, ind31 = 0, ind32 = 0, ind33 = 0, ind32a = 0;
  let sale8Pretax = 0, sale8Vat = 0;

  for (const inv of parsed) {
    if (inv.type === "PURCHASE") {
      ind23 += inv.pretax;
      ind24 += inv.vat;
      if (!inv.disallowedVat && inv.scope !== "exempt") {
        if (inv.scope === "shared") sharedEligibleVat += inv.vat;
        else directEligibleVat += inv.vat;
      }
    } else if (inv.type === "SALE") {
      if (inv.rateRaw === "exempt" || inv.scope === "exempt") {
        ind26 += inv.pretax;
      } else if (inv.rateRaw === "kkt" || inv.scope === "kkt") {
        ind32a += inv.pretax;
      } else if (inv.rateNum === 0) {
        ind29 += inv.pretax;
      } else if (inv.rateNum === 5) {
        ind30 += inv.pretax;
        ind31 += inv.vat;
      } else {
        // 8% (kèm phụ lục NĐ 174/2025) hoặc 10% gộp vào nhóm [32]/[33]
        ind32 += inv.pretax;
        ind33 += inv.vat;
        if (inv.rateNum === 8) {
          sale8Pretax += inv.pretax;
          sale8Vat += inv.vat;
        }
      }
    }
  }

  const ind27 = ind29 + ind30 + ind32 + ind32a;
  const ind28 = ind31 + ind33;
  const ind34 = ind26 + ind27;
  const ind35 = ind28;

  // Phân bổ thuế GTGT đầu vào dùng chung nếu có [26] > 0
  let allocRatio = 1;
  let sharedDeductibleVat = sharedEligibleVat;
  if (sharedEligibleVat > 0 && ind26 > 0 && (ind26 + ind27) > 0) {
    allocRatio = (ind27) / (ind26 + ind27);
    sharedDeductibleVat = Math.round(sharedEligibleVat * allocRatio);
  }
  const ind25 = directEligibleVat + sharedDeductibleVat;

  const ind21 = parsed.length === 0 ? "X" : "";
  const ind22 = Math.round(Number(args.carryover || 0));
  const ind36 = ind35 - ind25;
  const ind37 = Math.round(Number(args["adj-decrease-37"] || 0));
  const ind38 = Math.round(Number(args["adj-increase-38"] || 0));
  const ind39a = Math.round(Number(args["handover-39a"] || 0));
  const ind40b = Math.round(Number(args["inv-project-40b"] || 0));
  const ind42 = Math.round(Number(args["refund-42"] || 0));

  const netCalc = ind36 - ind22 + ind37 - ind38 - ind39a;
  const ind40a = netCalc > 0 ? netCalc : 0;
  const ind40 = Math.max(0, ind40a - ind40b);
  const ind41 = netCalc < 0 ? Math.abs(netCalc) : 0;
  const ind43 = Math.max(0, ind41 - ind42);

  const output = {
    indicators: {
      "[21]": ind21 || "(Trống)",
      "[22]": ind22, "[23]": ind23, "[24]": ind24, "[25]": ind25,
      "[26]": ind26, "[27]": ind27, "[28]": ind28,
      "[29]": ind29, "[30]": ind30, "[31]": ind31,
      "[32]": ind32, "[33]": ind33, "[32a]": ind32a,
      "[34]": ind34, "[35]": ind35, "[36]": ind36,
      "[37]": ind37, "[38]": ind38, "[39a]": ind39a,
      "[40a]": ind40a, "[40b]": ind40b, "[40]": ind40,
      "[41]": ind41, "[42]": ind42, "[43]": ind43
    },
    allocation: {
      directEligibleVat,
      sharedEligibleVat,
      allocRatio: Number(allocRatio.toFixed(6)),
      sharedDeductibleVat
    },
    reduced8PctSummary: {
      sale8Pretax,
      sale8Vat,
      vatReduced2PctEstimate: Math.round((sale8Pretax * 2) / 100)
    },
    cashDisallowedTndnBase,
    warnings
  };

  if (args.format === "json") {
    console.log(JSON.stringify(output, null, 2));
    return;
  }

  console.log("# KẾT QUẢ ĐỐI SOÁT HÓA ĐƠN & CHỈ TIÊU TỜ KHAI 01/GTGT");
  console.log("\n## 1. Bảng Chỉ Tiêu HTKK (Thông tư 80/2021/TT-BTC)");
  console.log("| Mã | Chỉ tiêu | Giá trị (VNĐ) |");
  console.log("| :---: | :--- | ---: |");
  const labels = {
    "[21]": "Không phát sinh hoạt động mua, bán trong kỳ",
    "[22]": "Thuế GTGT còn được khấu trừ kỳ trước chuyển sang",
    "[23]": "Giá trị HHDV mua vào chưa thuế",
    "[24]": "Thuế GTGT của HHDV mua vào",
    "[25]": "Thuế GTGT mua vào được khấu trừ kỳ này",
    "[26]": "Doanh thu HHDV bán ra không chịu thuế GTGT",
    "[27]": "Tổng doanh thu HHDV bán ra chịu thuế GTGT",
    "[28]": "Tổng thuế GTGT của HHDV bán ra",
    "[29]": "Doanh thu bán ra chịu thuế suất 0%",
    "[30]": "Doanh thu bán ra chịu thuế suất 5%",
    "[31]": "Thuế GTGT bán ra chịu thuế suất 5%",
    "[32]": "Doanh thu bán ra chịu thuế suất 10% (gồm phần 8% kèm PL)",
    "[33]": "Thuế GTGT bán ra chịu thuế suất 10% (gồm phần 8% kèm PL)",
    "[32a]": "Doanh thu HHDV bán ra không phải kê khai, tính nộp thuế",
    "[34]": "Tổng doanh thu HHDV bán ra",
    "[35]": "Tổng số thuế GTGT của HHDV bán ra",
    "[36]": "Thuế GTGT phát sinh trong kỳ ([35] - [25])",
    "[37]": "Điều chỉnh giảm thuế GTGT được khấu trừ kỳ trước",
    "[38]": "Điều chỉnh tăng thuế GTGT được khấu trừ kỳ trước",
    "[39a]": "Thuế GTGT chưa đề nghị hoàn nhận bàn giao",
    "[40a]": "Thuế GTGT phải nộp HĐSXKD trong kỳ",
    "[40b]": "Thuế GTGT dự án đầu tư bù trừ",
    "[40]": "Thuế GTGT còn phải nộp trong kỳ",
    "[41]": "Thuế GTGT chưa khấu trừ hết kỳ này",
    "[42]": "Thuế GTGT đề nghị hoàn",
    "[43]": "Thuế GTGT còn được khấu trừ chuyển kỳ sau"
  };
  for (const [k, v] of Object.entries(output.indicators)) {
    console.log(`| **${k}** | ${labels[k]} | **${typeof v === "number" ? fmt(v) : v}** |`);
  }

  console.log("\n## 2. Phân bổ VAT dùng chung & Phụ lục giảm thuế 8% (NĐ 174/2025)");
  console.log(`- VAT đầu vào dùng riêng được khấu trừ: **${fmt(directEligibleVat)} đ**`);
  console.log(`- VAT đầu vào dùng chung: **${fmt(sharedEligibleVat)} đ** × tỷ lệ **${(allocRatio * 100).toFixed(2)}%** = **${fmt(sharedDeductibleVat)} đ**`);
  console.log(`- Doanh thu bán ra 8% (cần kê Phụ lục giảm thuế NĐ 174/2025): **${fmt(sale8Pretax)} đ** | Thuế 8%: **${fmt(sale8Vat)} đ** | Số thuế 2% được giảm: **${fmt(output.reduced8PctSummary.vatReduced2PctEstimate)} đ**`);

  console.log("\n## 3. Cảnh báo kiểm tra chứng từ & Chi phí TNDN B4");
  if (warnings.length === 0) {
    console.log("- Không phát hiện sai sót số học hoặc vi phạm ngưỡng thanh toán 5.000.000 đ.");
  } else {
    warnings.forEach((w) => console.log(`- ⚠️ ${w}`));
    if (cashDisallowedTndnBase > 0) {
      console.log(`- **Tổng giá trị hóa đơn tiền mặt >= 5 triệu cần cộng vào Chỉ tiêu B4 (Chi phí không được trừ TNDN):** **${fmt(cashDisallowedTndnBase)} đ**`);
    }
  }
}

main();
