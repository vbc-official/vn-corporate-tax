#!/usr/bin/env node
/**
 * Trinh kiem dinh To khai Thue XML chuan HTKK / eTax (HSoThueDTu).
 * Kiem tra cau truc the bat buoc, namespace, MST, ky ke khai va cac dang thuc toan hoc
 * cua 01/GTGT (842), 05/KK-TNCN (864) va 03/TNDN (892) truoc khi ky nop.
 */
const fs = require("fs");
const path = require("path");

function parseArgs(argv) {
  const args = { format: "md" };
  for (let i = 2; i < argv.length; i++) {
    const k = argv[i];
    if (k === "--help" || k === "-h") args.help = true;
    else if (k === "--xml" || k === "-x") args.xml = argv[++i];
    else if (k === "--format") args.format = argv[++i] || "md";
    else if (!k.startsWith("-") && !args.xml) args.xml = k;
  }
  return args;
}

function getTagText(xml, tag) {
  const rx = new RegExp(`<(?:[a-zA-Z0-9_]+:)?${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:[a-zA-Z0-9_]+:)?${tag}>`);
  const m = xml.match(rx);
  return m ? m[1].trim() : null;
}

function getInt(xml, tag) {
  const raw = getTagText(xml, tag);
  if (raw === null || raw === "") return 0;
  return Math.round(Number(raw));
}

function hasTag(xml, tag) {
  return new RegExp(`<(?:[a-zA-Z0-9_]+:)?${tag}(?:\\s|>|\\/)`).test(xml);
}

function validateXml(xmlPath) {
  const raw = fs.readFileSync(path.resolve(xmlPath), "utf8").replace(/^\uFEFF/, "");
  const errors = [];
  const warnings = [];

  if (!raw.includes("http://kekhaithue.gdt.gov.vn/TKhaiThue")) {
    errors.push("Thieu namespace chuan http://kekhaithue.gdt.gov.vn/TKhaiThue.");
  }
  for (const reqTag of ["HSoThueDTu", "HSoKhaiThue", "TTinChung", "TKhaiThue", "NNT", "KyKKhaiThue", "CTieuTKhaiChinh"]) {
    if (!hasTag(raw, reqTag)) {
      errors.push(`Thieu the bat buoc <${reqTag}>.`);
    }
  }

  const maTKhai = getTagText(raw, "maTKhai") || "";
  const mst = getTagText(raw, "mst") || "";
  const kyKKhai = getTagText(raw, "kyKKhai") || "";

  if (!/^(\d{10}|\d{12}|\d{10}-\d{3}|\d{13})$/.test(mst)) {
    errors.push(`Ma so thue (NNT/mst='${mst}') khong dung dinh dang 10, 12 hoac 13 so.`);
  }
  if (!kyKKhai) {
    errors.push("Thieu ky ke khai <kyKKhai>.");
  }

  if (maTKhai === "842") {
    const ct22 = getInt(raw, "ct22");
    const ct25 = getInt(raw, "ct25");
    const ct26 = getInt(raw, "ct26");
    const ct27 = getInt(raw, "ct27");
    const ct28 = getInt(raw, "ct28");
    const ct29 = getInt(raw, "ct29");
    const ct30 = getInt(raw, "ct30");
    const ct31 = getInt(raw, "ct31");
    const ct32 = getInt(raw, "ct32");
    const ct33 = getInt(raw, "ct33");
    const ct32a = getInt(raw, "ct32a");
    const ct34 = getInt(raw, "ct34");
    const ct35 = getInt(raw, "ct35");
    const ct36 = getInt(raw, "ct36");
    const ct37 = getInt(raw, "ct37");
    const ct38 = getInt(raw, "ct38");
    const ct39a = getInt(raw, "ct39a");
    const ct40a = getInt(raw, "ct40a");
    const ct40b = getInt(raw, "ct40b");
    const ct40 = getInt(raw, "ct40");
    const ct41 = getInt(raw, "ct41");
    const ct42 = getInt(raw, "ct42");
    const ct43 = getInt(raw, "ct43");

    if (ct27 !== ct29 + ct30 + ct32) errors.push(`01/GTGT sai dang thuc [27] (${ct27}) != [29]+[30]+[32] (${ct29 + ct30 + ct32}).`);
    if (ct28 !== ct31 + ct33) errors.push(`01/GTGT sai dang thuc [28] (${ct28}) != [31]+[33] (${ct31 + ct33}).`);
    if (ct34 !== ct26 + ct27 + ct32a) errors.push(`01/GTGT sai dang thuc [34] (${ct34}) != [26]+[27]+[32a] (${ct26 + ct27 + ct32a}).`);
    if (ct35 !== ct28) errors.push(`01/GTGT sai dang thuc [35] (${ct35}) != [28] (${ct28}).`);
    if (ct36 !== ct35 - ct25) errors.push(`01/GTGT sai dang thuc [36] (${ct36}) != [35]-[25] (${ct35 - ct25}).`);

    const net = ct36 - ct22 + ct37 - ct38 - ct39a;
    const exp40a = net > 0 ? net : 0;
    const exp40 = Math.max(0, exp40a - ct40b);
    const exp41 = net < 0 ? Math.abs(net) : 0;
    const exp43 = Math.max(0, exp41 - ct42);
    if (ct40a !== exp40a || ct40 !== exp40 || ct41 !== exp41 || ct43 !== exp43) {
      errors.push(`01/GTGT sai logic tinh [40a]/[40]/[41]/[43].`);
    }
    if (ct40 > 0 && ct43 > 0) errors.push("01/GTGT khong duoc dong thoi co ca [40] > 0 va [43] > 0.");
  } else if (maTKhai === "864") {
    const ct16 = getInt(raw, "ct16");
    const ct18 = getInt(raw, "ct18");
    const ct19 = getInt(raw, "ct19");
    const ct20 = getInt(raw, "ct20");
    const ct21 = getInt(raw, "ct21");
    const ct22 = getInt(raw, "ct22");
    const ct23 = getInt(raw, "ct23");
    const ct26 = getInt(raw, "ct26");
    const ct27 = getInt(raw, "ct27");
    const ct28 = getInt(raw, "ct28");
    const ct29 = getInt(raw, "ct29");
    const ct30 = getInt(raw, "ct30");
    const ct31 = getInt(raw, "ct31");

    if (ct18 !== ct19 + ct20) errors.push(`05/KK-TNCN sai dang thuc [18] != [19]+[20].`);
    if (ct21 !== ct22 + ct23) errors.push(`05/KK-TNCN sai dang thuc [21] != [22]+[23].`);
    if (ct26 !== ct27 + ct28) errors.push(`05/KK-TNCN sai dang thuc [26] != [27]+[28].`);
    if (ct29 !== ct30 + ct31) errors.push(`05/KK-TNCN sai dang thuc [29] != [30]+[31].`);
    if (ct16 < ct18) errors.push(`05/KK-TNCN: [16] tong so lao dong (${ct16}) nho hon [18] (${ct18}).`);
  } else if (maTKhai === "892") {
    const a1 = getInt(raw, "A1");
    const b4 = getInt(raw, "B4");
    const b12 = getInt(raw, "B12");
    const c4 = getInt(raw, "C4");
    const c16 = getInt(raw, "C16");
    if (b12 !== a1 + b4) errors.push(`03/TNDN sai dang thuc B12 (${b12}) != A1 (${a1}) + B4 (${b4}).`);
    if (c4 < 0 || c16 < 0) errors.push(`03/TNDN: C4 va C16 khong duoc am.`);
  } else {
    warnings.push(`Chua co bo quy tac chi tieu rieng cho maTKhai='${maTKhai}', chi kiem tra cau truc XML chung.`);
  }

  return {
    valid: errors.length === 0,
    file: path.basename(xmlPath),
    maTKhai,
    mst,
    kyKKhai,
    errors,
    warnings,
  };
}

function main() {
  const args = parseArgs(process.argv);
  if (args.help || !args.xml) {
    console.log("Su dung: node htkk_xml_validator.cjs --xml <to-khai.xml> [--format md|json]");
    process.exit(args.help ? 0 : 1);
  }
  const res = validateXml(args.xml);
  if (args.format === "json") {
    console.log(JSON.stringify(res, null, 2));
  } else {
    console.log(`# KET QUA KIEM DINH TO KHAI XML HTKK: ${res.valid ? "PASS" : "FAIL"}`);
    console.log(`- File: \`${res.file}\` | Ma to khai: \`${res.maTKhai}\` | MST: \`${res.mst}\` | Ky: \`${res.kyKKhai}\``);
    if (res.errors.length) {
      console.log("\n## Loi can khac phuc");
      res.errors.forEach((e) => console.log(`- [LOI] ${e}`));
    }
    if (res.warnings.length) {
      console.log("\n## Canh bao");
      res.warnings.forEach((w) => console.log(`- ${w}`));
    }
  }
  process.exit(res.valid ? 0 : 2);
}

main();
