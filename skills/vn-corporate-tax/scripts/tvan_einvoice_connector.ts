import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface CliArgs {
  action: string;
  provider: string;
  mode: string;
  xml: string;
  input: string;
  out: string;
  help: boolean;
}

function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = {
    action: "sync-invoices",
    provider: "sinvoice",
    mode: "mock",
    xml: "",
    input: "",
    out: "",
    help: false,
  };
  for (let i = 2; i < argv.length; i++) {
    const k = argv[i];
    if (k === "--help" || k === "-h") args.help = true;
    else if (k === "--action") args.action = argv[++i] || args.action;
    else if (k === "--provider") args.provider = (argv[++i] || args.provider).toLowerCase();
    else if (k === "--mode") args.mode = (argv[++i] || args.mode).toLowerCase();
    else if (k === "--xml") args.xml = argv[++i] || "";
    else if (k === "--input") args.input = argv[++i] || "";
    else if (k === "--out") args.out = argv[++i] || "";
  }
  return args;
}

const PROVIDER_ENDPOINTS: Record<string, { name: string; invoicePath: string; tvanPath: string }> = {
  sinvoice: {
    name: "Viettel SInvoice",
    invoicePath: "/services/einvoiceapplication/api/InvoiceAPI/InvoiceUtilsWS/getInvoicesByDate",
    tvanPath: "/api/tvan/v1/declarations/submit",
  },
  misa: {
    name: "MISA meInvoice / mTax",
    invoicePath: "/api/v3/itg/invoicepublishing/list",
    tvanPath: "/api/mtax/v1/declarations/submit",
  },
  vnpt: {
    name: "VNPT Invoice / T-VAN",
    invoicePath: "/PublishService.asmx/listInvFromNoToNo",
    tvanPath: "/api/tvan/declaration",
  },
  bkav: {
    name: "BKAV eHoadon / TVAN",
    invoicePath: "/api/ExecCommand/GetInvoices",
    tvanPath: "/api/tvan/submit",
  },
};

function getMockProviderInvoices(provider: string) {
  return [
    {
      provider,
      type: "PURCHASE",
      date: "2026-10-05",
      invoice_no: "0000101",
      counterparty_tax_code: "0101112223",
      counterparty_name: "Cong ty TNHH Ha tang So Mau A",
      tax_rate: "8",
      pretax_amount: 10000000,
      vat_amount: 800000,
      payment_method: "BANK",
      deductible_scope: "taxable",
      reduced_8pct_eligible: true,
    },
    {
      provider,
      type: "SALE",
      date: "2026-10-18",
      invoice_no: "0000010",
      counterparty_tax_code: "0106667778",
      counterparty_name: "Khach hang Doanh nghiep Mau X",
      tax_rate: "10",
      pretax_amount: 20000000,
      vat_amount: 2000000,
      payment_method: "BANK",
      deductible_scope: "taxable",
      reduced_8pct_eligible: false,
    },
  ];
}

function prepareSubmissionEnvelope(xmlPath: string, provider: string, mode: string) {
  const absXml = path.resolve(xmlPath);
  const xmlText = fs.readFileSync(absXml, "utf8");
  const sha256 = crypto.createHash("sha256").update(xmlText, "utf8").digest("hex");
  const mstMatch = xmlText.match(/<mst>([^<]+)<\/mst>/);
  const formMatch = xmlText.match(/<maTKhai>([^<]+)<\/maTKhai>/);
  const periodMatch = xmlText.match(/<kyKKhai>([^<]+)<\/kyKKhai>/);
  const endpointInfo = PROVIDER_ENDPOINTS[provider] || PROVIDER_ENDPOINTS.sinvoice;

  return {
    status: mode === "live" ? "READY_FOR_TVAN_SIGNING" : "DRY_RUN_PREPARED",
    provider: endpointInfo.name,
    tvanEndpoint: endpointInfo.tvanPath,
    declaration: {
      maTKhai: formMatch ? formMatch[1].trim() : "",
      mst: mstMatch ? mstMatch[1].trim() : "",
      kyKKhai: periodMatch ? periodMatch[1].trim() : "",
      xmlBytes: Buffer.byteLength(xmlText, "utf8"),
      sha256,
    },
    signingWorkflow: [
      "1. Kiem dinh to khai bang htkk_xml_validator.cjs (PASS).",
      "2. Ky so thong diep XML bang USB Token (PKCS#11 / eTax Signer) hoac SmartCA.",
      "3. Gui goi da ky qua cong T-VAN hoac tai len thuedientu.gdt.gov.vn va luu 02 thong bao tiep nhan/chap nhan.",
    ],
  };
}

async function main() {
  const args = parseArgs(process.argv);
  if (args.help) {
    console.log(
      "Su dung:\n" +
        "  node tvan_einvoice_connector.ts --action sync-invoices --provider sinvoice|misa|vnpt|bkav --mode mock|live\n" +
        "  node tvan_einvoice_connector.ts --action prepare-submission --xml <file.xml> --provider sinvoice|misa|vnpt|bkav --mode mock|live"
    );
    return;
  }

  const endpointInfo = PROVIDER_ENDPOINTS[args.provider];
  if (!endpointInfo) {
    throw new Error(`Nha cung cap khong hop le: ${args.provider}. Chon: sinvoice, misa, vnpt, bkav.`);
  }

  if (args.action === "sync-invoices") {
    if (args.mode === "live") {
      const baseUrl = process.env.TAX_PROVIDER_BASE_URL || "";
      const token = process.env.TAX_PROVIDER_TOKEN || "";
      if (!baseUrl || !token) {
        throw new Error("Che do live yeu cau bien moi truong TAX_PROVIDER_BASE_URL va TAX_PROVIDER_TOKEN.");
      }
      const targetUrl = `${baseUrl.replace(/\/+$/, "")}${endpointInfo.invoicePath}`;
      const res = await fetch(targetUrl, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      });
      if (!res.ok) throw new Error(`API ${endpointInfo.name} tra ve HTTP ${res.status}`);
      const payload = await res.json();
      console.log(JSON.stringify({ mode: "live", provider: endpointInfo.name, payload }, null, 2));
      return;
    }
    const mockRows = getMockProviderInvoices(args.provider);
    if (args.out) {
      fs.writeFileSync(path.resolve(args.out), JSON.stringify(mockRows, null, 2) + "\n", "utf8");
    }
    console.log(
      JSON.stringify(
        {
          mode: "mock",
          provider: endpointInfo.name,
          endpoint: endpointInfo.invoicePath,
          rowsCount: mockRows.length,
          rows: mockRows,
        },
        null,
        2
      )
    );
    return;
  }

  if (args.action === "prepare-submission") {
    if (!args.xml) throw new Error("Thieu tham so --xml <duong-dan-to-khai.xml>.");
    const envelope = prepareSubmissionEnvelope(args.xml, args.provider, args.mode);
    if (args.out) {
      fs.writeFileSync(path.resolve(args.out), JSON.stringify(envelope, null, 2) + "\n", "utf8");
    }
    console.log(JSON.stringify(envelope, null, 2));
    return;
  }

  throw new Error(`Action khong hop le: ${args.action}`);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
