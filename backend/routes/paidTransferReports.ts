import type { Application, RequestHandler } from "express";
import type { Browser } from "puppeteer";
import sharp from "sharp";
import { reportFilename } from "../../src/lib/reportFilenames";
import { PaidBookingError } from "../db/paidRegistration";
import type { AppDatabase, UserRole } from "../db/types";
import type { AuthenticatedRequest } from "../http/requestTypes";

type Dependencies = {
  appDb: Pick<AppDatabase, "listDailyPaidTransfers" | "getEventById" | "readPaidMode" | "getPaidPaymentDisplay" | "readPaidProof">;
  requireRoles: (roles: UserRole[]) => RequestHandler;
  paidSettingsScope: RequestHandler;
  escapeXml: (value: unknown) => string;
  buildEmbeddedTicketFontCss: () => string;
  launchTicketBrowser: () => Promise<{ browser: Browser }>;
  recordAudit: (req: AuthenticatedRequest, action: string, type: string, id: string, metadata: Record<string, unknown>) => Promise<void>;
};

export function registerPaidTransferReportRoutes(app: Application, {
  appDb, requireRoles, paidSettingsScope, escapeXml, buildEmbeddedTicketFontCss, launchTicketBrowser, recordAudit,
}: Dependencies) {
  app.get("/api/events/:eventId/paid-registration/transfer-date-review",
    requireRoles(["owner","admin"]),paidSettingsScope,async(req:AuthenticatedRequest,res)=>{
      try{
        const rows=await appDb.listDailyPaidTransfers(req.eventScope!.eventId,req.auth!.user.organization_id,0,Date.now()+60000,true,true);
        return res.set("Cache-Control","private, no-store").json({rows:rows.filter(row=>row.status==="verified")});
      }catch{return res.status(500).json({error:"transfer_date_review_unavailable"});}
    });
  app.get("/api/events/:eventId/paid-registration/daily-transfer-report",
    requireRoles(["owner", "admin"]), paidSettingsScope, async (req: AuthenticatedRequest, res) => {
      const parseDate = (value: unknown) => {
        if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
        const ms = Date.parse(value + "T00:00:00+07:00");
        return Number.isFinite(ms) && new Date(ms + 7 * 3_600_000).toISOString().slice(0, 10) === value ? ms : NaN;
      };
      const { date, from, to, all } = req.query;
      const fullEvent = all === "1" && date == null && from == null && to == null;
      const first = date ?? from;
      const last = date ?? to;
      const start = fullEvent ? 0 : parseDate(first);
      const end = fullEvent ? 8_640_000_000_000_000 : parseDate(last) + 86_400_000;
      if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start ||
          (all != null && !fullEvent) || (date != null && (from != null || to != null))) {
        return res.status(400).json({ error: "invalid_report_date" });
      }
      const period = fullEvent ? "ทุกวันที่มีรายการโอนของอีเวนต์" : first === last ? String(first) : `${first} ถึง ${last}`;
      const filename = fullEvent ? "all" : first === last ? String(first) : `${first}_to_${last}`;
      const eventId = req.eventScope!.eventId;
      const organizationId = req.auth!.user.organization_id;
      try {
        const transfers = await appDb.listDailyPaidTransfers(eventId, organizationId, start, end,true,fullEvent);
        const event = await appDb.getEventById(eventId);
        const display = (await appDb.readPaidMode(eventId))?.paymentMode === "external_manual"
          ? await appDb.getPaidPaymentDisplay(eventId) : undefined;
        const account = [display?.bank_name, display?.account_name, display?.account_number.replace(/\D/g, "").slice(-4)]
          .filter(Boolean).map(escapeXml).join(" · ");
        const money = new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB" });
        const clock = new Intl.DateTimeFormat("th-TH", { dateStyle: "short", timeStyle: "medium", timeZone: "Asia/Bangkok" });
        const amount = (minor: unknown) => minor == null ? "—" : money.format(Number(minor) / 100);
        const status = (value: unknown) => value === "verified" ? "แอดมินยืนยันแล้ว" :
          value === "exception" ? "รายการต้องตรวจเพิ่มเติม" : "รอตรวจสลิป";
        const verified = transfers.filter((row) => row.status === "verified" && row.observed_transfer_ms!=null);
        const unknown=transfers.filter(row=>row.status==="verified"&&row.observed_transfer_ms==null);
        const undatedEvent=fullEvent?unknown:(await appDb.listDailyPaidTransfers(eventId,organizationId,0,Date.now()+60000,true,true)).filter(row=>row.status==="verified"&&row.observed_transfer_ms==null);

        const sum = (rows: typeof transfers) => rows.reduce((total, row) => total + Number(row.amount_minor ?? 0), 0);
        if(req.query.format==="csv"){
          const csvCell=(value:unknown)=>{let str=String(value??"");if(/^[=+@-]/.test(str))str="'"+str;return '"'+str.replaceAll('"','""')+'"';};
          const dateCell=(ms:unknown)=>ms==null?"":new Date(Number(ms)+7*3600000).toISOString().slice(0,19).replace("T"," ");
          const header=["Booking reference","Attendees","Status","Verified transfer (ICT)","Reported transfer (ICT)","Uploaded (ICT)","Approved (ICT)","Amount THB","Transfer reference"];
          const lines=transfers.map(row=>[row.booking_reference,Array.isArray(row.attendee_names)?row.attendee_names.join(" / "):"",row.status==="verified"?(row.observed_transfer_ms==null?"date_pending":"date_verified"):row.status,dateCell(row.observed_transfer_ms),dateCell(row.claimed_transfer_ms),dateCell(row.submitted_ms),dateCell(row.reviewed_ms),row.amount_minor==null?"":(Number(row.amount_minor)/100).toFixed(2),row.transfer_reference]);
          return res.set("Cache-Control","private, no-store").attachment(reportFilename("Payment-Transfer-Verification",event?.slug||event?.name||"Event","csv",filename)).type("text/csv").send("\uFEFF"+[header,...lines].map(row=>row.map(csvCell).join(",")).join("\r\n"));
        }
        const slips: string[] = [];
        for (const [index, row] of transfers.entries()) {
          let image = "";
          try {
            const proof = await appDb.readPaidProof(eventId, String(row.booking_id), String(row.attempt_id), organizationId);
            if (proof) {
              const thumbnail = await sharp(proof.content).rotate().resize(720, 1000, {
                fit: "inside", withoutEnlargement: true,
              }).jpeg({ quality: 82 }).toBuffer();
              image = `<img alt="สลิปรายการ ${index + 1}" src="data:image/jpeg;base64,${thumbnail.toString("base64")}">`;
            }
          } catch {
            // Retention, decryption or image errors should not hide the transfer record.
          }
          slips.push(image || "<span>ไม่มีภาพสลิป</span>");
        }
        const rows = transfers.map((row, index) => `<tr><td>${index + 1}</td>
          <td>${row.status==="verified"&&row.observed_transfer_ms==null ? "รอยืนยันวันโอน" : row.transfer_ms == null ? "ไม่ระบุเวลาโอน" : escapeXml(clock.format(Number(row.transfer_ms)))}<br>ส่งสลิป ${escapeXml(clock.format(Number(row.submitted_ms)))}</td>
          <td><strong>ผู้ลงทะเบียน</strong>
          ${Array.isArray(row.attendee_names) && row.attendee_names.length
            ? `<ul>${row.attendee_names.map((name) => `<li>${escapeXml(name)}</li>`).join("")}</ul>`
            : "<p>ไม่มีรายชื่อผู้เข้าร่วมที่ยังมีผล</p>"}
          ${escapeXml(row.booking_reference)}
          ${row.transfer_reference ? "<br>อ้างอิง " + escapeXml(row.transfer_reference) : ""}</td>
          <td>${row.status === "verified" && row.amount_minor == null ? "รวมในยอดใบจอง" : escapeXml(amount(row.amount_minor))}</td><td>${status(row.status)}
          ${row.receiver_id ? "<br>" + escapeXml(row.receiver_name) + " · " + escapeXml(String(row.receiver_id).slice(-4)) : ""}</td>
          <td><span class="box"></span></td><td>${slips[index]}</td></tr>`).join("");
        const html = `<!doctype html><html lang="th"><meta charset="utf-8"><style>
          ${buildEmbeddedTicketFontCss()}
          @page { size: A4; margin: 14mm; } body { font: 11px "Noto Sans Thai", sans-serif; color: #182334; }
          h1 { font-size: 21px; margin: 0 0 6px; } p { margin: 5px 0; }
          table { width: 100%; border-collapse: collapse; margin-top: 14px; table-layout: fixed; }
          th,td { padding: 6px; border-bottom: 1px solid #cbd5e1; text-align: left; overflow-wrap: anywhere; }
          th { background: #e9f0f8; } tr { break-inside: avoid; } td { vertical-align: top; } ul { padding-left: 15px; margin: 3px 0 7px; }
          .box { display: inline-block; width: 12px; height: 12px; border: 1px solid #475569; }
          img { display: block; width: 100%; max-height: 215px; object-fit: contain; object-position: top left; }
          </style><h1>รายงานตรวจสอบเงินโอน</h1><p>${escapeXml(event?.name || eventId)}</p>
          <p>ช่วงรายงาน ${period} · สร้างรายงาน ${escapeXml(clock.format(Date.now()))} (เวลาไทย)</p>
          <p>รายงานตามช่วงวันที่ใช้วันโอนที่ยืนยันแล้วเท่านั้น รายการไม่ทราบวันโอนแสดงในรายงานทั้งอีเวนต์แยกจากยอดตามวัน</p><p>ทั้งอีเวนต์มีรายการรอยืนยันวันโอน ${undatedEvent.length} รายการ · ${amount(sum(undatedEvent))} (ไม่จัดเข้าวันใด)</p>
          ${account ? `<p>บัญชีรับเงินที่ตั้งไว้ปัจจุบัน ${account}</p>` : ""}
          <p>ยอดตามสลิป ${amount(sum(transfers))} · ${transfers.length} รายการ</p>
          <p>ยืนยันวันที่โอน ${amount(sum(verified))} · รอยืนยันวันที่ ${amount(sum(unknown))} · รอตรวจหรือมีข้อยกเว้น ${amount(sum(transfers) - sum(verified)-sum(unknown))}</p>
          <p>กรุณาเทียบรายการกับบัญชีรับเงินและติ๊กช่องเมื่อพบยอดเข้า</p>
          ${rows ? `<table><colgroup><col style="width:5%"><col style="width:15%"><col style="width:25%">
          <col style="width:12%"><col style="width:13%"><col style="width:8%"><col style="width:22%"></colgroup>
          <thead><tr><th>#</th><th>เวลา</th><th>ผู้ลงทะเบียน / เลขอ้างอิง</th><th>ยอด</th><th>สถานะ</th><th>พบยอด</th><th>สลิป</th></tr></thead>
          <tbody>${rows}</tbody></table>`
          : "<p>ไม่มีรายการโอนที่มีสลิปในวันที่เลือก</p>"} </html>`;
        const { browser } = await launchTicketBrowser();
        try {
          const page = await browser.newPage();
          await page.setContent(html, { waitUntil: "load" });
          const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
          await recordAudit(req, "paid_registration.daily_transfer_report", "event", eventId, { period, count: transfers.length });
          return res.set("Cache-Control", "private, no-store")
            .attachment(reportFilename("Payment-Transfer-Verification",event?.slug||event?.name||"Event","pdf",filename)).type("application/pdf").send(Buffer.from(pdf));
        } finally {
          await browser.close();
        }
      } catch (error) {
        if (error instanceof PaidBookingError) return res.status(404).json({ error: "event_not_found" });
        return res.status(500).json({ error: "report_unavailable" });
      }
    },
  );
}
