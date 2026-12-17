#!/usr/bin/env node
/**
 * Tính thuế TNCN từ tiền lương, tiền công theo quy định 2026:
 * - Giảm trừ bản thân: 15.500.000 đ/tháng; Người phụ thuộc: 6.200.000 đ/tháng (NQ 110/2025/UBTVQH15).
 * - Biểu lũy tiến 5 bậc mới: <=10tr (5%), 10-30tr (10%), 30-60tr (20%), 60-100tr (30%), >100tr (35%) (Luật 109/2025/QH15).
 * - Vãng lai / <3 tháng >= 2.000.000 đ: 10% (miễn nếu có 08/CK-TNCN); Không cư trú: 20%.
 * - Hỗ trợ cờ chuyên gia/nhà khoa học tại Startup ĐMST/R&D (miễn 2 năm / giảm 50% 4 năm theo NQ 198/2025/QH15).
 */
const fs = require("fs");
const path = require("path");

const SELF_DEDUCTION = 15_500_000;
const DEPENDENT_DEDUCTION = 6_200_000;

function parseArgs(argv) {
  const args = { format: "md" };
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

function loadPayroll(filePath) {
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

function calcProgressive5Tier(tntt) {
  if (tntt <= 0) return 0;
  if (tntt <= 10_000_000) return Math.round(tntt * 0.05);
  if (tntt <= 30_000_000) return Math.round(tntt * 0.10 - 500_000);
  if (tntt <= 60_000_000) return Math.round(tntt * 0.20 - 3_500_000);
  if (tntt <= 100_000_000) return Math.round(tntt * 0.30 - 9_500_000);
  return Math.round(tntt * 0.35 - 14_500_000);
}

function fmt(n) {
  return Math.round(n).toLocaleString("vi-VN");
}

function main() {
  const args = parseArgs(process.argv);
  if (args.help || !args.payroll) {
    console.log("Su dung: node pit-payroll-calc.cjs --payroll <file.csv|json> [--format md|json]");
    process.exit(args.help ? 0 : 1);
  }

  const rows = loadPayroll(args.payroll);
  const details = [];

  let totalEmployees16 = 0;
  let residentGt3m17 = 0;
  let deductedCountRes = 0;
  let deductedCountNonRes = 0;
  let tnctRes22 = 0;
  let tnctNonRes23 = 0;
  let tnctDeductedRes27 = 0;
  let tnctDeductedNonRes28 = 0;
  let taxDeductedRes30 = 0;
  let taxDeductedNonRes31 = 0;

  for (const r of rows) {
    totalEmployees16++;
    const resident = String(r.resident).toLowerCase() === "true";
    const contractType = String(r.contract_type || "gt3m").toLowerCase();
    const gross = Math.round(Number(r.gross_income || 0));
    const exempt = Math.round(Number(r.exempt_allowances || 0));
    const ins = Math.round(Number(r.mandatory_insurance || 0));
    const deps = Number(r.dependents || 0);
    const has08 = String(r.commitment_08 || "").toLowerCase() === "true";
    const rdFlag = String(r.startup_rd_expert || "").toLowerCase();

    const tnct = Math.max(0, gross - exempt);
    let tntt = 0;
    let tax = 0;
    let methodNote = "";

    if (!resident) {
      tntt = tnct;
      tax = Math.round(tnct * 0.20);
      methodNote = "Không cư trú (20%)";
      tnctNonRes23 += tnct;
      if (tax > 0) {
        deductedCountNonRes++;
        tnctDeductedNonRes28 += tnct;
        taxDeductedNonRes31 += tax;
      }
    } else if (contractType === "gt3m") {
      residentGt3m17++;
      const totalDeduction = SELF_DEDUCTION + deps * DEPENDENT_DEDUCTION + ins;
      tntt = Math.max(0, tnct - totalDeduction);
      tax = calcProgressive5Tier(tntt);
      methodNote = "Cư trú >=3th (5 bậc)";
      if (rdFlag === "true" || rdFlag === "exempt") {
        tax = 0;
        methodNote += " - Miễn NQ198";
      } else if (rdFlag === "half") {
        tax = Math.round(tax * 0.5);
        methodNote += " - Giảm 50% NQ198";
      }
      tnctRes22 += tnct;
      if (tax > 0) {
        deductedCountRes++;
        tnctDeductedRes27 += tnct;
        taxDeductedRes30 += tax;
      }
    } else {
      tntt = tnct;
      if (tnct >= 2_000_000 && !has08) {
        tax = Math.round(tnct * 0.10);
        methodNote = "Vãng lai >=2tr (10%)";
      } else if (has08) {
        tax = 0;
        methodNote = "Vãng lai có 08/CK-TNCN (0%)";
      } else {
        tax = 0;
        methodNote = "Vãng lai <2tr (0%)";
      }
      tnctRes22 += tnct;
      if (tax > 0) {
        deductedCountRes++;
        tnctDeductedRes27 += tnct;
        taxDeductedRes30 += tax;
      }
    }

    details.push({
      id: r.employee_id || "",
      name: r.full_name || "",
      idNumber: r.id_number || "",
      methodNote,
      gross,
      exempt,
      tnct,
      ins,
      dependents: deps,
      tntt,
      tax,
      netPay: gross - ins - tax
    });
  }

  const form05KK = {
    "[16] Tổng số người lao động": totalEmployees16,
    "[17] Cá nhân cư trú có HĐLĐ (>= 3 tháng)": residentGt3m17,
    "[18] Tổng số cá nhân đã khấu trừ thuế": deductedCountRes + deductedCountNonRes,
    "[19] Cá nhân cư trú đã khấu trừ": deductedCountRes,
    "[20] Cá nhân không cư trú đã khấu trừ": deductedCountNonRes,
    "[21] Tổng TNCT trả cho cá nhân": tnctRes22 + tnctNonRes23,
    "[22] TNCT trả cho cá nhân cư trú": tnctRes22,
    "[23] TNCT trả cho cá nhân không cư trú": tnctNonRes23,
    "[26] Tổng TNCT thuộc diện phải khấu trừ": tnctDeductedRes27 + tnctDeductedNonRes28,
    "[27] TNCT thuộc diện khấu trừ - Cư trú": tnctDeductedRes27,
    "[28] TNCT thuộc diện khấu trừ - Không cư trú": tnctDeductedNonRes28,
    "[29] Tổng số thuế TNCN đã khấu trừ": taxDeductedRes30 + taxDeductedNonRes31,
    "[30] Thuế TNCN đã khấu trừ - Cư trú": taxDeductedRes30,
    "[31] Thuế TNCN đã khấu trừ - Không cư trú": taxDeductedNonRes31
  };

  if (args.format === "json") {
    console.log(JSON.stringify({ details, form05KK }, null, 2));
    return;
  }

  console.log("# BẢNG TÍNH THUẾ TNCN (CHUẨN 2026: GIẢM TRỪ 15,5TR / 6,2TR - BIỂU 5 BẬC)");
  console.log("\n| Mã NV | Họ tên | Phương pháp | TNCT | BH bắt buộc | NPT | TNTT | Thuế TNCN | Thực lĩnh |");
  console.log("| :--- | :--- | :--- | ---: | ---: | :-: | ---: | ---: | ---: |");
  for (const d of details) {
    console.log(`| ${d.id} | ${d.name} | ${d.methodNote} | ${fmt(d.tnct)} | ${fmt(d.ins)} | ${d.dependents} | ${fmt(d.tntt)} | **${fmt(d.tax)}** | ${fmt(d.netPay)} |`);
  }

  console.log("\n## Tổng hợp Chỉ tiêu Tờ khai `05/KK-TNCN` (Thông tư 80/2021/TT-BTC)");
  console.log("| Chỉ tiêu | Giá trị |");
  console.log("| :--- | ---: |");
  for (const [k, v] of Object.entries(form05KK)) {
    console.log(`| ${k} | **${fmt(v)}** |`);
  }
}

main();
