#!/usr/bin/env python3
"""
Trinh ket xuat To khai Thue XML chuan Schema HTKK / iTaxViewer / thuedientu.gdt.gov.vn (HSoThueDTu).
Ho tro 3 mau to khai cot loi nam 2026:
- 01/GTGT (maTKhai="842", Thong tu 80/2021/TT-BTC + Phu luc giam thue 8% ND 174/2025/ND-CP)
- 05/KK-TNCN (maTKhai="864", Bieu thue 5 bac & giam tru 15,5tr / 6,2tr nam 2026)
- 03/TNDN (maTKhai="892", Thue suat 15%/17%/20% Luat 67/2025/QH15 & uu dai NQ 198/2025/QH15)
"""

from __future__ import annotations

import argparse
import calendar
import datetime as dt
import json
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any, Dict, Tuple

NS_TK = "http://kekhaithue.gdt.gov.vn/TKhaiThue"
ET.register_namespace("", NS_TK)


def qn(tag: str) -> str:
    return f"{{{NS_TK}}}{tag}"


def sub(parent: ET.Element, tag: str, text: Optional_str = None, attrib: Dict[str, str] | None = None) -> ET.Element:
    el = ET.SubElement(parent, qn(tag), attrib or {})
    if text is not None:
        el.text = str(text)
    return el


Optional_str = str | int | None


def parse_period(period: str, period_type: str) -> Tuple[str, str, str, str]:
    p = period.strip().upper()
    if period_type.upper() == "Y" or p.isdigit():
        y = int(p)
        return "Y", f"{y}", f"01/01/{y}", f"31/12/{y}"
    if p.startswith("Q") or period_type.upper() == "Q":
        m = p.replace("Q", "").split("/")
        q = int(m[0])
        y = int(m[1])
        start_m = (q - 1) * 3 + 1
        end_m = start_m + 2
        last_d = calendar.monthrange(y, end_m)[1]
        return "Q", f"{q}/{y}", f"01/{start_m:02d}/{y}", f"{last_d:02d}/{end_m:02d}/{y}"
    m_num, y_num = [int(x) for x in p.split("/")]
    last_d = calendar.monthrange(y_num, m_num)[1]
    return "M", f"{m_num:02d}/{y_num}", f"01/{m_num:02d}/{y_num}", f"{last_d:02d}/{m_num:02d}/{y_num}"


def build_base_envelope(
    profile: Dict[str, Any],
    ma_tkhai: str,
    ten_tkhai: str,
    kieu_ky: str,
    ky_kkhai: str,
    tu_ngay: str,
    den_ngay: str,
    lan_nop: int = 0,
) -> Tuple[ET.Element, ET.Element]:
    root = ET.Element(qn("HSoThueDTu"))
    hso = sub(root, "HSoKhaiThue", attrib={"id": "ID_1"})
    ttc = sub(hso, "TTinChung")

    dvu = sub(ttc, "TTinDVu")
    sub(dvu, "maDVu", "HTKK")
    sub(dvu, "tenDVu", "HTKK")
    sub(dvu, "pbanDVu", "5.3.0")
    sub(dvu, "ttinNhaCCapDVu", "VBC-VN-CORPORATE-TAX-V2")

    ttk = sub(ttc, "TTinTKhaiThue")
    tk = sub(ttk, "TKhaiThue")
    sub(tk, "maTKhai", ma_tkhai)
    sub(tk, "tenTKhai", ten_tkhai)
    sub(tk, "moTaBMau", "(Ban hanh kem theo Thong tu so 80/2021/TT-BTC)")
    sub(tk, "pbanTKhaiXML", "2.6.0")
    sub(tk, "loaiTKhai", "C" if lan_nop == 0 else "B")
    sub(tk, "soLan", lan_nop)

    ky = sub(tk, "KyKKhaiThue")
    sub(ky, "kieuKy", kieu_ky)
    sub(ky, "kyKKhai", ky_kkhai)
    sub(ky, "kyKKhaiTuNgay", tu_ngay)
    sub(ky, "kyKKhaiDenNgay", den_ngay)
    sub(ky, "kyKKhaiTuThang", tu_ngay[3:])
    sub(ky, "kyKKhaiDenThang", den_ngay[3:])

    sub(tk, "maCQTNoiNop", profile.get("taxAuthorityCode", "10100"))
    sub(tk, "tenCQTNoiNop", profile.get("taxAuthorityName", "Cuc Thue Thanh pho Ha Noi"))
    sub(tk, "ngayLapTKhai", dt.date.today().strftime("%Y-%m-%d"))

    gto = sub(tk, "GiaHan")
    sub(gto, "maLyDoGiaHan", "")
    sub(gto, "lyDoGiaHan", "")
    sub(tk, "nguoiKy", profile.get("legalRepresentative", "DAI DIEN PHAP LUAT"))
    sub(tk, "ngayKy", dt.date.today().strftime("%Y-%m-%d"))
    sub(tk, "nganhNgheKD", profile.get("businessLine", "Cong nghe thong tin"))

    nnt = sub(ttk, "NNT")
    sub(nnt, "mst", profile.get("taxCode", "0100000000"))
    sub(nnt, "tenNNT", profile.get("companyName", "CONG TY TNHH MAU VBC"))
    sub(nnt, "dchiNNT", profile.get("address", "So 10 Pho Mau"))
    sub(nnt, "phuongXa", "")
    sub(nnt, "maHuyenNNT", "")
    sub(nnt, "tenHuyenNNT", profile.get("district", "Quan Cau Giay"))
    sub(nnt, "maTinhNNT", "")
    sub(nnt, "tenTinhNNT", profile.get("province", "Thanh pho Ha Noi"))
    sub(nnt, "dthoaiNNT", profile.get("phone", "0240000000"))
    sub(nnt, "faxNNT", "")
    sub(nnt, "emailNNT", profile.get("email", "ke-toan@example.vn"))

    return root, hso


def build_01_gtgt(
    profile: Dict[str, Any],
    vat_data: Dict[str, Any],
    period: str,
    period_type: str,
) -> ET.Element:
    kieu_ky, ky_kkhai, tu_ngay, den_ngay = parse_period(period, period_type)
    root, hso = build_base_envelope(
        profile,
        ma_tkhai="842",
        ten_tkhai="To khai thue gia tri gia tang (Mau so 01/GTGT)",
        kieu_ky=kieu_ky,
        ky_kkhai=ky_kkhai,
        tu_ngay=tu_ngay,
        den_ngay=den_ngay,
    )
    ind = vat_data["indicators"]
    ct_main = sub(hso, "CTieuTKhaiChinh")
    sub(ct_main, "tinhHinhHoatDong", "1")
    sub(ct_main, "nganhNghe", "01")
    sub(ct_main, "ct21", "1" if str(ind.get("[21]", "")).strip() == "X" else "0")

    mapping = [
        ("ct22", "[22]"),
        ("ct23", "[23]"),
        ("ct24", "[24]"),
        ("ct25", "[25]"),
        ("ct26", "[26]"),
        ("ct27", "[27]"),
        ("ct28", "[28]"),
        ("ct29", "[29]"),
        ("ct30", "[30]"),
        ("ct31", "[31]"),
        ("ct32", "[32]"),
        ("ct33", "[33]"),
        ("ct32a", "[32a]"),
        ("ct34", "[34]"),
        ("ct35", "[35]"),
        ("ct36", "[36]"),
        ("ct37", "[37]"),
        ("ct38", "[38]"),
        ("ct39a", "[39a]"),
        ("ct40a", "[40a]"),
        ("ct40b", "[40b]"),
        ("ct40", "[40]"),
        ("ct41", "[41]"),
        ("ct42", "[42]"),
        ("ct43", "[43]"),
    ]
    for xml_tag, key in mapping:
        sub(ct_main, xml_tag, int(round(float(ind.get(key, 0)))))

    # Phu luc giam thue GTGT 8% theo Nghi dinh 174/2025/ND-CP
    red8 = vat_data.get("reduced8PctSummary", {})
    if int(red8.get("sale8Pretax", 0)) > 0:
        pluc = sub(hso, "PLuc")
        pl174 = sub(pluc, "PL_174_2025_NDCP")
        row = sub(pl174, "HangHoaDichVu", attrib={"id": "ID_1"})
        sub(row, "tenHHDV", "Hang hoa, dich vu ap dung thue suat GTGT 8% theo ND 174/2025/ND-CP")
        sub(row, "giaTriHHDVChuaThue", int(red8["sale8Pretax"]))
        sub(row, "thueSuatTheoQD", "10")
        sub(row, "thueSuatSauGiam", "8")
        sub(row, "thueGTGTDuocGiam", int(red8.get("vatReduced2PctEstimate", 0)))

    return root


def build_05_kk_tncn(
    profile: Dict[str, Any],
    pit_data: Dict[str, Any],
    period: str,
    period_type: str,
) -> ET.Element:
    kieu_ky, ky_kkhai, tu_ngay, den_ngay = parse_period(period, period_type)
    root, hso = build_base_envelope(
        profile,
        ma_tkhai="864",
        ten_tkhai="To khai khau tru thue thu nhap ca nhan (Mau so 05/KK-TNCN)",
        kieu_ky=kieu_ky,
        ky_kkhai=ky_kkhai,
        tu_ngay=tu_ngay,
        den_ngay=den_ngay,
    )
    f05 = pit_data["form05KK"]
    ct_main = sub(hso, "CTieuTKhaiChinh")
    mapping = [
        ("ct16", "[16] Tổng số người lao động"),
        ("ct17", "[17] Cá nhân cư trú có HĐLĐ (>= 3 tháng)"),
        ("ct18", "[18] Tổng số cá nhân đã khấu trừ thuế"),
        ("ct19", "[19] Cá nhân cư trú đã khấu trừ"),
        ("ct20", "[20] Cá nhân không cư trú đã khấu trừ"),
        ("ct21", "[21] Tổng TNCT trả cho cá nhân"),
        ("ct22", "[22] TNCT trả cho cá nhân cư trú"),
        ("ct23", "[23] TNCT trả cho cá nhân không cư trú"),
        ("ct26", "[26] Tổng TNCT thuộc diện phải khấu trừ"),
        ("ct27", "[27] TNCT thuộc diện khấu trừ - Cư trú"),
        ("ct28", "[28] TNCT thuộc diện khấu trừ - Không cư trú"),
        ("ct29", "[29] Tổng số thuế TNCN đã khấu trừ"),
        ("ct30", "[30] Thuế TNCN đã khấu trừ - Cư trú"),
        ("ct31", "[31] Thuế TNCN đã khấu trừ - Không cư trú"),
    ]
    for xml_tag, label in mapping:
        sub(ct_main, xml_tag, int(round(float(f05.get(label, 0)))))
    return root


def build_03_tndn(
    profile: Dict[str, Any],
    cit_data: Dict[str, Any],
    year: str,
) -> ET.Element:
    kieu_ky, ky_kkhai, tu_ngay, den_ngay = parse_period(year, "Y")
    root, hso = build_base_envelope(
        profile,
        ma_tkhai="892",
        ten_tkhai="To khai quyet toan thue thu nhap doanh nghiep (Mau so 03/TNDN)",
        kieu_ky=kieu_ky,
        ky_kkhai=ky_kkhai,
        tu_ngay=tu_ngay,
        den_ngay=den_ngay,
    )
    ct_main = sub(hso, "CTieuTKhaiChinh")
    sub(ct_main, "A1", cit_data["accountingProfitA1"])
    sub(ct_main, "B4", cit_data["nonDeductibleB4"])
    sub(ct_main, "B12", cit_data["taxableIncomeB12"])
    sub(ct_main, "C1", cit_data["taxableIncomeB12"])
    sub(ct_main, "C4", cit_data["assessableIncomeC4"])
    sub(ct_main, "C6", cit_data["assessableIncomeC4"])
    sub(ct_main, "C7", 0)
    sub(ct_main, "C8", cit_data["baseTax"])
    sub(ct_main, "C9", cit_data["exemptReduction"])
    sub(ct_main, "C16", cit_data["finalTax"])
    sub(ct_main, "C17", cit_data["finalTax"])
    sub(ct_main, "E", cit_data["totalQuarterlyPaid"])
    sub(ct_main, "G", cit_data["remainingPayable"])
    sub(ct_main, "H", cit_data["minRequired80"])
    return root


def run_node_json(script_path: Path, args: list[str]) -> Dict[str, Any]:
    proc = subprocess.run(
        ["node", str(script_path), *args, "--format", "json"],
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=True,
    )
    return json.loads(proc.stdout)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Xuat To khai thue XML chuan HTKK / iTaxViewer / eTax (HSoThueDTu)."
    )
    parser.add_argument("--form", required=True, choices=["01/GTGT", "05/KK-TNCN", "03/TNDN"], help="Mau to khai")
    parser.add_argument("--profile", required=True, help="Duong dan file tax-profile.json")
    parser.add_argument("--period", required=True, help="Ky ke khai (VD: Q4/2026, 10/2026, 2026)")
    parser.add_argument("--period-type", default="Q", choices=["M", "Q", "Y"], help="Loai ky: M (thang), Q (quy), Y (nam)")
    parser.add_argument("--invoices", default="", help="File CSV/JSON/ZIP hoac thu muc XML cho 01/GTGT")
    parser.add_argument("--vat-json", default="", help="File JSON ket qua tu vat-reconcile.cjs")
    parser.add_argument("--payroll", default="", help="File CSV/JSON bang luong cho 05/KK-TNCN")
    parser.add_argument("--pit-json", default="", help="File JSON ket qua tu pit-payroll-calc.cjs")
    parser.add_argument("--revenue", type=int, default=0, help="Doanh thu nam (03/TNDN)")
    parser.add_argument("--expenses", type=int, default=0, help="Chi phi ke toan (03/TNDN)")
    parser.add_argument("--non-deductible", type=int, default=0, help="Chi phi loai B4 bo sung (03/TNDN)")
    parser.add_argument("--output", "-o", required=True, help="Duong dan file XML dau ra")
    args = parser.parse_args()

    scripts_dir = Path(__file__).resolve().parent
    profile = json.loads(Path(args.profile).read_text(encoding="utf-8-sig"))

    if args.form == "01/GTGT":
        if args.vat_json:
            vat_data = json.loads(Path(args.vat_json).read_text(encoding="utf-8-sig"))
        elif args.invoices:
            inv_path = Path(args.invoices)
            if inv_path.is_dir() or inv_path.suffix.lower() in (".zip", ".xml"):
                with tempfile.NamedTemporaryFile(suffix=".csv", delete=False) as tf:
                    tmp_csv = Path(tf.name)
                try:
                    subprocess.run(
                        [
                            sys.executable,
                            str(scripts_dir / "gdt_einvoice_ingest.py"),
                            "--input",
                            str(inv_path),
                            "--profile",
                            args.profile,
                            "--out-csv",
                            str(tmp_csv),
                            "--format",
                            "json",
                        ],
                        capture_output=True,
                        text=True,
                        encoding="utf-8",
                        check=True,
                    )
                    vat_data = run_node_json(
                        scripts_dir / "vat-reconcile.cjs",
                        ["--invoices", str(tmp_csv), "--carryover", str(profile.get("vatCarryoverFromPriorPeriod", 0))],
                    )
                finally:
                    tmp_csv.unlink(missing_ok=True)
            else:
                vat_data = run_node_json(
                    scripts_dir / "vat-reconcile.cjs",
                    ["--invoices", str(inv_path), "--carryover", str(profile.get("vatCarryoverFromPriorPeriod", 0))],
                )
        else:
            print("LOI: 01/GTGT can --invoices hoac --vat-json.", file=sys.stderr)
            return 1
        xml_root = build_01_gtgt(profile, vat_data, args.period, args.period_type)

    elif args.form == "05/KK-TNCN":
        if args.pit_json:
            pit_data = json.loads(Path(args.pit_json).read_text(encoding="utf-8-sig"))
        elif args.payroll:
            pit_data = run_node_json(scripts_dir / "pit-payroll-calc.cjs", ["--payroll", args.payroll])
        else:
            print("LOI: 05/KK-TNCN can --payroll hoac --pit-json.", file=sys.stderr)
            return 1
        xml_root = build_05_kk_tncn(profile, pit_data, args.period, args.period_type)

    else:
        b4 = args.non_deductible
        if args.vat_json:
            vat_data = json.loads(Path(args.vat_json).read_text(encoding="utf-8-sig"))
            b4 += int(vat_data.get("cashDisallowedTndnBase", 0))
        q_paid = profile.get("citQuarterPaid", {})
        cit_data = run_node_json(
            scripts_dir / "cit-estimator.cjs",
            [
                "--revenue", str(args.revenue),
                "--expenses", str(args.expenses),
                "--non-deductible", str(b4),
                "--license-date", str(profile.get("licenseIssueDate", "")),
                "--tax-year", str(args.period)[:4],
                "--is-sme", str(profile.get("isSme", False)).lower(),
                "--is-innovation-startup", str(profile.get("isInnovationStartup", False)).lower(),
                "--q1-paid", str(q_paid.get("q1", 0)),
                "--q2-paid", str(q_paid.get("q2", 0)),
                "--q3-paid", str(q_paid.get("q3", 0)),
                "--q4-paid", str(q_paid.get("q4", 0)),
            ],
        )
        xml_root = build_03_tndn(profile, cit_data, args.period)

    ET.indent(xml_root, space="  ")
    out_path = Path(args.output)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    xml_bytes = ET.tostring(xml_root, encoding="utf-8", xml_declaration=True)
    out_path.write_bytes(xml_bytes)

    print(f"DA XUAT TO KHAI XML CHUAN HTKK: {out_path}")
    print(f"- Mau to khai: {args.form} | MST: {profile.get('taxCode')} | Ky: {args.period}")
    print("- Buoc tiep theo: Chay htkk_xml_validator.cjs de kiem dinh, sau do mo iTaxViewer / import HTKK hoac tai len thuedientu.gdt.gov.vn de ky so USB Token / SmartCA.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
