#!/usr/bin/env node
/**
 * Lập lịch nghĩa vụ kê khai & nộp thuế doanh nghiệp Việt Nam (chuẩn 2026).
 * - Ghi nhận chấm dứt Lệ phí môn bài từ 01/01/2026 (NQ 198/2025/QH15).
 * - Tự phân định kỳ Tháng / Quý (NĐ 126/2020/NĐ-CP) & dời hạn cuối nếu trùng Thứ Bảy, Chủ Nhật, Lễ cố định.
 */
const fs = require("fs");
const path = require("path");

function parseArgs(argv) {
  const args = { year: 2026, format: "md" };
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

function pad(n) {
  return String(n).padStart(2, "0");
}

function formatDate(d) {
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

function isFixedHoliday(d) {
  const m = d.getMonth() + 1;
  const day = d.getDate();
  return (m === 1 && day === 1) || (m === 4 && day === 30) || (m === 5 && day === 1) || (m === 9 && day === 2);
}

function adjustWorkingDay(year, month1Based, day) {
  // Dùng ngày cuối tháng nếu day > số ngày trong tháng
  const lastDay = new Date(year, month1Based, 0).getDate();
  const d = new Date(year, month1Based - 1, Math.min(day, lastDay));
  while (d.getDay() === 0 || d.getDay() === 6 || isFixedHoliday(d)) {
    d.setDate(d.getDate() + 1);
  }
  return d;
}

function main() {
  const args = parseArgs(process.argv);
  if (args.help) {
    console.log("Su dung: node tax-calendar.cjs [--year 2026] [--config tax-profile.json] [--prior-revenue 0] [--newly-established YYYY-MM-DD] [--format md|json]");
    process.exit(0);
  }

  let profile = {};
  if (args.config) {
    const raw = fs.readFileSync(path.resolve(args.config), "utf8");
    profile = JSON.parse(raw);
  }

  const year = Number(args.year) || 2026;
  const priorRevenue = args["prior-revenue"] !== undefined ? Number(args["prior-revenue"]) : Number(profile.priorYearRevenue || 0);
  const licenseDate = args["newly-established"] || profile.licenseIssueDate || "";
  const overrideFreq = (args.frequency || profile.filingFrequencyOverride || "").toLowerCase();

  let frequency = "QUARTER";
  let freqReason = "Mặc định khai theo Quý (doanh nghiệp mới thành lập hoặc tổng doanh thu năm trước <= 50 tỷ đồng).";
  if (overrideFreq === "month") {
    frequency = "MONTH";
    freqReason = "Áp dụng khai theo Tháng theo cấu hình doanh nghiệp.";
  } else if (priorRevenue > 50_000_000_000) {
    frequency = "MONTH";
    freqReason = "Tổng doanh thu năm trước liền kề > 50 tỷ đồng (bắt buộc khai theo Tháng).";
  }

  const obligations = [];

  if (year >= 2026) {
    obligations.push({
      period: `Năm ${year}`,
      form: "Lệ phí môn bài (01/LPMB)",
      dueDate: "MIỄN / BÃI BỎ",
      note: "Chấm dứt thu, nộp & khai lệ phí môn bài từ 01/01/2026 theo Khoản 7 Điều 10 NQ 198/2025/QH15 (chỉ xử lý nợ cũ trước 2026 nếu có)."
    });
  } else {
    obligations.push({
      period: `Năm ${year}`,
      form: "01/LPMB & Tiền LPMB",
      dueDate: formatDate(adjustWorkingDay(year, 1, 30)),
      note: "Hạn nộp Lệ phí môn bài năm trước 2026."
    });
  }

  if (frequency === "QUARTER") {
    const qDue = [
      { q: 1, m: 4, d: 30 },
      { q: 2, m: 7, d: 31 },
      { q: 3, m: 10, d: 31 },
      { q: 4, m: 1, d: 31, nextYear: true }
    ];
    for (const item of qDue) {
      const y = item.nextYear ? year + 1 : year;
      const due = formatDate(adjustWorkingDay(y, item.m, item.d));
      obligations.push({
        period: `Quý ${item.q}/${year}`,
        form: "01/GTGT, 05/KK-TNCN, Tạm nộp TNDN",
        dueDate: due,
        note: "01/GTGT bắt buộc nộp kể cả không phát sinh (tích [21]); 05/KK-TNCN nộp nếu có trả lương; TNDN chỉ nộp tiền."
      });
    }
  } else {
    for (let m = 1; m <= 12; m++) {
      const nextM = m === 12 ? 1 : m + 1;
      const y = m === 12 ? year + 1 : year;
      obligations.push({
        period: `Tháng ${pad(m)}/${year}`,
        form: "01/GTGT, 05/KK-TNCN",
        dueDate: formatDate(adjustWorkingDay(y, nextM, 20)),
        note: "Hạn ngày 20 tháng kế tiếp."
      });
    }
    const qDue = [
      { q: 1, m: 4, d: 30 },
      { q: 2, m: 7, d: 31 },
      { q: 3, m: 10, d: 31 },
      { q: 4, m: 1, d: 31, nextYear: true }
    ];
    for (const item of qDue) {
      const y = item.nextYear ? year + 1 : year;
      obligations.push({
        period: `Quý ${item.q}/${year}`,
        form: "Tạm nộp Thuế TNDN Quý",
        dueDate: formatDate(adjustWorkingDay(y, item.m, item.d)),
        note: "Không nộp tờ khai quý; tổng tạm nộp 4 quý >= 80% số quyết toán năm."
      });
    }
  }

  // Quyết toán năm & BCTC
  const annualDue = formatDate(adjustWorkingDay(year + 1, 3, 31));
  obligations.push({
    period: `Năm ${year}`,
    form: "03/TNDN, 05/QTT-TNCN & BCTC năm",
    dueDate: annualDue,
    note: `BCTC áp dụng ${profile.accountingRegime === "TT133" ? "Thông tư 133/2016/TT-BTC" : "Thông tư 99/2025/TT-BTC (hiệu lực từ 01/01/2026)"}.`
  });

  const result = {
    companyName: profile.companyName || "(Chưa khai báo)",
    taxCode: profile.taxCode || "(Chưa khai báo)",
    year,
    licenseDate,
    frequency,
    freqReason,
    obligations
  };

  if (args.format === "json") {
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  console.log(`# LỊCH NGHĨA VỤ THUẾ NĂM ${year}`);
  console.log(`- **Doanh nghiệp:** ${result.companyName} | **MST:** ${result.taxCode}`);
  console.log(`- **Kỳ kê khai GTGT & TNCN:** **${frequency === "QUARTER" ? "THEO QUÝ" : "THEO THÁNG"}** — ${freqReason}`);
  if (licenseDate) console.log(`- **Ngày cấp ĐKDN lần đầu:** ${licenseDate}`);
  console.log("\n| Kỳ tính thuế | Hồ sơ / Nghĩa vụ | Hạn nộp (đã dời T7/CN/Lễ cố định) | Ghi chú |");
  console.log("| :--- | :--- | :---: | :--- |");
  for (const row of obligations) {
    console.log(`| ${row.period} | ${row.form} | **${row.dueDate}** | ${row.note} |`);
  }
}

main();
