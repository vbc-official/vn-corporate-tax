#!/usr/bin/env node
/**
 * Ước tính Thuế TNDN (03/TNDN) & kiểm tra quy tắc tạm nộp 4 quý >= 80% theo chuẩn 2026:
 * - Thuế suất theo tổng doanh thu năm (Luật 67/2025/QH15): 15% (<= 3 tỷ), 17% (>3 - <=50 tỷ), 20% (>50 tỷ).
 * - Ưu đãi NQ 198/2025/QH15: Miễn 3 năm đầu cho DNNVV đăng ký mới; miễn 2 năm + giảm 50% 4 năm cho Startup ĐMST.
 */

function parseArgs(argv) {
  const args = {
    revenue: 0,
    expenses: 0,
    "non-deductible": 0,
    "exempt-income": 0,
    "prior-loss": 0,
    "tax-year": 2026,
    "is-sme": "false",
    "is-innovation-startup": "false",
    "q1-paid": 0,
    "q2-paid": 0,
    "q3-paid": 0,
    "q4-paid": 0,
    "days-late": 0,
    format: "md"
  };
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

function fmt(n) {
  return Math.round(n).toLocaleString("vi-VN");
}

function main() {
  const args = parseArgs(process.argv);
  if (args.help) {
    console.log("Su dung: node cit-estimator.cjs --revenue <num> --expenses <num> [--non-deductible 0] [--exempt-income 0] [--prior-loss 0] [--license-date YYYY-MM-DD] [--tax-year 2026] [--is-sme true|false] [--is-innovation-startup true|false] [--q1-paid 0] [--q2-paid 0] [--q3-paid 0] [--q4-paid 0] [--days-late 0] [--format md|json]");
    process.exit(0);
  }

  const revenue = Math.round(Number(args.revenue));
  const expenses = Math.round(Number(args.expenses));
  const nonDeductibleB4 = Math.round(Number(args["non-deductible"]));
  const exemptIncome = Math.round(Number(args["exempt-income"]));
  const priorLoss = Math.round(Number(args["prior-loss"]));
  const taxYear = Number(args["tax-year"]);
  const isSme = String(args["is-sme"]).toLowerCase() === "true";
  const isStartup = String(args["is-innovation-startup"]).toLowerCase() === "true";
  const licenseDate = args["license-date"] || "";

  const accountingProfitA1 = revenue - expenses;
  const taxableIncomeB12 = accountingProfitA1 + nonDeductibleB4;
  const assessableIncomeC4 = Math.max(0, taxableIncomeB12 - exemptIncome - priorLoss);

  // Thuế suất theo Luật 67/2025/QH15
  let rate = 0.20;
  let rateLabel = "20% (Phổ thông: doanh thu > 50 tỷ)";
  if (revenue <= 3_000_000_000) {
    rate = 0.15;
    rateLabel = "15% (Luật 67/2025: doanh thu năm <= 3 tỷ đồng)";
  } else if (revenue <= 50_000_000_000) {
    rate = 0.17;
    rateLabel = "17% (Luật 67/2025: doanh thu năm > 3 đến <= 50 tỷ đồng)";
  }

  const baseTax = Math.round(assessableIncomeC4 * rate);

  // Xét ưu đãi theo Nghị quyết 198/2025/QH15
  let yearsActive = null;
  if (licenseDate && /^\d{4}/.test(licenseDate)) {
    const firstYear = Number(licenseDate.slice(0, 4));
    yearsActive = taxYear - firstYear + 1;
  }

  let incentiveNote = "Không áp dụng ưu đãi miễn/giảm theo NQ 198/2025.";
  let exemptReduction = 0;

  if (isSme && yearsActive !== null && yearsActive >= 1 && yearsActive <= 3) {
    exemptReduction = baseTax;
    incentiveNote = `Miễn 100% thuế TNDN (năm thứ ${yearsActive}/3 kể từ khi cấp ĐKDN lần đầu cho DNNVV theo NQ 198/2025/QH15).`;
  } else if (isStartup && yearsActive !== null && yearsActive >= 1) {
    if (yearsActive <= 2) {
      exemptReduction = baseTax;
      incentiveNote = `Miễn 100% thuế TNDN (năm thứ ${yearsActive}/2 miễn thuế của Startup ĐMST theo NQ 198/2025/QH15).`;
    } else if (yearsActive <= 6) {
      exemptReduction = Math.round(baseTax * 0.5);
      incentiveNote = `Giảm 50% thuế TNDN (năm thứ ${yearsActive - 2}/4 giảm thuế của Startup ĐMST theo NQ 198/2025/QH15).`;
    }
  }

  const finalTax = Math.max(0, baseTax - exemptReduction);

  const q1 = Math.round(Number(args["q1-paid"]));
  const q2 = Math.round(Number(args["q2-paid"]));
  const q3 = Math.round(Number(args["q3-paid"]));
  const q4 = Math.round(Number(args["q4-paid"]));
  const totalQuarterlyPaid = q1 + q2 + q3 + q4;
  const minRequired80 = Math.round(finalTax * 0.80);
  const shortfallBelow80 = Math.max(0, minRequired80 - totalQuarterlyPaid);
  const daysLate = Math.max(0, Number(args["days-late"]));
  const latePenaltyEstimate = Math.round(shortfallBelow80 * 0.0003 * daysLate);
  const remainingPayable = finalTax - totalQuarterlyPaid;

  const out = {
    taxYear,
    accountingProfitA1,
    nonDeductibleB4,
    taxableIncomeB12,
    assessableIncomeC4,
    rateLabel,
    baseTax,
    incentiveNote,
    exemptReduction,
    finalTax,
    totalQuarterlyPaid,
    minRequired80,
    shortfallBelow80,
    latePenaltyEstimate,
    remainingPayable
  };

  if (args.format === "json") {
    console.log(JSON.stringify(out, null, 2));
    return;
  }

  console.log(`# ƯỚC TÍNH QUYẾT TOÁN THUẾ TNDN NĂM ${taxYear} (MẪU 03/TNDN)`);
  console.log("| Chỉ tiêu | Giá trị (VNĐ) |");
  console.log("| :--- | ---: |");
  console.log(`| Tổng doanh thu | ${fmt(revenue)} |`);
  console.log(`| Tổng chi phí kế toán | ${fmt(expenses)} |`);
  console.log(`| **[A1]** Lợi nhuận kế toán trước thuế | **${fmt(accountingProfitA1)}** |`);
  console.log(`| **[B4]** Chi phí không được trừ (gồm HĐ tiền mặt >= 5tr) | ${fmt(nonDeductibleB4)} |`);
  console.log(`| **[B12]** Thu nhập chịu thuế | ${fmt(taxableIncomeB12)} |`);
  console.log(`| Thu nhập miễn thuế & Lỗ kết chuyển (03-2/TNDN) | ${fmt(exemptIncome + priorLoss)} |`);
  console.log(`| **[C4]** Thu nhập tính thuế | **${fmt(assessableIncomeC4)}** |`);
  console.log(`| Thuế suất áp dụng | ${rateLabel} |`);
  console.log(`| Thuế TNDN trước ưu đãi | ${fmt(baseTax)} |`);
  console.log(`| Thuế được miễn / giảm (NQ 198/2025/QH15) | -${fmt(exemptReduction)} |`);
  console.log(`| **Thuế TNDN phải nộp cả năm** | **${fmt(finalTax)}** |`);
  console.log(`| Đã tạm nộp 4 quý (Q1..Q4) | ${fmt(totalQuarterlyPaid)} |`);
  console.log(`| Ngưỡng an toàn tạm nộp 80% | ${fmt(minRequired80)} |`);
  console.log(`| **Số thuế còn phải nộp thêm / (nộp thừa)** | **${fmt(remainingPayable)}** |`);

  console.log(`\n- **Chính sách ưu đãi:** ${incentiveNote}`);
  if (shortfallBelow80 > 0) {
    console.log(`- ⚠️ **Cảnh báo quy tắc 80%:** Tổng tạm nộp 4 quý còn thiếu **${fmt(shortfallBelow80)} đ** so với ngưỡng 80% (${fmt(minRequired80)} đ). Tiền chậm nộp ước tính (0,03%/ngày × ${daysLate} ngày): **${fmt(latePenaltyEstimate)} đ**.`);
  } else {
    console.log("- ✅ Đạt ngưỡng an toàn tạm nộp >= 80% số thuế quyết toán năm.");
  }
}

main();
