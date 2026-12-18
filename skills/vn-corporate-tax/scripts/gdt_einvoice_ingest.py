#!/usr/bin/env python3
"""
Bo doc & boc tach goi du lieu Hoa don dien tu (.xml / .zip) tai ve tu hoadondientu.gdt.gov.vn
theo chuan Quyet dinh 1450/QD-TCT, 1510/QD-TCT, Nghi dinh 123/2020/ND-CP va Nghi dinh 70/2025/ND-CP.
Ho tro phan loai Mua vao / Ban ra theo MST doanh nghiệp, xu ly vong doi hoa don (Goc, Huy,
Thay the TCHDon=1, Dieu chinh TCHDon=2), kiem tra chu ky so DSCKS va xuat CSV/JSON cho vat-reconcile.cjs.
"""

from __future__ import annotations

import argparse
import csv
import json
import os
import re
import sys
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple


CSV_HEADERS = [
    "type",
    "date",
    "invoice_no",
    "counterparty_tax_code",
    "counterparty_name",
    "tax_rate",
    "pretax_amount",
    "vat_amount",
    "payment_method",
    "deductible_scope",
    "reduced_8pct_eligible",
]


def local_name(tag: str) -> str:
    return tag.split("}", 1)[1] if "}" in tag else tag


def find_first(elem: Optional[ET.Element], path_parts: List[str]) -> Optional[ET.Element]:
    cur = elem
    for part in path_parts:
        if cur is None:
            return None
        nxt = None
        for child in cur:
            if local_name(child.tag) == part:
                nxt = child
                break
        cur = nxt
    return cur


def find_all_children(elem: Optional[ET.Element], name: str) -> List[ET.Element]:
    if elem is None:
        return []
    return [c for c in elem if local_name(c.tag) == name]


def get_text(elem: Optional[ET.Element], path_parts: List[str], default: str = "") -> str:
    target = find_first(elem, path_parts)
    if target is None or target.text is None:
        return default
    return target.text.strip()


def parse_number(raw: str) -> int:
    if not raw:
        return 0
    cleaned = raw.strip().replace(",", "")
    try:
        return int(round(float(cleaned)))
    except ValueError:
        return 0


def normalize_rate(tsuat: str) -> str:
    s = (tsuat or "").strip().upper()
    if s in ("KCT", "KHONG CHIU THUE", "EXEMPT"):
        return "exempt"
    if s in ("KKKNT", "KNT", "NOT_DECLARED"):
        return "not_declared"
    m = re.search(r"(\d+(?:\.\d+)?)", s)
    if m:
        val = float(m.group(1))
        return str(int(val)) if val.is_integer() else str(val)
    return "10"


def map_payment_method(httt: str) -> Tuple[str, Optional[str]]:
    s = (httt or "").strip().upper()
    if s in ("TM", "TIEN MAT", "CASH"):
        return "CASH", None
    if s in ("TM/CK", "TIEN MAT/CHUYEN KHOAN"):
        return "BANK", "Hinh thuc thanh toan TM/CK: can doi chieu chung tu ngan hang neu >= 5.000.000 d."
    return "BANK", None


def normalize_mst(mst: str) -> str:
    return re.sub(r"\s+", "", (mst or "").strip())


def parse_invoice_xml_bytes(xml_bytes: bytes, source_name: str, company_mst: str) -> Dict[str, Any]:
    root = ET.fromstring(xml_bytes)
    dlhdon = find_first(root, ["DLHDon"]) if local_name(root.tag) != "DLHDon" else root
    if dlhdon is None and local_name(root.tag) == "HDon":
        dlhdon = find_first(root, ["DLHDon"])
    if dlhdon is None:
        raise ValueError(f"Khong tim thay the <DLHDon> trong {source_name}")

    ttchung = find_first(dlhdon, ["TTChung"])
    ndhdon = find_first(dlhdon, ["NDHDon"])
    nban = find_first(ndhdon, ["NBan"])
    nmua = find_first(ndhdon, ["NMua"])
    ttoan = find_first(ndhdon, ["TToan"])
    dshhdvu = find_first(ndhdon, ["DSHHDVu"])
    tthdlquan = find_first(ttchung, ["TTHDLQuan"])

    khmshdon = get_text(ttchung, ["KHMSHDon"])
    khhdon = get_text(ttchung, ["KHHDon"])
    shdon = get_text(ttchung, ["SHDon"])
    nlap = get_text(ttchung, ["NLap"])[:10]
    httt = get_text(ttchung, ["HTTToan"], "CK")

    seller_mst = normalize_mst(get_text(nban, ["MST"]))
    seller_name = get_text(nban, ["Ten"])
    buyer_mst = normalize_mst(get_text(nmua, ["MST"]))
    buyer_name = get_text(nmua, ["Ten"])

    comp = normalize_mst(company_mst)
    if comp:
        if seller_mst == comp:
            inv_type = "SALE"
            cp_mst = buyer_mst
            cp_name = buyer_name or "Khach hang le"
        elif buyer_mst == comp:
            inv_type = "PURCHASE"
            cp_mst = seller_mst
            cp_name = seller_name or "Nha cung cap"
        else:
            inv_type = "UNKNOWN"
            cp_mst = seller_mst or buyer_mst
            cp_name = seller_name or buyer_name
    else:
        inv_type = "SALE"
        cp_mst = buyer_mst
        cp_name = buyer_name

    # Doc chi tiet thue suat tu THTTLTSuat/LTSuat hoac DSHHDVu/HHDVu
    thttltsuat = find_first(ttoan, ["THTTLTSuat"])
    ltsuat_nodes = find_all_children(thttltsuat, "LTSuat")

    rate_buckets: List[Dict[str, Any]] = []
    if ltsuat_nodes:
        for node in ltsuat_nodes:
            tsuat = normalize_rate(get_text(node, ["TSuat"]))
            thtien = parse_number(get_text(node, ["ThTien"]))
            tthue = parse_number(get_text(node, ["TThue"]))
            rate_buckets.append({"tax_rate": tsuat, "pretax_amount": thtien, "vat_amount": tthue})
    else:
        hh_nodes = find_all_children(dshhdvu, "HHDVu")
        agg: Dict[str, Dict[str, int]] = {}
        for hh in hh_nodes:
            tsuat = normalize_rate(get_text(hh, ["TSuat"], "10%"))
            thtien = parse_number(get_text(hh, ["ThTien"]))
            tthue_str = get_text(hh, ["TThue"])
            if tthue_str:
                tthue = parse_number(tthue_str)
            elif tsuat in ("0", "5", "8", "10"):
                tthue = int(round(thtien * float(tsuat) / 100.0))
            else:
                tthue = 0
            if tsuat not in agg:
                agg[tsuat] = {"pretax": 0, "vat": 0}
            agg[tsuat]["pretax"] += thtien
            agg[tsuat]["vat"] += tthue
        if agg:
            for r, vals in agg.items():
                rate_buckets.append({"tax_rate": r, "pretax_amount": vals["pretax"], "vat_amount": vals["vat"]})
        else:
            pretax = parse_number(get_text(ttoan, ["TgTCThue"]))
            vat = parse_number(get_text(ttoan, ["TgTThue"]))
            rate_buckets.append({"tax_rate": "10" if vat else "0", "pretax_amount": pretax, "vat_amount": vat})

    tchdon = get_text(tthdlquan, ["TCHDon"])
    ref_khmshdon = get_text(tthdlquan, ["KHMSHDCLQuan"])
    ref_khhdon = get_text(tthdlquan, ["KHHDCLQuan"])
    ref_shdon = get_text(tthdlquan, ["SHDCLQuan"])

    dscks = find_first(root, ["DSCKS"])
    sig_nban = find_first(dscks, ["NBan", "Signature"])
    has_signature = sig_nban is not None

    pay_method, pay_note = map_payment_method(httt)
    total_gross = sum(b["pretax_amount"] + b["vat_amount"] for b in rate_buckets)

    return {
        "source": source_name,
        "key": f"{seller_mst}|{khmshdon}|{khhdon}|{shdon}",
        "type": inv_type,
        "date": nlap,
        "khmshdon": khmshdon,
        "khhdon": khhdon,
        "invoice_no": shdon,
        "seller_mst": seller_mst,
        "buyer_mst": buyer_mst,
        "counterparty_tax_code": cp_mst,
        "counterparty_name": cp_name,
        "payment_method": pay_method,
        "payment_raw": httt,
        "payment_note": pay_note,
        "has_signature": has_signature,
        "tchdon": tchdon,  # "1" = thay the, "2" = dieu chinh, "" = goc
        "ref_key": f"{seller_mst}|{ref_khmshdon}|{ref_khhdon}|{ref_shdon}" if ref_shdon else "",
        "total_gross": total_gross,
        "buckets": rate_buckets,
        "status": "ACTIVE",
    }


def collect_xml_sources(inputs: List[str]) -> List[Tuple[str, bytes]]:
    found: List[Tuple[str, bytes]] = []
    for raw_path in inputs:
        p = Path(raw_path)
        if not p.exists():
            raise FileNotFoundError(f"Khong tim thay duong dan: {raw_path}")
        if p.is_file():
            if p.suffix.lower() == ".zip":
                with zipfile.ZipFile(p, "r") as zf:
                    for info in zf.infolist():
                        if not info.is_dir() and info.filename.lower().endswith(".xml"):
                            found.append((f"{p.name}!/{info.filename}", zf.read(info.filename)))
            elif p.suffix.lower() == ".xml":
                found.append((str(p), p.read_bytes()))
        elif p.is_dir():
            for xml_file in sorted(p.rglob("*.xml")):
                found.append((str(xml_file), xml_file.read_bytes()))
            for zip_file in sorted(p.rglob("*.zip")):
                with zipfile.ZipFile(zip_file, "r") as zf:
                    for info in zf.infolist():
                        if not info.is_dir() and info.filename.lower().endswith(".xml"):
                            found.append((f"{zip_file.name}!/{info.filename}", zf.read(info.filename)))
    return found


def ingest_einvoices(
    inputs: List[str],
    company_mst: str,
    cancelled_nos: Optional[List[str]] = None,
) -> Dict[str, Any]:
    sources = collect_xml_sources(inputs)
    invoices: List[Dict[str, Any]] = []
    parse_errors: List[str] = []

    for name, data in sources:
        try:
            inv = parse_invoice_xml_bytes(data, name, company_mst)
            invoices.append(inv)
        except Exception as exc:
            parse_errors.append(f"{name}: {exc}")

    cancelled_set = {c.strip() for c in (cancelled_nos or []) if c.strip()}
    superseded_keys = {inv["ref_key"] for inv in invoices if inv["tchdon"] == "1" and inv["ref_key"]}

    warnings: List[str] = []
    active_rows: List[Dict[str, Any]] = []

    for inv in invoices:
        if inv["invoice_no"] in cancelled_set:
            inv["status"] = "CANCELLED"
            warnings.append(f"Hoa don so {inv['invoice_no']} ({inv['khhdon']}) da bi danh dau HUY, loai khoi bang ke.")
            continue
        if inv["key"] in superseded_keys:
            inv["status"] = "SUPERSEDED"
            warnings.append(f"Hoa don goc {inv['invoice_no']} ({inv['khhdon']}) da bi thay the, loai khoi bang ke.")
            continue
        if inv["type"] == "UNKNOWN":
            warnings.append(f"Hoa don {inv['invoice_no']} ({inv['source']}) khong khop MST doanh nghiep {company_mst}, bo qua.")
            continue
        if not inv["has_signature"]:
            warnings.append(f"Hoa don {inv['invoice_no']} ({inv['khhdon']}) thieu chu ky so DSCKS/NBan.")
        if inv["payment_note"]:
            warnings.append(f"Hoa don {inv['invoice_no']} ({inv['date']}): {inv['payment_note']}")
        if inv["type"] == "PURCHASE" and inv["payment_method"] == "CASH" and inv["total_gross"] >= 5_000_000:
            warnings.append(
                f"Hoa don mua vao {inv['invoice_no']} ngay {inv['date']} tra tien mat (TM) tong {inv['total_gross']:,} d >= 5.000.000 d: "
                "khong du dieu kien khau tru GTGT va can loai chi phi B4 TNDN."
            )

        for bucket in inv["buckets"]:
            rate = bucket["tax_rate"]
            scope = "exempt" if rate == "exempt" else ("not_declared" if rate == "not_declared" else "taxable")
            active_rows.append(
                {
                    "type": inv["type"],
                    "date": inv["date"],
                    "invoice_no": inv["invoice_no"],
                    "counterparty_tax_code": inv["counterparty_tax_code"],
                    "counterparty_name": inv["counterparty_name"],
                    "tax_rate": rate,
                    "pretax_amount": bucket["pretax_amount"],
                    "vat_amount": bucket["vat_amount"],
                    "payment_method": inv["payment_method"],
                    "deductible_scope": scope,
                    "reduced_8pct_eligible": "true" if rate == "8" else "false",
                }
            )

    return {
        "company_mst": company_mst,
        "xml_files_scanned": len(sources),
        "invoices_parsed": len(invoices),
        "active_rows_count": len(active_rows),
        "cancelled_or_superseded": sum(1 for i in invoices if i["status"] in ("CANCELLED", "SUPERSEDED")),
        "parse_errors": parse_errors,
        "warnings": warnings,
        "invoices": invoices,
        "rows": active_rows,
    }


def write_csv(rows: List[Dict[str, Any]], out_csv: Path) -> None:
    out_csv.parent.mkdir(parents=True, exist_ok=True)
    with out_csv.open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=CSV_HEADERS)
        writer.writeheader()
        for r in rows:
            writer.writerow({k: r.get(k, "") for k in CSV_HEADERS})


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Doc & boc tach goi ZIP/XML Hoa don dien tu tu hoadondientu.gdt.gov.vn sang CSV/JSON cho vat-reconcile.cjs."
    )
    parser.add_argument("--input", "-i", nargs="+", required=True, help="Thu muc XML, file .xml hoac goi .zip tai tu GDT")
    parser.add_argument("--company-mst", default="", help="Ma so thue doanh nghiep de phan loai Mua vao / Ban ra")
    parser.add_argument("--profile", default="", help="Duong dan file tax-profile.json (doc MST tu truong taxCode)")
    parser.add_argument("--cancelled-list", default="", help="Danh sach so hoa don huy phan tach bang dau phay")
    parser.add_argument("--out-csv", default="", help="Xuat file CSV chuan cho vat-reconcile.cjs")
    parser.add_argument("--out-json", default="", help="Xuat file JSON mang dong hoa don cho vat-reconcile.cjs")
    parser.add_argument("--format", choices=["md", "json"], default="md", help="Dinh dang bao cao ra stdout")
    args = parser.parse_args()

    company_mst = args.company_mst.strip()
    if not company_mst and args.profile:
        prof = json.loads(Path(args.profile).read_text(encoding="utf-8"))
        company_mst = str(prof.get("taxCode", "")).strip()
    if not company_mst:
        print("LOI: Vui long truyen --company-mst hoac --profile chua taxCode.", file=sys.stderr)
        return 1

    cancelled = [x.strip() for x in args.cancelled_list.split(",") if x.strip()]
    result = ingest_einvoices(args.input, company_mst, cancelled)

    if args.out_csv:
        write_csv(result["rows"], Path(args.out_csv))
    if args.out_json:
        out_p = Path(args.out_json)
        out_p.parent.mkdir(parents=True, exist_ok=True)
        out_p.write_text(json.dumps(result["rows"], ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    if args.format == "json":
        print(json.dumps(result, ensure_ascii=False, indent=2))
    else:
        print("# KET QUA BOC TACH HOA DON DIEN TU GDT (XML / ZIP)")
        print(f"- **MST Doanh nghiep:** `{company_mst}`")
        print(f"- **So file XML da quet:** {result['xml_files_scanned']}")
        print(f"- **So hoa don hop le dua vao bang ke:** {result['active_rows_count']} dong (loai huy/thay the: {result['cancelled_or_superseded']})")
        if args.out_csv:
            print(f"- **Da xuat CSV chuan:** `{args.out_csv}`")
        if args.out_json:
            print(f"- **Da xuat JSON chuan:** `{args.out_json}`")
        if result["warnings"]:
            print("\n## Canh bao nghiep vu")
            for w in result["warnings"]:
                print(f"- {w}")
        if result["parse_errors"]:
            print("\n## Loi doc file XML")
            for e in result["parse_errors"]:
                print(f"- {e}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
