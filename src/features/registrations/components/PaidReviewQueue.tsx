import { startWorkspacePolling } from "../../../lib/workspacePolling";
import type { PaidSlipScan } from "../../../../backend/db/paidRegistration";
import { thaiTransferTime,thaiTransferInput } from "../../../../backend/paidSlipFields";
import { AttendeePhoneEditor } from "../../../components/AttendeePhoneEditor";
import { PaidTransferReportExport } from "../../reports/components/PaidTransferReportExport";
import { RegistrationSectionHeader } from "./RegistrationSectionHeader";
import { BookingPaymentDeadline } from "./BookingPaymentDeadline";
import { getRosterStatus, PaymentBalanceTag, RegistrationStatusTag } from "./RegistrationStatusTag";
import { PaidBookingOperations, type BookingEditRequest } from "./PaidBookingOperations";
import { PaidProofForm } from "../../../components/PaidProofForm";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, FileCheck, FileClock, FileMinus, FileX, Flag, FlagOff, Send, Search, SlidersHorizontal, UploadCloud, XCircle, Maximize2, ZoomIn, ZoomOut, X } from "lucide-react";

type Review = {
  booking_id: string;
  attempt_id: string | null;
  booking_reference: string;
  event_id: string;
  event_name: string;
  customer_id: string;
  customer_first_name: string;
  customer_last_name: string;
  customer_email: string;
  customer_phone: string;
  booking_created_ms: number;
  created_ms: number | null;
  due_ms: number;
  version: number;
  total_minor: number;
  attendee_count: number;
  attendees: { id: string; name: string; category_label: string; unit_minor: number; price_flagged?: boolean; phone?: string }[];
  claimed_minor: number | null;
  proof_id: string | null;
  balance_due_minor: number;
  surplus_minor?: number;
  verified_cash_minor?: number;
  coupon_code?: string | null;
  coupon_discount_minor?: number | null;
  booking_state: string;
  cash_confirmed: boolean;
  amount_mismatch?:boolean; payment_warning?:boolean;
  previous_proofs: { attempt_id: string; status: string; observed_minor: number | null; claimed_minor: number | null; supporting?: boolean; observed_transfer_ms?:number|null; claimed_transfer_ms?:number|null }[];
  proofs: { attempt_id: string; proof_id: string; claimed_minor: number | null; matching_proofs: number; claimed_transfer_ms?:number|null; scan?: PaidSlipScan | null }[];
  claimed_transfer_ms: number | null;
  claimed_reference: string | null;
  claimed_payer_name?: string | null;
  payment_mode: "promptpay" | "external_manual";
  receiver_name: string | null;
  receiver_last_four: string;
  matching_proofs: number;
  payment_state: string;
  reason: string | null;
};
type ApiFetch = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

function scannedSlipTotal(amounts: (number | null | undefined)[]) {
  if (!amounts.length || !amounts.every(amount => amount != null)) return null;
  return amounts.reduce((total, amount) => total + amount, 0);
}

const inputClass = "mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2";
const toolbarControl = "registration-admin-control";

function BookingContact({ review, name, language, apiFetch, onOpenCustomer }: {
  review: Review; name: string; language: "th" | "en"; apiFetch: ApiFetch; onOpenCustomer?: (id: string) => void;
}) {
  const t = (th: string, en: string) => language === "th" ? th : en;
  const [compose, setCompose] = useState<"contact" | "balance" | null>(null);
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState("");
  const command = useRef<{ body: string; key: string } | undefined>(undefined);
  const email = review.customer_email?.trim();
  const phone = review.customer_phone?.trim();
  const dial = phone?.replace(/[^+0-9]/g, "");
  const surplus = review.surplus_minor ?? 0;
  const due = review.balance_due_minor;
  const money = (minor: number) => new Intl.NumberFormat(language === "th" ? "th-TH" : "en-GB",
    { style: "currency", currency: "THB" }).format(minor / 100);
  const balanceSubject = t("แจ้งยอดชำระใบจอง", "Booking payment update") + ` · ${review.event_name}`;
  const balanceMessage = [
    t("เลขอ้างอิงใบจอง", "Booking reference") + ` ${review.booking_reference}`,
    t("ยอดตามใบจอง", "Booking total") + ` ${money(review.total_minor)}`,
    t("ยอดรับที่ตรวจสอบแล้ว", "Verified payments received") + ` ${money(review.verified_cash_minor ?? 0)}`,
    surplus > 0
      ? t(`มียอดชำระเกินรอจัดการ ${money(surplus)} ผู้จัดงานจะแจ้งขั้นตอนคืนเงินให้ทราบ`, `Your outstanding overpayment is ${money(surplus)}. The organizer will confirm the refund arrangements.`)
      : t(`ยอดคงเหลือที่ต้องชำระ ${money(due)} หากส่งสลิปแล้ว กรุณารอผู้จัดงานตรวจสอบก่อนโอนเพิ่ม`, `Your outstanding balance is ${money(due)}. If you have already submitted a slip, please wait for review before paying again.`),
  ].join("\n");
  const copy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setStatus(t(`คัดลอก${label}แล้ว`, `Copied ${label}`));
    } catch {
      setStatus(t("คัดลอกไม่สำเร็จ ลากเลือกข้อความเพื่อคัดลอกได้", "Could not copy. Select the text to copy it."));
    }
  };
  const fields = [
    { label: t("ชื่อเจ้าของบัญชี", "Account owner"), value: name, href: undefined },
    { label: t("อีเมล", "email"), value: email, href: email && `mailto:${encodeURIComponent(email).replace("%40", "@")}` },
    { label: t("เบอร์โทร", "phone"), value: phone, href: dial && /^\+?\d+$/.test(dial) ? `tel:${dial}` : undefined },
  ];
  return <section className="space-y-2 rounded-md border border-slate-200 px-2.5 py-2">
    <p className="font-semibold">{t("ข้อมูลติดต่อเจ้าของบัญชี / ผู้จองแทน", "Account owner / booker contact")}</p>
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2 gap-y-1 text-sm">
      {fields.filter(field => field.value).map(({ label, value, href }) => <div key={label} className="contents">
        <dt>{label}</dt>
        <dd className="flex min-w-0 flex-wrap items-center gap-x-2">
          {href ? <a className="chat-selectable break-all font-medium text-blue-700 underline" href={href}>{value}</a>
            : <span className="chat-selectable break-words">{value}</span>}
          <button type="button" className={toolbarControl} aria-label={t(`คัดลอก${label}`, `Copy ${label}`)}
            onClick={() => void copy(value!, label)}>{t("คัดลอก", "Copy")}</button>
        </dd>
      </div>)}
      <dt>{t("รหัสบัญชี", "Account ID")}</dt><dd className="chat-selectable break-all text-xs">{review.customer_id}</dd>
    </dl>
    <div className="flex flex-wrap gap-2">
      {email && <button type="button" className={toolbarControl} aria-expanded={!!compose} disabled={sending}
        onClick={() => { setCompose(open => open ? null : "contact"); setStatus(""); }}>{compose ? t("ปิดร่างอีเมล", "Close email draft") : t("เขียนอีเมลใน Jad108", "Write email in Jad108")}</button>}
      {email && (surplus > 0 || due > 0) && <button type="button" className={toolbarControl} disabled={sending || compose === "balance"}
        onClick={() => { setCompose("balance"); setStatus(""); }}>{t("แจ้งยอดทางอีเมล", "Email payment update")}</button>}
      {onOpenCustomer && <button type="button" className={toolbarControl} onClick={() => onOpenCustomer(review.customer_id)}>{t("เปิดบัญชีลูกค้า", "View customer account")}</button>}
    </div>
    {compose && <form key={compose} className="grid gap-2" onSubmit={async event => {
      event.preventDefault();
      if (sending) return;
      const data = new FormData(event.currentTarget);
      setSending(true);
      setStatus("");
      try {
        const path = `/api/events/${encodeURIComponent(review.event_id)}/paid-registration/bookings/by-reference/${encodeURIComponent(review.booking_reference)}/contact-email`;
        const body = JSON.stringify({ subject: data.get("subject"), message: data.get("message"), expected_email: email });
        if (command.current?.body !== body) command.current = { body, key: crypto.randomUUID() };
        const response = await apiFetch(path, { method: "POST",
          headers: { "Content-Type": "application/json", "Idempotency-Key": command.current.key }, body });
        if (!response.ok) {
          const result = await response.json().catch(() => ({}));
          if (result.error === "customer_email_changed") {
            setStatus(t("อีเมลผู้จองเปลี่ยนแล้ว กรุณารีเฟรชและตรวจผู้รับ", "The booker email has changed. Refresh and verify the recipient."));
            return;
          }
          throw new Error("Send failed");
        }
        setCompose(null);
        command.current = undefined;
        setStatus(t("ส่งอีเมลแล้ว", "Email sent"));
      } catch {
        setStatus(t("ยืนยันการส่งไม่ได้ กรุณาตรวจสถานะก่อนลองใหม่ หรือเปิดแอปอีเมลจากลิงก์ด้านบน", "Could not confirm delivery. Check before retrying or use the email link above."));
      } finally {
        setSending(false);
      }
    }}>
      <p>{t("ถึง", "To")} <span className="chat-selectable break-all">{email}</span></p>
      <label className="grid gap-1">{t("หัวข้อ", "Subject")}<input required maxLength={180} name="subject" defaultValue={compose === "balance" ? balanceSubject.slice(0, 180) : ""} className="rounded border p-2" /></label>
      <label className="grid gap-1">{t("ข้อความ", "Message")}<textarea required maxLength={4000} name="message" defaultValue={compose === "balance" ? balanceMessage : ""} rows={5} className="rounded border p-2" /></label>
      <button disabled={sending} className={toolbarControl + " registration-admin-control-primary justify-self-start"}>{sending ? t("กำลังส่ง…", "Sending…") : t("ส่งอีเมล", "Send email")}</button>
    </form>}
    <p role="status">{status}</p>
  </section>;
}

function SlipImage({url,label,language}:{url:string;label:string;language:"th"|"en"}){
 const t=(th:string,en:string)=>language==="th"?th:en;
 const dialog=useRef<HTMLDialogElement>(null);
 const [zoom,setZoom]=useState(1);
 const [failed,setFailed]=useState(false);
 return <div className="paid-slip-preview">
  <button type="button" className="paid-slip-image-button" onClick={()=>{setZoom(1);dialog.current?.showModal();}} aria-label={t("ขยายภาพสลิป","Enlarge slip")}>
    {!failed?<img src={url} alt={label} loading="lazy" onError={()=>setFailed(true)}/>:<span>{t("โหลดภาพไม่สำเร็จ","Image unavailable")}</span>}
  </button>
  <div className="flex flex-wrap items-center justify-between gap-2 p-2">
   <button type="button" className="registration-admin-control" onClick={()=>{setZoom(1);dialog.current?.showModal();}}><Maximize2 size={16}/>{t("ขยายเต็มหน้าจอ","Full screen")}</button>
   <a href={url} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-blue-700 underline">{t("เปิดภาพต้นฉบับ","Original image")}</a>
  </div>
  <dialog ref={dialog} className="paid-slip-dialog" onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close();}}>
   <div className="paid-slip-dialog-inner">
    <div className="paid-slip-dialog-toolbar"><strong>{label}</strong><div className="flex flex-wrap items-center gap-2">
      <button type="button" className="registration-admin-control" aria-label={t("ย่อภาพ","Zoom out")} onClick={()=>setZoom(z=>Math.max(1,z-.25))} disabled={zoom<=1}><ZoomOut size={18}/></button>
      <button type="button" className="registration-admin-control" onClick={()=>setZoom(1)}>{Math.round(zoom*100)}%</button>
      <button type="button" className="registration-admin-control" aria-label={t("ขยายภาพ","Zoom in")} onClick={()=>setZoom(z=>Math.min(4,z+.25))} disabled={zoom>=4}><ZoomIn size={18}/></button>
      <button type="button" className="registration-admin-control" onClick={()=>dialog.current?.close()} autoFocus><X size={18}/>{t("ปิด","Close")}</button>
    </div></div>
    <div className="paid-slip-dialog-scroll"><img src={url} alt={label} loading="lazy" style={{width:zoom===1?"auto":(zoom*100)+"%",maxWidth:zoom===1?"100%":"none",maxHeight:zoom===1?"calc(100dvh - 100px)":"none"}}/></div>
   </div>
  </dialog>
 </div>;
}

function CorrectSlipAmount({attemptId,amount,version,path,apiFetch,language,onUpdated,verified=false}:{attemptId:string;amount:number|null;version:number;path:string;apiFetch:ApiFetch;language:"th"|"en";onUpdated:()=>void;verified?:boolean}){
 const t=(th:string,en:string)=>language==="th"?th:en;
 const [value,setValue]=useState(amount==null?"":(amount/100).toFixed(2));
 const [reason,setReason]=useState("");const [busy,setBusy]=useState(false);const [error,setError]=useState("");
 const command=useRef<{body:string;key:string}|undefined>(undefined);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy||!reason.trim()||!/^\d+(?:\.\d{1,2})?$/.test(value))return;
  const minor=Math.round(Number(value)*100);if(!Number.isSafeInteger(minor)||minor<=0)return;
  if(!window.confirm(t("ยืนยันยอดเงินจริงตามภาพสลิปและรายการเงินเข้าธนาคาร?","Confirm actual transfer amount against the slip and bank records?")))return;
  const body=JSON.stringify({action:"correct_slip_amount",attempt_id:attemptId,version,slip_amount_minor:minor,reason});
  if(command.current?.body!==body)command.current={body,key:crypto.randomUUID()};
  setBusy(true);setError("");
  try{const res=await apiFetch(path+"/manage",{method:"POST",headers:{"Content-Type":"application/json","Idempotency-Key":command.current.key},body});const result=await res.json();if(!res.ok)throw Error(result.error);onUpdated();}
  catch(e){const code=(e as Error).message;setError(code==="amount_exceeds_total"?t("ยอดเกินยอดใบจอง กรุณาตรวจการจัดสรรเงินก่อน","Amount exceeds the booking total; check allocation first."):code==="multiple_verified_payments"?t("มีหลายสลิปที่อนุมัติร่วมกัน ต้องตรวจการจัดสรรก่อน","Combined payments require separate allocation review."):t("บันทึกไม่สำเร็จ กรุณาโหลดข้อมูลและตรวจสถานะอีกครั้ง","Could not save. Refresh and verify booking status."));}
  finally{setBusy(false);}
 }
 return <details className="mt-2 rounded-lg border border-slate-300 p-2"><summary className="cursor-pointer font-semibold text-blue-700">{t("แก้ยอดเงินในสลิป","Correct slip amount")}</summary><form className="mt-2 space-y-2" onSubmit={submit}>
 <p className="text-xs">{verified?t("แก้ยอดรับเงินจริงที่อนุมัติแล้ว โดยคงภาพสลิปและ QR เดิม","Correct recorded verified cash while preserving the slip image and QR passes."):t("แก้ยอดที่อ่านจากสลิป ก่อนอนุมัติ","Correct the recorded slip amount before approval.")}</p>
 <label className="block">{t("ยอดเงินจริง (บาท)","Actual amount (THB)")}<input className={inputClass} type="number" min="0.01" step="0.01" required value={value} onChange={e=>setValue(e.target.value)}/></label>
 <label className="block">{t("เหตุผลที่แก้ไข","Correction reason")}<textarea className={inputClass} required maxLength={1000} value={reason} onChange={e=>setReason(e.target.value)}/></label>
 <button type="submit" disabled={busy||!reason.trim()} className="registration-admin-control registration-admin-control-primary">{t("บันทึกยอดสลิปที่ถูกต้อง","Save corrected slip amount")}</button>{error&&<p role="alert" className="text-rose-700">{error}</p>}</form></details>;
}

function RevokeSlip({attemptId,version,path,apiFetch,language,onUpdated}:{attemptId:string;version:number;path:string;apiFetch:ApiFetch;language:"th"|"en";onUpdated:()=>void}) {
  const t=(th:string,en:string)=>language==="th"?th:en;
  const [open,setOpen]=useState(false);const [busy,setBusy]=useState(false);const [error,setError]=useState("");
  const [reason,setReason]=useState("");const [minutes,setMinutes]=useState(1440);
  const command=useRef<{body:string;key:string}|null>(null);
  async function submit(){
    if(busy||!reason.trim()||!Number.isInteger(minutes)||minutes<5||minutes>43200)return;
    if(!window.confirm(t("ยกเลิกการอนุมัติ ลบภาพสลิปผิด และเพิกถอน QR เดิม? ไม่มีการโอนเงินคืน","Revoke approval, remove the incorrect slip image and revoke existing QR passes? No money will be refunded.")))return;
    setBusy(true);setError("");
    const body=JSON.stringify({action:"revoke_slip",attempt_id:attemptId,version,reason,hold_minutes:minutes});
    if(command.current?.body!==body)command.current={body,key:crypto.randomUUID()};
    try{
      const response=await apiFetch(path+"/manage",{method:"POST",headers:{"Content-Type":"application/json","Idempotency-Key":command.current!.key},body});
      const result=await response.json();if(!response.ok)throw Error(result.error);
      setOpen(false);onUpdated();
    }catch(e){
      const code=(e as Error).message;
      setError(code==="already_checked_in"?t("มีผู้เช็กอินแล้ว ไม่สามารถยกเลิกได้","An attendee has checked in; reversal is blocked."):code==="multiple_verified_payments"?t("ใบจองมีหลายยอดที่อนุมัติแล้ว ต้องตรวจสอบแยกรายการก่อน","Multiple verified payments exist; review them separately before reversal."):code==="version_conflict"?t("ข้อมูลเปลี่ยนแล้ว กรุณาโหลดใหม่","Booking changed. Reload and retry."):t("ยกเลิกไม่สำเร็จ กรุณาตรวจสอบสถานะล่าสุด","Reversal failed. Check current booking status."));
    }finally{setBusy(false);}
  }
  return <div className="mt-1"><button type="button" className="registration-admin-control text-rose-700" disabled={busy} onClick={()=>setOpen(!open)}><XCircle size={14}/>{t("ยกเลิกอนุมัติและลบสลิปผิด","Revoke approval & remove slip")}</button>{open&&<div className="mt-2 space-y-2 rounded-lg border border-rose-300 p-3">
    <p className="text-xs">{t("คืนสถานะรอชำระเงิน (หรือรอตรวจหากมีสลิปอื่น) และคงรายชื่อเดิม ไม่คืนเงินอัตโนมัติ","Return to unpaid (or pending review if other slips remain), retain attendees, and do not issue a refund.")}</p>
    <label className="block text-xs">{t("เหตุผล","Reason")}<textarea className={inputClass} rows={2} maxLength={1000} value={reason} disabled={busy} onChange={e=>setReason(e.target.value)}/></label>
    <label className="block text-xs">{t("เปิดเวลาชำระใหม่อย่างน้อย (นาที)","Minimum renewed payment window (minutes)")}<input className={inputClass} type="number" min={5} max={43200} value={minutes} disabled={busy} onChange={e=>setMinutes(Number(e.target.value))}/></label>
    <button type="button" className="registration-admin-control text-rose-700" disabled={busy||!reason.trim()||minutes<5||minutes>43200} onClick={()=>void submit()}>{t("ยืนยันยกเลิกอนุมัติ","Confirm reversal")}</button>
    {error&&<p role="alert" className="text-sm text-rose-700">{error}</p>}
  </div>}</div>;
}

function SlipStatus({ review, language }: { review: Review; language: "th" | "en" }) {
  const hasPendingSlip = review.proofs.length > 0;
  const hasVerifiedSlip = review.previous_proofs.some(proof=>proof.status==="verified");
  const rejectedOnly = review.previous_proofs.length>0&&review.previous_proofs.every(proof=>proof.status==="rejected");
  const [Icon,tone,th,en] = hasPendingSlip ? [FileClock,"pending","รอตรวจสลิป","Review slip"]
    : hasVerifiedSlip ? [FileCheck,"verified","ตรวจสลิปแล้ว","Slip verified"]
    : rejectedOnly ? [FileX,"rejected","สลิปถูกปฏิเสธ","Slip rejected"]
    : [FileMinus,"missing","ไม่มีสลิป","No slip"];
  const label=language==="th"?th:en;
  return <span className="registration-slip-state" data-slip-tone={tone}><Icon size={14}/>{label}</span>;
}

type DateReviewRow={booking_id:string;booking_reference:string;booking_version:number;attempt_id:string;submitted_ms:number;observed_transfer_ms:number|null;claimed_transfer_ms:number|null;amount_minor:number|null;attendee_names:string[]};
type DateScan={transferAt:string|null;amountMinor:number|null};
const dateClock=new Intl.DateTimeFormat("th-TH",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Bangkok"});
const showDate=(ms:number|null|undefined)=>ms==null?"—":dateClock.format(Number(ms));
async function scanStoredDate(apiFetch:ApiFetch,path:string,attempt:string):Promise<DateScan>{
  const response=await apiFetch(path+"/proofs/"+encodeURIComponent(attempt)+"/analysis",{method:"POST"});
  if(!response.ok)throw Error(response.status===429?"rate_limit":"scan_failed");
  return response.json();
}
function SlipDateReconciliation({prefix,apiFetch,language}:{prefix:string;apiFetch:ApiFetch;language:"th"|"en"}){
  const t=(th:string,en:string)=>language==="th"?th:en;
  const [rows,setRows]=useState<DateReviewRow[]>([]);
  const [scans,setScans]=useState<Record<string,DateScan|null>>({});
  const [selected,setSelected]=useState<string[]>([]);
  const [busy,setBusy]=useState(false);
  const [loaded,setLoaded]=useState(false);
  const [error,setError]=useState("");
  const [progress,setProgress]=useState("");
  const [onlyIssues,setOnlyIssues]=useState(true);
  const [expanded,setExpanded]=useState("");
  const [manual,setManual]=useState("");
  const stop=useRef(false);
  useEffect(()=>()=>{stop.current=true;},[]);
  const path=(row:DateReviewRow)=>prefix+"/bookings/"+encodeURIComponent(row.booking_id);
  async function fetchRows(){
    const r=await apiFetch(prefix+"/transfer-date-review");if(!r.ok)throw Error("load_failed");
    const data=await r.json();const list=data.rows as DateReviewRow[];setRows(list);setLoaded(true);return list;
  }
  async function scan(batch?:DateReviewRow[],restart=false){
    if(busy)return;
    stop.current=false;setBusy(true);setError("");setExpanded("");
    try{
      const list=batch??await fetchRows();
      const known=restart?{}:scans;
      if(restart){setScans({});setSelected([]);}
      const work=list.filter(row=>batch||!(row.attempt_id in known));
      let failed=0;
      for(let i=0;i<work.length&&!stop.current;i++){
        const row=work[i];setProgress(t("กำลังสแกน","Scanning")+" "+(i+1)+"/"+work.length);
        try{
          const value=await scanStoredDate(apiFetch,path(row),row.attempt_id);
          setScans(old=>({...old,[row.attempt_id]:value}));
          const ms=value.transferAt?thaiTransferTime(value.transferAt):NaN;
          const safe=Number.isFinite(ms)&&ms<=Date.now()&&row.amount_minor!=null&&Number(row.amount_minor)===value.amountMinor&&Number(row.observed_transfer_ms??0)!==ms;
          setSelected(old=>safe?[...new Set([...old,row.attempt_id])]:old.filter(id=>id!==row.attempt_id));
        }catch(e){
          if((e as Error).message==="rate_limit"){setError(t("ถึงขีดจำกัด AI กดสแกนต่อเมื่อพร้อม","AI rate limit reached. Resume later."));break;}
          failed++;setScans(old=>({...old,[row.attempt_id]:null}));setSelected(old=>old.filter(id=>id!==row.attempt_id));
        }
      }
      if(failed)setError(t("บางภาพอ่านไม่สำเร็จ: ","Some slips could not be read: ")+failed);
    }catch{setError(t("โหลดรายการไม่สำเร็จ","Could not load slips"));}
    finally{setBusy(false);setProgress("");}
  }
  const scanMs=(row:DateReviewRow)=>{const value=scans[row.attempt_id]?.transferAt;return value?thaiTransferTime(value):null;};
  const validDate=(row:DateReviewRow)=>{const ms=scanMs(row);return ms!=null&&Number.isFinite(ms)&&ms<=Date.now();};
  const amountMatches=(row:DateReviewRow)=>row.amount_minor!=null&&Number(row.amount_minor)===scans[row.attempt_id]?.amountMinor;
  const eligible=(row:DateReviewRow)=>validDate(row)&&amountMatches(row)&&Number(row.observed_transfer_ms??0)!==scanMs(row);
  const matched=(row:DateReviewRow)=>validDate(row)&&amountMatches(row)&&Number(row.observed_transfer_ms??0)===scanMs(row);
  const scanned=rows.filter(row=>row.attempt_id in scans);
  const issues=scanned.filter(row=>!matched(row));
  const choices=rows.filter(eligible);
  const selectedRows=choices.filter(row=>selected.includes(row.attempt_id));
  async function saveMany(items:{row:DateReviewRow;ms:number}[]){
    if(busy||!items.length)return;
    if(!window.confirm(t("ยืนยันแก้วันที่โอน ","Confirm transfer date corrections for ")+items.length+t(" รายการ โดยไม่เปลี่ยนยอดเงิน?"," slips without changing amounts?")))return;
    setBusy(true);setError("");let failed=0;
    const versions=new Map(rows.map(row=>[row.booking_id,Number(row.booking_version)]));
    const blocked=new Set<string>();
    try{
      for(let i=0;i<items.length;i++){
        const {row,ms}=items[i];setProgress(t("กำลังบันทึก","Saving")+" "+(i+1)+"/"+items.length);
        if(blocked.has(row.booking_id)){failed++;continue;}
        try{
          const r=await apiFetch(path(row)+"/manage",{method:"POST",headers:{"Content-Type":"application/json","Idempotency-Key":crypto.randomUUID()},body:JSON.stringify({action:"correct_slip_date",version:versions.get(row.booking_id),attempt_id:row.attempt_id,slip_transfer_ms:ms,reason:"Transfer date checked against original slip"})});
          const result=await r.json();if(!r.ok)throw Error(result.error);
          versions.set(row.booking_id,Number(result.version));
          setRows(old=>old.map(item=>item.booking_id===row.booking_id?{...item,booking_version:result.version,...(item.attempt_id===row.attempt_id?{observed_transfer_ms:ms}:{})}:item));
          setSelected(old=>old.filter(id=>id!==row.attempt_id));
        }catch{failed++;blocked.add(row.booking_id);}
      }
      if(failed)setError(t("บันทึกไม่สำเร็จบางรายการ กรุณาสแกนใหม่หลังโหลดข้อมูลล่าสุด: ","Some corrections failed. Reload by rescanning: ")+failed);
      setExpanded("");window.dispatchEvent(new Event("meetrix:paid-booking-updated"));
    }finally{setBusy(false);setProgress("");}
  }
  function save(row:DateReviewRow,value:string){
    const ms=thaiTransferTime(value);if(!Number.isFinite(ms)||ms>Date.now()){setError(t("วันเวลาไม่ถูกต้อง","Invalid transfer date"));return;}
    void saveMany([{row,ms}]);
  }
  return <div className="space-y-2 text-sm">
    <p>{t("สแกนภาพสลิปทั้งหมดอัตโนมัติ เปรียบเทียบวันที่และยอดเงิน แล้วตรวจเฉพาะข้อผิดปกติ","Automatically scan all stored slips, compare dates and amounts, and review only exceptions.")}</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" className={toolbarControl+" registration-admin-control-primary"} disabled={busy} onClick={()=>void scan(undefined,true)}>{t("สแกนสลิปทั้งหมด","Scan all slips")}</button>
      {busy&&<button type="button" className={toolbarControl} onClick={()=>{stop.current=true;}}>{t("หยุดสแกน","Stop scanning")}</button>}
      {loaded&&scanned.length<rows.length&&<button type="button" className={toolbarControl} disabled={busy} onClick={()=>void scan()}>{t("สแกนต่อ","Resume scan")}</button>}
    </div>
    {loaded&&<><progress className="w-full" value={scanned.length} max={Math.max(1,rows.length)} aria-label={t("ความคืบหน้า","Scan progress")}/>
      <p>{t("ทั้งหมด","Total")} {rows.length} · {t("สแกนแล้ว","Scanned")} {scanned.length} · {t("ตรงกัน","Matched")} {scanned.filter(matched).length} · {t("ต้องตรวจ","Needs review")} {issues.length}</p>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1"><input type="checkbox" checked={onlyIssues} onChange={e=>setOnlyIssues(e.target.checked)}/>{t("เฉพาะรายการต้องตรวจ","Issues only")}</label>
        <button type="button" className={toolbarControl} disabled={busy||!choices.length} onClick={()=>setSelected(choices.map(r=>r.attempt_id))}>{t("เลือกวันที่ที่แก้ได้ทั้งหมด","Select all correctable dates")} ({choices.length})</button>
        <button type="button" className={toolbarControl} disabled={busy||!selected.length} onClick={()=>setSelected([])}>{t("ไม่เลือกทั้งหมด","Clear selection")}</button>
        <button type="button" className={toolbarControl+" registration-admin-control-primary"} disabled={busy||!selectedRows.length} onClick={()=>void saveMany(selectedRows.map(row=>({row,ms:scanMs(row)!})))}>{t("ยืนยันแก้วันที่ที่เลือก","Confirm selected corrections")} ({selectedRows.length})</button>
      </div></>}
    {progress&&<p role="status">{progress}</p>}{error&&<p role="alert" className="text-red-700">{error}</p>}
    {(onlyIssues?issues:rows).map(row=><div key={row.attempt_id} className="rounded-lg border border-slate-200 p-2 space-y-1">
      <div className="flex flex-wrap items-center justify-between gap-2"><label className="flex items-center gap-2"><input type="checkbox" disabled={busy||!eligible(row)} checked={eligible(row)&&selected.includes(row.attempt_id)} onChange={e=>setSelected(old=>e.target.checked?[...new Set([...old,row.attempt_id])]:old.filter(id=>id!==row.attempt_id))}/><strong>{row.attendee_names.join(" · ")||row.booking_reference}</strong></label>
      <button type="button" className={toolbarControl} disabled={busy} onClick={()=>{setExpanded(expanded===row.attempt_id?"":row.attempt_id);setManual(scans[row.attempt_id]?.transferAt||(row.claimed_transfer_ms?thaiTransferInput(Number(row.claimed_transfer_ms)):""));}}>{t("ตรวจภาพ / แก้วันที่","Review / correct date")}</button></div>
      <p>{t("วันที่บันทึก","Recorded")}: {showDate(row.observed_transfer_ms)} · {t("อัปโหลด","Uploaded")}: {showDate(row.submitted_ms)} · {t("ยอด","Amount")}: {row.amount_minor==null?"—":(Number(row.amount_minor)/100).toFixed(2)}</p>
      <p>{t("AI อ่าน","AI read")}: {row.attempt_id in scans?(validDate(row)?showDate(scanMs(row)):t("อ่านไม่สำเร็จ","Unreadable")):t("ยังไม่ได้สแกน","Not scanned")} · {scans[row.attempt_id]?.amountMinor!=null?(scans[row.attempt_id]!.amountMinor!/100).toFixed(2):"—"}</p>
      {row.attempt_id in scans&&<p className={matched(row)?"text-emerald-700":"text-amber-700"}>{matched(row)?t("ตรงกัน","Matched"):eligible(row)?t("วันที่ต่างกัน / ยังไม่ยืนยัน","Date differs / unverified"):t("ยอดไม่ตรงหรืออ่านไม่ชัด — ตรวจด้วยตนเอง","Amount mismatch or unreadable — manual review")}</p>}
      {expanded===row.attempt_id&&<><SlipImage url={path(row)+"/proofs/"+encodeURIComponent(row.attempt_id)} label={t("สลิปเดิม","Original slip")} language={language}/>
      <button type="button" className={toolbarControl} disabled={busy} onClick={()=>void scan([row])}>{t("สแกนใหม่","Rescan")}</button>
      {validDate(row)&&<button type="button" className={toolbarControl+" registration-admin-control-primary"} disabled={busy} onClick={()=>save(row,scans[row.attempt_id].transferAt!)}>{t("ยืนยันวันที่ AI อ่าน","Confirm AI date")}</button>}
      <label className="block">{t("แก้ด้วยตนเองเมื่ออ่านผิด (เวลาไทย)","Manual correction if unreadable (Thailand time)")}<input type="datetime-local" step="1" className={inputClass} value={manual} onChange={e=>setManual(e.target.value)}/></label>
      <button type="button" className={toolbarControl} disabled={busy||!manual} onClick={()=>save(row,manual)}>{t("ยืนยันวันที่ที่แก้","Confirm corrected date")}</button></>}
    </div>)}
  </div>;
}

function ReviewForm({ review, path, apiFetch, onUpdated, language, active }: {
  review: Review; path: string; apiFetch: ApiFetch; onUpdated: () => void; active: boolean; language: "th" | "en";
}) {
  const t = (th: string, en: string) => language === "th" ? th : en;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<[string, string] | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [showReject, setShowReject] = useState(false);
  const [showException, setShowException] = useState(false);
  const command = useRef<{ body: string; key: string } | undefined>(undefined);
  const [selectedAttempt, setSelectedAttempt] = useState(review.attempt_id);
  const hasDuplicates = review.proofs.some(proof => proof.matching_proofs > 0);
  const [manualDates, setManualDates] = useState<Record<string, string>>({});
  const [datesConfirmed, setDatesConfirmed] = useState(false);
  const [scans, setScans] = useState<Record<string, PaidSlipScan>>({});
  const [retry, setRetry] = useState<{ id: string }>();
  const fetchRef = useRef(apiFetch);
  fetchRef.current = apiFetch;
  const unresolved = review.proofs.filter(proof => !proof.scan || proof.scan.status === "running" || proof.scan.status === "queued")
    .map(proof => proof.attempt_id).join(",");

  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    const ids = unresolved ? unresolved.split(",") : [];
    if (retry && !ids.includes(retry.id)) ids.push(retry.id);
    const failed: PaidSlipScan = { status: "failed", amountMinor: null, transferMs: null, payerName: null };
    async function scan(id: string) {
      const endpoint = path + "/proofs/" + encodeURIComponent(id) + "/auto-analysis";
      try {
        for (let attempt = 0; attempt < 25 && !controller.signal.aborted; attempt++) {
          const response = await fetchRef.current(endpoint + (attempt === 0 && retry?.id === id ? "?retry=1" : ""), {
            method: "POST", signal: controller.signal,
          });
          if (!response.ok) break;
          const data = await response.json() as PaidSlipScan;
          if (controller.signal.aborted) return;
          setScans(current => ({ ...current, [id]: data }));
          if (data.status === "done" || data.status === "failed") return;
          await new Promise(resolve => setTimeout(resolve, 4000));
        }
      } catch {
        // Keep manual review available if automatic scan or network access fails.
      }
      if (!controller.signal.aborted) setScans(current => ({ ...current, [id]: failed }));
    }
    for (const id of ids) void scan(id);
    return () => controller.abort();
  }, [active, unresolved, path, retry]);

  const scanFor = (proof: Review["proofs"][number]) => {
    if (proof.scan?.status === "done" && proof.scan.amountMinor != null && proof.scan.transferMs != null) return proof.scan;
    return scans[proof.attempt_id] ?? proof.scan;
  };
  const transferDate = (proof: Review["proofs"][number]) => {
    const scannedMs = scanFor(proof)?.transferMs;
    return manualDates[proof.attempt_id] ?? (scannedMs ? thaiTransferInput(scannedMs)
      : proof.claimed_transfer_ms ? thaiTransferInput(Number(proof.claimed_transfer_ms)) : "");
  };
  const scanning = review.proofs.some(proof => {
    const scan = scanFor(proof);
    return !scan || scan.status === "running" || scan.status === "queued";
  });
  const allDates = review.proofs.every(proof => {
    const ms = thaiTransferTime(transferDate(proof));
    return Number.isFinite(ms) && ms <= Date.now();
  });
  const canApprove = !!review.attempt_id && review.proofs.length > 0 && !hasDuplicates && allDates && datesConfirmed && !scanning;
  const [received, setReceived] = useState("");
  const requiresReceived = review.booking_state === "verification_pending" && review.proofs.length === 1;
  const receivedMinor = Math.round(Number(received) * 100);
  const validReceived = !requiresReceived || (Number.isSafeInteger(receivedMinor) &&
    receivedMinor >= review.total_minor && receivedMinor <= 2_147_483_647);
  const scannedTotal = scannedSlipTotal(review.proofs.map(proof => scanFor(proof)?.amountMinor));
  const reported = review.proofs.every(proof => proof.claimed_minor != null)
    ? review.proofs.reduce((total, proof) => total + (proof.claimed_minor ?? 0), 0) : null;
  const money = new Intl.NumberFormat(language === "th" ? "th-TH" : "en-GB", { style: "currency", currency: "THB" });

  async function submit(decision:"approve"|"reject"|"flag") {
    if (busy || (decision === "approve" && (!canApprove || !validReceived))) return;
    setError(null);
    const reason = decision === "approve" ? "Verified transfer against bank records"
      : rejectReason.trim() || (decision === "reject" ? "Proof rejected by organizer" : "Proof flagged for follow-up");
    const body = JSON.stringify({ decision, attempt_id: decision === "approve" ? review.attempt_id : selectedAttempt, version: review.version, reason,...(decision==="approve"?{verified_transfer_dates:Object.fromEntries(review.proofs.map(p=>[p.attempt_id,thaiTransferTime(transferDate(p))])),confirm_early_transfer:true,
      ...(requiresReceived ? { verified_amount_minor: receivedMinor } : {}) }: {}) });
    if(command.current?.body!==body)command.current={body,key:crypto.randomUUID()};
    setBusy(true);
    try {
      const response=await apiFetch(path+"/review",{
        method:"POST",body,headers:{"Content-Type":"application/json","Idempotency-Key":command.current.key},
      });
      const result=await response.json().catch(()=>({}));
      if(!response.ok) {
        const messages:Record<string,[string,string]>={
          duplicate_reference_or_proof:["พบสลิปหรือเลขอ้างอิงซ้ำ กรุณาตรวจสอบก่อนอนุมัติ", "A duplicate slip or bank reference was found. Check before approving."],
          version_conflict:["รายการถูกแก้ไขแล้ว กรุณาโหลดคิวใหม่", "This booking has changed. Refresh the queue."],
        };
        setError(messages[result.error] ?? ["บันทึกผลไม่สำเร็จ กรุณาลองใหม่", "Could not save the decision. Try again."]);
        return;
      }
      onUpdated();
    } catch {
      setError(["ติดต่อระบบไม่สำเร็จ กรุณาลองใหม่", "Could not reach the server. Try again."]);
    } finally {setBusy(false);}
  }

  const supporting = review.booking_state === "confirmed" && review.balance_due_minor === 0;
  const due = review.balance_due_minor || review.total_minor;
  return <div className="space-y-2 text-sm">
    {review.attempt_id && <div className="space-y-2">
      {!supporting && scannedTotal != null && <p role="status" className={scannedTotal === due
        ? "rounded-lg bg-emerald-50 p-3 font-semibold text-emerald-900" : "rounded-lg bg-amber-50 p-3 font-semibold text-amber-900"}>
        {t("ยอดจากสลิป", "Read from slips")} {money.format(scannedTotal / 100)} · {t("ยอดที่ต้องชำระ", "Amount due")} {money.format(due / 100)} · {scannedTotal === due ? t("ยอดตรง", "Match") : t("ยอดไม่ตรง", "Mismatch")}
      </p>}
      {!supporting && scannedTotal == null && reported != null && reported !== due && <p className="rounded-lg bg-amber-50 p-3 font-semibold text-amber-900">
        {t("ยอดที่แจ้งต่างจากยอดจอง กรุณาเทียบกับยอดในภาพสลิป", "The reported amount differs from the booking total. Check the slip image.")}
      </p>}
      {hasDuplicates && <p className="rounded-lg bg-rose-50 p-3 font-semibold text-rose-800">
        {t("พบภาพสลิปซ้ำกับรายการอื่น — ไม่ควรอนุมัติโดยไม่ตรวจสอบ", "This slip matches another booking. Check the duplicate before approving.")}
      </p>}
      <p className="text-xs font-medium text-slate-600">
        {supporting ? t("แนบไว้เป็นหลักฐานประกอบใบจอง", "Keep this slip as supporting evidence.") : t("กดอนุมัติเมื่อท่านตรวจสอบเงินเข้าบัญชีธนาคารแล้วเท่านั้น", "Confirm the deposit in the bank account before approving.")}
      </p>
      <div className="space-y-2 rounded-lg border border-slate-200 p-2">
        <strong>{t("ยืนยันวันโอนจริงตามสลิป (เวลาไทย)","Verify actual transfer date (Thailand time)")}</strong>
        {review.proofs.map((proof, index) => {
          const scan = scanFor(proof);
          const reading = !scan || scan.status === "queued" || scan.status === "running";
          const incomplete = !reading && (scan.amountMinor == null || scan.transferMs == null);
          return <div key={proof.attempt_id} className="space-y-1">
            <label className="block">{t("สลิป", "Slip")} {index + 1}
              <input type="datetime-local" step="1" className={inputClass} value={transferDate(proof)}
                onChange={event => {
                  setDatesConfirmed(false);
                  setManualDates(current => ({ ...current, [proof.attempt_id]: event.target.value }));
                }} />
            </label>
            {reading && <p role="status" className="text-xs text-slate-600">{t("กำลังอ่านยอดและเวลาโอนจากสลิป…", "Reading amount and transfer time from the slip…")}</p>}
            {!reading && scan.amountMinor != null && <p className="text-xs">{t("ยอดที่อ่านได้", "Amount read")} {money.format(scan.amountMinor / 100)}</p>}
            {!reading && scan.transferMs != null && <p className="text-xs text-slate-600">{t("เวลาในภาพสลิป", "Time on the slip")} {showDate(scan.transferMs)} {t("(เวลาไทย)", "(Thailand time)")}</p>}
            {!reading && scan.payerName && <p className="text-xs text-slate-600">{t("ชื่อผู้โอนที่อ่านได้", "Payer name read")} {scan.payerName}</p>}
            {incomplete && <div className="flex flex-wrap items-center gap-2 text-xs text-amber-800">
              {t("อ่านข้อมูลได้ไม่ครบ ตรวจจากภาพหรือสแกนใหม่ได้", "Some fields could not be read. Check the image or retry.")}
              <button type="button" disabled={busy || scanning} className={toolbarControl} onClick={() => {
                setDatesConfirmed(false);
                setScans(current => ({ ...current, [proof.attempt_id]: { ...scan, status: "running" } }));
                setRetry({ id: proof.attempt_id });
              }}>{t("สแกนใหม่", "Retry scan")}</button>
            </div>}
          </div>;
        })}
        {review.proofs.some(proof => thaiTransferTime(transferDate(proof)) < review.booking_created_ms) &&
          <p className="font-semibold text-amber-700">{t("มีรายการโอนก่อนวันจอง โปรดตรวจสอบภาพและบัญชีธนาคาร","Transfer predates booking. Check slip and bank records.")}</p>}
        {requiresReceived && <label className="block">
          {t("ยอดเงินที่เข้าบัญชีจริง (บาท)", "Actual amount received (THB)")}
          <input type="number" step="0.01" min={review.total_minor / 100} max="21474836.47" value={received}
            onChange={event => { setReceived(event.target.value); setDatesConfirmed(false); }} className={inputClass} />
          {received && receivedMinor < review.total_minor && <span className="block text-amber-700">{t("ยอดยังไม่ครบ ให้ส่งตรวจสอบเพิ่มเติม", "The payment is short. Flag for follow-up.")}</span>}
          {validReceived && receivedMinor > review.total_minor && <span className="block font-semibold">{t("เงินส่วนเกินรอจัดการ", "Surplus awaiting settlement")} {money.format((receivedMinor - review.total_minor) / 100)}</span>}
        </label>}
        <label className="flex gap-2"><input type="checkbox" checked={datesConfirmed} disabled={!allDates||scanning} onChange={e=>setDatesConfirmed(e.target.checked)}/>{t("ตรวจสอบยอดและวันที่โอนจริงจากภาพและบัญชีแล้ว","I verified amounts and actual transfer dates against slip and bank records")}</label>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" onClick={() => void submit("approve")} disabled={!canApprove || !validReceived || busy}
          className="registration-admin-control registration-admin-control-primary">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> {busy ? t("กำลังบันทึก…", "Saving…") : supporting ? t("รับเป็นหลักฐานเพิ่ม", "Accept supporting evidence") : review.proofs.length > 1 ? t("อนุมัติสลิปทั้งหมด", "Approve all slips") : t("อนุมัติ", "Approve")}
        </button>
        <button type="button" aria-expanded={showReject} onClick={()=>{setShowReject(v=>!v);setShowException(false);}}
          className="registration-admin-control">
          <XCircle className="h-4 w-4" aria-hidden="true" /> {t("ปฏิเสธสลิป", "Reject slip")}
        </button>
        <button type="button" aria-expanded={showException} onClick={()=>{setShowException(v=>!v);setShowReject(false);}}
          className="registration-admin-control">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" /> {t("ส่งตรวจสอบเพิ่มเติม", "Flag for follow-up")}
        </button>
      </div>
      {(showReject||showException)&&<div className="space-y-2 rounded-lg bg-slate-50 p-3">
        {review.proofs.length > 1 && <label className="block">{t("เลือกสลิป", "Choose slip")}
          <select className={inputClass} value={selectedAttempt ?? ""} onChange={event => setSelectedAttempt(event.target.value)}>
            {review.proofs.map((proof, index) => <option key={proof.attempt_id} value={proof.attempt_id}>
              {t(`สลิปใบที่ ${index + 1}`, `Slip ${index + 1}`)}
            </option>)}
          </select>
        </label>}
        <label className="block">{t("หมายเหตุให้ผู้ดูแล (ถ้ามี)", "Note for staff (optional)")}
          <input className={inputClass} maxLength={1000} value={rejectReason}
            onChange={e=>setRejectReason(e.target.value)} />
        </label>
        <button type="button" disabled={busy}
          onClick={()=>void submit(showReject?"reject":"flag")}
          className="registration-admin-control registration-admin-control-primary">
          {showReject ? t("ยืนยันการปฏิเสธ", "Confirm rejection") : t("ยืนยันส่งตรวจสอบ", "Confirm flag")}
        </button>
      </div>}
    </div>}
    {error&&<p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{t(...error)}</p>}
  </div>;
}

function ApplySupportingSlip({ attemptId, claimedMinor, balance, version, path, apiFetch, language, onUpdated }: {
  attemptId: string; claimedMinor: number | null; balance: number; version: number; path: string;
  apiFetch: ApiFetch; language: "th" | "en"; onUpdated: () => void;
}) {
  const t = (th: string, en: string) => language === "th" ? th : en;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const command = useRef<{ body: string; key: string } | undefined>(undefined);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const amountMinor = Math.round(Number(new FormData(event.currentTarget).get("amount")) * 100);
    if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0 || amountMinor > balance) return;
    const body = JSON.stringify({ decision: "apply_supporting", attempt_id: attemptId, version, balance_amount_minor: amountMinor,
      reason: "Confirmed transfer in bank records and applied it to the balance" });
    if (command.current?.body !== body) command.current = { body, key: crypto.randomUUID() };
    setBusy(true);
    setError("");
    try {
      const response = await apiFetch(path + "/review", {
        method: "POST", body, headers: { "Content-Type": "application/json", "Idempotency-Key": command.current.key },
      });
      if (response.ok) {
        onUpdated();
        return;
      }
      const result = await response.json().catch(() => ({}));
      setError(result.error === "version_conflict"
        ? t("ใบจองมีการเปลี่ยนแปลง กรุณากดโหลดใหม่", "The booking changed. Refresh and try again.")
        : t("อนุมัติสลิปนี้ไม่ได้ กรุณาโหลดใบจองใหม่เพื่อตรวจยอดค้างและสถานะสลิป", "Could not apply this slip. Refresh to check its status and the current balance."));
    } catch {
      setError(t("ติดต่อระบบไม่สำเร็จ กรุณาลองใหม่", "Could not reach the server. Try again."));
    } finally {
      setBusy(false);
    }
  }

  return <details className="mt-1 rounded-md border border-slate-200 p-2">
    <summary className="cursor-pointer font-semibold text-blue-700">
      {t("อนุมัติสลิปนี้เข้ายอดค้าง", "Approve this slip toward the balance")}
    </summary>
    <form onSubmit={submit} className="mt-2 space-y-2">
      <label className="block max-w-64">{t("ยอดที่ตรวจแล้ว (บาท)", "Verified transfer amount (THB)")}
        <input className={inputClass} type="number" name="amount" min="0.01" max={balance / 100} step="0.01" required
          defaultValue={claimedMinor != null && claimedMinor > 0 && claimedMinor <= balance ? claimedMinor / 100 : undefined} />
      </label>
      <p className="text-xs text-slate-600">
        {t("ตรวจว่ายอดเงินเข้าบัญชีแล้วก่อนกดอนุมัติ", "Confirm this transfer in the bank account before approving.")}
      </p>
      <button type="submit" disabled={busy} className={`${toolbarControl} registration-admin-control-primary`}>
        {busy ? t("กำลังบันทึก…", "Saving…") : t("ยืนยันการอนุมัติ", "Confirm approval")}
      </button>
      {error && <p role="alert" className="text-rose-800">{error}</p>}
    </form>
  </details>;
}

export function PaidReviewQueue({ language, eventId, apiFetch, onOpenCustomer, focusBookingReference, focusBookingEditor, onFocusConsumed, summary, summaryError, onSummaryRefresh }: {
  eventId: string; apiFetch: ApiFetch; onOpenCustomer?:(customerId:string)=>void;
  focusBookingReference?:string;
  focusBookingEditor?: boolean;
  onFocusConsumed: () => void;
  summary?: Record<string, unknown> | null;
  summaryError: boolean;
  onSummaryRefresh: () => void;
  language: "th" | "en";
}) {
  const [open, setOpen] = useState(false);
  const [openReviewIds, setOpenReviewIds] = useState<Set<string>>(() => new Set());
  const [elapsedDeadlines, setElapsedDeadlines] = useState<Record<string, number>>({});
  const [rows, setRows] = useState<Review[]>();
  const [loadedReference, setLoadedReference] = useState("");
  const [loadFailed, setLoadFailed] = useState(false);
  const [offset, setOffset] = useState(0);
  const [uploadedBooking, setUploadedBooking] = useState("");
  const [reference, setReference] = useState("");
  const [focusedReference, setFocusedReference] = useState("");
  const [referenceDraft, setReferenceDraft] = useState("");
  const [next, setNext] = useState<number | null>(null);
  const [sort, setSort] = useState<"asc" | "desc">("desc");
  const [toolsOpen, setToolsOpen] = useState(false);
  const [tool, setTool] = useState<"download" | "dashboard" | "dates" | null>(null);
  const [refresh, setRefresh] = useState(0);
  const toolsId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const scrollToBooking = useRef(false);
  const [editingBooking, setEditingBooking] = useState("");
  const [editRequest, setEditRequest] = useState<{ reference: string; request: BookingEditRequest }>();
  const [flagBusy, setFlagBusy] = useState("");
  const [flagError, setFlagError] = useState<{ reference: string; text: string }>();
  const t = (th: string, en: string) => language === "th" ? th : en;
  const locale = language === "th" ? "th-TH" : "en-GB";
  const money = new Intl.NumberFormat(locale, { style: "currency", currency: "THB" });
  const dateTime = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok",
  });
  const bookingLabel = t("เลขอ้างอิงใบจอง", "Booking reference");
  useEffect(()=>{
    if(focusBookingReference === undefined)return;
    setOpen(true);
    setReference(focusBookingReference);
    setFocusedReference(focusBookingReference);
    setReferenceDraft("");
    setOffset(0);
    setToolsOpen(false);
    setEditingBooking(focusBookingEditor ? focusBookingReference : "");
    setEditRequest(undefined);
    scrollToBooking.current = true;
    onFocusConsumed();
  },[focusBookingReference,focusBookingEditor,eventId]);
  const fetchRef = useRef(apiFetch);
  fetchRef.current = apiFetch;
  const prefix = `/api/events/${encodeURIComponent(eventId)}/paid-registration`;

  // Poll the event's own summary even while this section is collapsed, independently of notification settings.
  const [liveSummary,setLiveSummary]=useState<{eventId:string;pending:number;warnings:number}|null>(null);
  const [summaryUnavailable,setSummaryUnavailable]=useState(false);
  useEffect(()=>{
    const controller = new AbortController();
    const stop = startWorkspacePolling(async () => {
      try {
        const response = await fetchRef.current(prefix + "/summary", {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!response.ok) throw new Error("Summary unavailable");
        const result = await response.json();
        const data = result.summary ?? result;
        if (controller.signal.aborted) return;
        setLiveSummary({
          eventId,
          pending: Number(data.pending_review_bookings ?? 0),
          warnings: Number(data.warning_bookings ?? 0),
        });
        setSummaryUnavailable(false);
      } catch {
        if (!controller.signal.aborted) setSummaryUnavailable(true);
      }
    }, 15_000);
    window.addEventListener("focus", stop.refresh);
    window.addEventListener("meetrix:paid-booking-updated", stop.refresh);
    return () => {
      controller.abort();
      stop();
      window.removeEventListener("focus", stop.refresh);
      window.removeEventListener("meetrix:paid-booking-updated", stop.refresh);
    };
  }, [prefix, eventId]);
  const localSummary=liveSummary?.eventId===eventId?liveSummary:null;
  const pendingCount=localSummary?.pending??Number(summary?.pending_review_bookings??0);
  const warningCount=localSummary?.warnings??Number(summary?.warning_bookings??0);

  function showFullQueue() {
    setRows(undefined);
    setReference("");
    setFocusedReference("");
    setReferenceDraft("");
    setOffset(0);
    setEditingBooking("");
    setEditRequest(undefined);
    onFocusConsumed();
    setRefresh((value) => value + 1);
  }

  function refreshAfterUpdate(bookingReference: string) {
    if (focusedReference === bookingReference) {
      showFullQueue();
    } else {
      setRefresh((value) => value + 1);
    }
    window.dispatchEvent(new Event("meetrix:paid-booking-updated"));
  }

  function openEditor(bookingReference: string, request: BookingEditRequest) {
    setEditingBooking(bookingReference);
    setEditRequest({ reference: bookingReference, request });
  }

  async function updatePriceFlag(review: Review, attendeeId: string, clear: boolean) {
    if (flagBusy) return;
    setFlagBusy(attendeeId);
    setFlagError(undefined);
    try {
      const result = await apiFetch(`${prefix}/bookings/${encodeURIComponent(review.booking_id)}/manage`, {
        method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({ attendee_id: attendeeId, version: review.version, action: clear ? "clear_price_flag" : "flag_price",
          reason: clear ? "Price flag cleared by staff" : "Attendee price flagged for correction" }),
      });
      if (!result.ok) {
        const body = await result.json().catch(() => ({}));
        if (body.error === "version_conflict") {
          refreshAfterUpdate(review.booking_reference);
          throw new Error(t("ใบจองมีการเปลี่ยนแปลง ระบบโหลดใหม่แล้ว ให้ลองอีกครั้ง", "The booking changed. It has been refreshed. Try again."));
        }
        throw new Error(t("บันทึกธงราคาไม่สำเร็จ", "Could not save the price flag."));
      }
      if (!clear) openEditor(review.booking_reference, { action: "correct_price", attendeeId });
      refreshAfterUpdate(review.booking_reference);
    } catch (error) {
      setFlagError({ reference: review.booking_reference, text: error instanceof Error ? error.message : t("บันทึกธงราคาไม่สำเร็จ", "Could not save the price flag.") });
    } finally {
      setFlagBusy("");
    }
  }

  useEffect(() => {
    if (refresh > 0) onSummaryRefresh();
  }, [refresh]);

  useEffect(() => {
    if (!open) return;
    const request = new AbortController();
    setLoadFailed(false);
    const params = new URLSearchParams({ offset: String(offset), sort });
    if (reference) params.set("reference", reference);
    void fetchRef.current(`${prefix}/review-queue?${params}`, { signal: request.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const result = await response.json();
        if (!request.signal.aborted) {
          setRows(result.reviews);
          setLoadedReference(reference);
          setNext(result.next_offset);
          if (scrollToBooking.current) {
            scrollToBooking.current = false;
            sectionRef.current?.scrollIntoView({ block: "start" });
          }
        }
      }).catch(() => { if (!request.signal.aborted) setLoadFailed(true); });
    return () => request.abort();
  }, [open, offset, prefix, reference, refresh, sort]);

  const matchingRows = reference ? rows?.filter(row => row.booking_reference === reference) : rows;
  const visibleRows = loadedReference === reference || matchingRows?.length ? matchingRows : undefined;
  return (
    <section id="paid-review-queue" ref={sectionRef} className="registration-admin-section registration-admin-review scroll-mt-20">
      <RegistrationSectionHeader tone="review" title={t("ใบจองและตรวจสลิป", "Bookings & Slip Review")}
        subtitle={summary
          ? t(`รอตรวจสลิป ${pendingCount} ใบจอง · ยังไม่ส่งสลิป ${Number(summary.awaiting_payment_attendees)} คน`,
              `${pendingCount} bookings to review · ${Number(summary.awaiting_payment_attendees)} attendees awaiting payment`)
          : t("ตรวจสลิปและยืนยันการชำระเงิน", "Review slips and confirm payments")} open={open} onToggle={()=>setOpen(!open)}
        indicators={<>{pendingCount>0&&<span className="registration-slip-state" data-slip-tone="pending"><FileClock size={15}/>{pendingCount} {t("รอตรวจ","to review")}</span>}{warningCount>0&&<span className="registration-payment-flag"><Flag size={14} fill="currentColor"/>{warningCount} {t("มีปัญหา","flagged")}</span>}{summaryUnavailable&&<span className="text-xs text-rose-700">{t("ข้อมูลอาจไม่ล่าสุด","Refresh unavailable")}</span>}</>}
        actions={<button type="button" className={toolbarControl} onClick={showFullQueue}>{t("โหลดคิวทั้งหมดใหม่", "Refresh full queue")}</button>} />
      {open && <div className="registration-section-content space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <form className={`flex min-w-0 items-center gap-1.5 ${reference ? "flex-[1_1_18rem] sm:max-w-lg" : "flex-[1_1_8rem] sm:max-w-xs"}`} onSubmit={(event) => {
            event.preventDefault();
            setRows(undefined);
            setReference(referenceDraft.trim().toLowerCase());
            setFocusedReference("");
            setOffset(0);
            setRefresh((value) => value + 1);
          }}>
            <input name="reference" aria-label={bookingLabel} placeholder={bookingLabel}
              className={`${toolbarControl} min-w-0 flex-1`} maxLength={36}
              value={referenceDraft} onChange={(event) => setReferenceDraft(event.target.value)} />
            <button type="submit" aria-label={t("ค้นหาใบจอง", "Find booking")} className={toolbarControl}>
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>
            {reference && <button type="button" onClick={showFullQueue}
              className={`${toolbarControl} registration-admin-control-primary shrink-0 whitespace-nowrap`}>
              {t("กลับไปคิวทั้งหมด", "Show all reviews")}
            </button>}
          </form>
          <select aria-label={t("เรียงลำดับคิว", "Sort review queue")} value={sort} className={toolbarControl}
            onChange={(event) => {
              setSort(event.target.value === "asc" ? "asc" : "desc");
              setOffset(0);
            }}>
            <option value="desc">{t("ใหม่สุดก่อน", "Newest first")}</option>
            <option value="asc">{t("เก่าสุดก่อน", "Oldest first")}</option>
          </select>
          <button type="button" aria-expanded={toolsOpen} aria-controls={toolsId} onClick={() => setToolsOpen(!toolsOpen)}
            className={`${toolbarControl} ml-auto`}>
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" /> {t("เครื่องมือ", "Tools")}
          </button>
        </div>
        {reference && <p className="break-all text-xs text-slate-600">
          {t("กำลังดูเฉพาะใบจอง", "Showing only booking")} {reference}
        </p>}
        <div id={toolsId} hidden={!toolsOpen} className="space-y-2 rounded-lg border border-slate-200 bg-white p-2">
          <div className="flex flex-wrap gap-1">
            {([
              ["download", t("ดาวน์โหลด", "Download")],
              ["dashboard", t("สรุปการจอง", "Dashboard")],
              ["dates",t("ตรวจวันที่โอนย้อนหลัง","Reconcile transfer dates")],
            ] as const).map(([value, label]) => (
              <button key={value} type="button" aria-pressed={tool === value} onClick={() => setTool(tool === value ? null : value)}
                className={toolbarControl}>
                {label}
              </button>
            ))}
          </div>
          <div hidden={tool !== "download"}>
            <PaidTransferReportExport key={eventId} eventId={eventId} apiFetch={apiFetch} language={language} />
          </div>
          <div hidden={tool !== "dates"}><SlipDateReconciliation prefix={prefix} apiFetch={apiFetch} language={language}/></div>
          <div hidden={tool !== "dashboard"} className="text-sm">
            {summaryError && <p role="alert" className="text-rose-700">{t("โหลดสรุปการจองไม่สำเร็จ", "Could not load booking totals.")}</p>}
            {summary && <div className="flex flex-wrap gap-x-4 gap-y-1 px-2 py-1">
              <span>{t("รอตรวจสลิป", "To review")} <strong>{Number(summary.pending_review_bookings ?? 0)}</strong></span>
              <span>{t("ยืนยันแล้ว", "Confirmed")} <strong>{Number(summary.confirmed_bookings ?? 0)}</strong></span>
              <span>{t("ผู้เข้าร่วม", "Attendees")} <strong>{Number(summary.attendees ?? 0)}</strong></span>
            </div>}
          </div>
        </div>
        {loadFailed && <p role="alert" className="text-red-700">{t("โหลดคิวตรวจสลิปไม่สำเร็จ", "Could not load the review queue.")}</p>}
        {uploadedBooking && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
          {t("แนบสลิปแล้ว ใบจองเข้าคิวรอตรวจ", "Slip uploaded. The booking is awaiting review.")} {uploadedBooking}
        </p>}
        {!visibleRows && !loadFailed && <p role="status">{t("กำลังโหลดคิวตรวจสลิป…", "Loading reviews…")}</p>}
        {visibleRows?.length === 0 && <p>{reference
          ? t("ไม่พบใบจองสำหรับเลขอ้างอิงนี้", "No booking found for this reference.")
          : t("ไม่มีสลิปรอตรวจ", "No payment slips awaiting review.")}</p>}
        {visibleRows && visibleRows.length > 0 && <div className="grid gap-1.5">{visibleRows.map((review) => {
          const path=prefix+"/bookings/"+encodeURIComponent(review.booking_id);
          const customerName = `${review.customer_first_name} ${review.customer_last_name}`.trim() || review.customer_email;
          const bookingStatus = getRosterStatus(review.booking_state === "awaiting_payment" &&
            (elapsedDeadlines[review.booking_id] === review.due_ms || review.due_ms <= Date.now()) ? "expired" : review.booking_state);
          const canUpload = bookingStatus === "awaiting_payment" ||
            review.booking_state === "verification_pending" || review.cash_confirmed || review.balance_due_minor > 0;
          const scannedTotal = scannedSlipTotal(review.proofs.map(proof => proof.scan?.amountMinor));
          const isSupporting = review.booking_state === "confirmed" && review.balance_due_minor === 0;
          const hasSurplus = (review.surplus_minor ?? 0) > 0;
          const hasBalanceAction = hasSurplus || review.balance_due_minor > 0;
          const scanMismatch = !isSupporting && scannedTotal != null && scannedTotal !== (review.balance_due_minor || review.total_minor);
          const hasFlag = review.payment_warning || scanMismatch || review.attendees.some(attendee => attendee.price_flagged);
          return <details key={review.booking_id} open={reference ? true : undefined} onToggle={event => {
            if (event.target !== event.currentTarget) return;
            const expanded = event.currentTarget.open;
            setOpenReviewIds(current => {
              if (current.has(review.booking_id) === expanded) return current;
              const next = new Set(current);
              if (expanded) next.add(review.booking_id);
              else next.delete(review.booking_id);
              return next;
            });
          }}
            className={`paid-review-item group/review rounded-lg border border-slate-200 ${hasBalanceAction ? hasSurplus ? "border-l-4 border-l-violet-500" : "border-l-4 border-l-rose-500" : ""}`} data-payment-warning={hasFlag?"true":undefined}>
            <summary className="grid min-h-10 cursor-pointer list-none grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)_auto_auto] items-center gap-2 rounded-lg px-2.5 py-2 text-sm focus-visible:outline-2 focus-visible:outline-emerald-600 sm:gap-4 sm:px-3 [&::-webkit-details-marker]:hidden">
              <span className="flex min-w-0 items-start gap-1.5 font-semibold text-slate-900">
                {hasFlag && <Flag className="mt-0.5 size-4 shrink-0 text-rose-600 fill-rose-600" aria-label={t("ต้องตรวจสอบการชำระเงิน", "Payment needs review")} />}
                <span className="min-w-0">
                  {review.attendees.length ? review.attendees.map(attendee => <span key={attendee.id} className="block break-words leading-snug">{attendee.name || t("ไม่ระบุชื่อ", "Unnamed attendee")}</span>) : <span className="text-slate-500">{t("ไม่มีผู้เข้าร่วม", "No attendees")}</span>}
                  <span className="mt-0.5 block text-xs font-normal text-slate-500">{t(`${review.attendee_count} คน`, `${review.attendee_count} attendees`)} · {review.booking_reference}</span>
                </span>
              </span>
              <span className="min-w-0 space-y-1">
                <span className="flex flex-wrap items-center gap-1">
                  <PaymentBalanceTag surplus={review.surplus_minor} due={review.balance_due_minor} language={language} />
                  {(!hasBalanceAction || review.attempt_id) && <SlipStatus review={review} language={language} />}
                  {hasFlag&&<span className="registration-payment-flag">{scanMismatch || review.amount_mismatch?t("ยอดไม่ตรง","Amount mismatch"):t("ต้องตรวจสอบ","Needs review")}</span>}
                </span>
                <BookingPaymentDeadline status={bookingStatus} dueMs={review.due_ms} language={language}
                  onExpired={() => setElapsedDeadlines(current => ({ ...current, [review.booking_id]: review.due_ms }))} />
              </span>
              <span className="whitespace-nowrap text-right font-semibold tabular-nums text-slate-900">{money.format(review.total_minor/100)}</span>
              <ChevronDown className="h-4 w-4 text-slate-500 group-open/review:rotate-180" aria-hidden="true" />
            </summary>
            <div className="paid-review-details border-t border-slate-200 p-2.5 text-sm">
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <RegistrationStatusTag status={bookingStatus} language={language} />
                  {review.attempt_id && bookingStatus !== "verification_pending" &&
                    <RegistrationStatusTag status="verification_pending" language={language} />}
                  {!review.attempt_id && review.balance_due_minor > 0 &&
                    <span className="registration-status-tag" data-registration-status="awaiting_payment">
                      {t("รอชำระส่วนต่าง", "Additional payment due")}
                    </span>}
                  <span className="wrap-anywhere text-slate-600">{bookingLabel} {review.booking_reference}</span>
                  <PaymentBalanceTag surplus={review.surplus_minor} due={review.balance_due_minor} language={language} />
                </div>
                <BookingContact review={review} name={customerName} language={language} apiFetch={apiFetch} onOpenCustomer={onOpenCustomer} />
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                  <p className="font-semibold text-slate-900">
                    {t(`ผู้เข้าร่วมในใบจองนี้ (${review.attendee_count} คน)`, `Attendees in this booking (${review.attendee_count})`)}
                  </p>
                  {review.attendees.length ? (
                    <table className="mt-1 w-full table-fixed text-left text-slate-700">
                      <thead className="text-xs text-slate-600">
                        <tr>
                          <th scope="col" className="w-[38%] py-1 pr-2">{t("ชื่อ", "Name")}</th>
                          <th scope="col" className="py-1 pr-2">{t("ประเภทบัตร", "Ticket category")}</th>
                          <th scope="col" className="w-[7rem] py-1 text-right">{t("ราคาต่อคน", "Price per person")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {review.attendees.map(attendee => <tr key={attendee.id} className={`border-t border-slate-200 align-top ${attendee.price_flagged ? "bg-rose-50" : ""}`}>
                          <td className="wrap-anywhere py-1 pr-2 font-medium">
                            {attendee.name}
                            {review.booking_state !== "cancelled" && review.payment_state !== "refunded" ?
                              <AttendeePhoneEditor key={review.version} phone={attendee.phone} language={language}
                                onSave={async phone => {
                                  const response = await apiFetch(path + "/manage", {
                                    method: "POST",
                                    headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
                                    body: JSON.stringify({ action: "set_attendee_phone", version: review.version,
                                      attendee_id: attendee.id, attendee_phone: phone, reason: "Updated attendee personal contact" }),
                                  });
                                  if (!response.ok) {
                                    const failure = await response.json().catch(() => ({}));
                                    if (failure.error === "version_conflict") refreshAfterUpdate(review.booking_reference);
                                    throw new Error(t("บันทึกเบอร์ไม่ได้ กรุณาลองอีกครั้ง", "Could not save the number. Try again."));
                                  }
                                  refreshAfterUpdate(review.booking_reference);
                                }} /> : attendee.phone && <p className="text-xs text-slate-600">{attendee.phone}</p>}
                            {attendee.price_flagged && <span className="block text-xs text-rose-800">{t("ต้องแก้ราคา", "Price flagged")}</span>}
                          </td>
                          <td className="wrap-anywhere py-1 pr-2">{attendee.category_label}</td>
                          <td className="wrap-anywhere py-1 text-right font-semibold tabular-nums">
                            {money.format(attendee.unit_minor / 100)}
                            {(review.cash_confirmed || attendee.price_flagged) && <div className="flex flex-wrap justify-end gap-1">
                              {review.cash_confirmed && <button type="button" className="inline-flex size-7 items-center justify-center rounded text-rose-700 hover:bg-rose-100 focus-visible:outline-2"
                                aria-label={t(`แก้ราคาที่ปักธง · ${attendee.name}`, `Flag or correct price · ${attendee.name}`)}
                                title={attendee.price_flagged ? t("แก้ราคาที่ปักธง", "Correct flagged price") : t("ปักธงราคาที่ผิด", "Flag incorrect price")}
                                disabled={!!flagBusy}
                                onClick={() => attendee.price_flagged
                                  ? openEditor(review.booking_reference, { action: "correct_price", attendeeId: attendee.id })
                                  : void updatePriceFlag(review, attendee.id, false)}>
                                <Flag className={`size-4 ${attendee.price_flagged ? "fill-current" : ""}`} aria-hidden="true" />
                              </button>}
                              {attendee.price_flagged && <button type="button" className="registration-admin-control inline-flex items-center gap-1 text-rose-700"
                                aria-label={t(`เอาธงออก · ${attendee.name}`, `Clear price flag · ${attendee.name}`)}
                                title={t("เอาธงออก", "Clear price flag")} disabled={!!flagBusy}
                                onClick={() => void updatePriceFlag(review, attendee.id, true)}>
                                <FlagOff className="size-4" aria-hidden="true" />{t("เอาธงออก","Clear flag")}
                              </button>}
                            </div>}
                          </td>
                        </tr>)}
                      </tbody>
                    </table>
                  ) : <p className="text-slate-600">{t("ไม่มีรายชื่อผู้เข้าร่วมให้แสดง", "No attendee names to display.")}</p>}
                  {flagError?.reference === review.booking_reference && <p role="alert" className="mt-1 text-sm text-rose-800">{flagError.text}</p>}
                </div>
                <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-0.5 wrap-anywhere text-slate-700 [&>dt]:text-slate-600">
                  <dt>{t("ยอดรวมใบจอง", "Booking total")}</dt>
                  <dd className="font-semibold">{money.format(review.total_minor / 100)}</dd>
                  {!!review.verified_cash_minor && <>
                    <dt>{t("ยอดรับที่ตรวจสอบแล้ว", "Verified payments received")}</dt>
                    <dd className="font-semibold">{money.format(review.verified_cash_minor / 100)}</dd>
                  </>}
                  {review.coupon_code && review.coupon_discount_minor != null && <>
                    <dt>{t("คูปอง", "Coupon")}</dt>
                    <dd className="font-semibold">{review.coupon_code} · −{money.format(review.coupon_discount_minor / 100)}</dd>
                  </>}
                  {review.balance_due_minor > 0 && <><dt>{t("ยอดชำระเพิ่ม", "Additional amount due")}</dt>
                    <dd className="flex flex-wrap items-center gap-2 font-semibold">{money.format(review.balance_due_minor / 100)}
                      {!review.proofs.length && <button type="button" className={toolbarControl}
                        onClick={() => openEditor(review.booking_reference, { action: "payment_notice" })}>
                        <Send className="size-4" aria-hidden="true" />{t("แจ้งยอดให้ผู้จอง", "Notify customer")}
                      </button>}
                    </dd></>}
                  {review.proofs.length === 1 && review.claimed_minor != null && <>
                    <dt>{t("ยอดที่ลูกค้าแจ้ง", "Reported amount")}</dt>
                    <dd className={review.claimed_minor === (review.booking_state === "confirmed" ? review.balance_due_minor : review.total_minor) ? "font-semibold text-emerald-700" : "font-semibold text-rose-700"}>
                      {money.format(review.claimed_minor / 100)}
                    </dd>
                  </>}
                  {review.proofs.length === 1 && review.claimed_transfer_ms != null && <>
                    <dt>{t("เวลาโอนที่แจ้ง", "Reported transfer time")}</dt><dd>{dateTime.format(review.claimed_transfer_ms)}</dd>
                  </>}
                  {review.created_ms != null && <>
                    <dt>{t("ส่งสลิปเมื่อ", "Slip submitted")}</dt><dd>{dateTime.format(review.created_ms)}</dd>
                  </>}
                  {review.receiver_name && <>
                    <dt>{t("บัญชีรับเงิน", "Receiving account")}</dt><dd>{review.receiver_name}</dd>
                  </>}
                  {review.proofs.length === 1 && review.claimed_payer_name && <>
                    <dt>{t("ชื่อผู้โอนที่อ่านจากสลิป", "Payer name read from the slip")}</dt><dd>{review.claimed_payer_name}</dd>
                  </>}
                  {review.proofs.length === 1 && review.claimed_reference && <>
                    <dt>{t("เลขอ้างอิงสลิป", "Slip reference")}</dt><dd>{review.claimed_reference}</dd>
                  </>}
                  <dt>{t("งาน", "Event")}</dt><dd>{review.event_name}</dd>
                  <dt>{t("ลงทะเบียนเมื่อ", "Booked at")}</dt><dd>{dateTime.format(review.booking_created_ms)}</dd>
                </dl>
                <details className="rounded-lg border border-slate-200" open={editingBooking === review.booking_reference}
                  onToggle={event => {
                    const isOpen = event.currentTarget.open;
                    setEditingBooking(current => isOpen ? review.booking_reference :
                      current === review.booking_reference ? "" : current);
                  }}>
                  <summary className="cursor-pointer px-2.5 py-2 font-semibold text-blue-700">
                    {t("แก้ไขใบจอง", "Edit booking")}
                  </summary>
                  {editingBooking === review.booking_reference && <div className="px-2.5 pb-2.5">
                    <PaidBookingOperations eventId={eventId} apiFetch={apiFetch} language={language}
                      bookingReference={review.booking_reference} version={review.version}
                      request={editRequest?.reference === review.booking_reference ? editRequest.request : undefined}
                      onChange={() => refreshAfterUpdate(review.booking_reference)} />
                  </div>}
                </details>
              </div>
              <div className="min-w-0 space-y-2">
                <div className="rounded-md border border-slate-200 px-2.5 py-1.5">
                  <p className="text-xs text-slate-600">{t("สลิปสำหรับผู้เข้าร่วมในใบจองนี้", "Payment slips for these attendees")}</p>
                  <p className="font-semibold break-words">{review.attendees.map(a=>a.name).filter(Boolean).join(" · ") || t("ไม่มีผู้เข้าร่วม", "No attendees")}</p>
                </div>
                <div className="grid gap-4">
                  {review.proofs.map((proof, index) => {
                    const url = path + "/proofs/" + encodeURIComponent(proof.attempt_id);
                    const label = t(`สลิปใบที่ ${index + 1}`, `Slip ${index + 1}`);
                    return <div key={proof.attempt_id}><SlipImage url={url} label={label} language={language}/><div className="flex flex-wrap justify-between gap-2 py-1">
                      <span className="font-semibold text-blue-700 underline">
                        {label}
                      </span>
                      {proof.claimed_minor != null && <span className="ml-2">{money.format(proof.claimed_minor / 100)}</span>}
                    </div><CorrectSlipAmount key={review.version} attemptId={proof.attempt_id} amount={proof.claimed_minor} version={review.version} path={path} apiFetch={apiFetch} language={language} onUpdated={()=>refreshAfterUpdate(review.booking_reference)}/></div>;
                  })}
                </div>
                {review.attempt_id && <ReviewForm key={review.version} review={review} path={path} apiFetch={apiFetch} language={language}
                  active={reference === review.booking_reference || openReviewIds.has(review.booking_id)}
                  onUpdated={() => refreshAfterUpdate(review.booking_reference)} />}
                {review.previous_proofs.length > 0 && <>
                  <p className="font-semibold">{t("สลิปก่อนหน้า", "Previous slips")}</p>
                  <ul className="grid gap-1.5">
                    {review.previous_proofs.map((proof, index) => {
                      const amount = proof.observed_minor ?? proof.claimed_minor;
                      const status = proof.supporting ? t("หลักฐานประกอบ", "Supporting evidence") : proof.status === "verified" ? t("ตรวจแล้ว", "Reviewed") :
                        proof.status === "rejected" ? t("ปฏิเสธแล้ว", "Rejected") : t("ส่งแล้ว", "Submitted");
                      return <li key={proof.attempt_id}>
                        <SlipImage url={path + "/proofs/" + encodeURIComponent(proof.attempt_id)} label={t(`สลิปก่อนหน้า ${index + 1}`,`Previous slip ${index + 1}`)} language={language}/>
                        <div className="flex flex-wrap justify-between gap-2 py-1 font-semibold"><span>{status}</span>{amount != null && <span>{money.format(amount / 100)}</span>}</div>
                        {proof.status==="verified"&&review.booking_state==="confirmed"&&<CorrectSlipAmount verified key={"amount-"+review.version} attemptId={proof.attempt_id} amount={proof.claimed_minor??proof.observed_minor} version={review.version} path={path} apiFetch={apiFetch} language={language} onUpdated={()=>refreshAfterUpdate(review.booking_reference)}/>}
                        {proof.status==="verified"&&review.booking_state==="confirmed"&&<RevokeSlip key={review.version} attemptId={proof.attempt_id} version={review.version} path={path} apiFetch={apiFetch} language={language} onUpdated={()=>refreshAfterUpdate(review.booking_reference)}/>}
                        {proof.supporting && review.balance_due_minor > 0 && <ApplySupportingSlip
                          key={review.version} attemptId={proof.attempt_id} claimedMinor={proof.claimed_minor}
                          balance={review.balance_due_minor} version={review.version} path={path} apiFetch={apiFetch}
                          language={language} onUpdated={() => refreshAfterUpdate(review.booking_reference)} />}
                      </li>;
                    })}
                  </ul>
                </>}
                {canUpload && <details>
                    <summary className="registration-admin-control paid-slip-staff-submit cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                      <UploadCloud className="h-4 w-4" aria-hidden="true" /> {review.attempt_id || review.previous_proofs.length ? t("แนบสลิปเพิ่มแทนลูกค้า", "Add another slip for customer") : t("อัปโหลดสลิปแทนลูกค้า", "Upload slip for customer")}
                    </summary>
                    <div className="mt-2 space-y-2">
                      <p className="text-slate-600">{t("แนบภาพเพื่อส่งเข้าคิวรอตรวจ ระบบจะอ่านยอดและเวลาโอนให้", "Attach the slip for automatic reading and review.")}</p>
                      <PaidProofForm key={review.version} staff locale={language} path={path} version={review.version}
                        paymentMode={review.payment_mode} onSubmitted={() => {
                          setUploadedBooking(review.booking_reference);
                          refreshAfterUpdate(review.booking_reference);
                        }}
                        submitRequest={async (url, init) => {
                          const response = await apiFetch(url, init);
                          const result = await response.json().catch(() => ({}));
                          if (!response.ok) throw new Error(result.error || "proof_unavailable");
                          return result;
                        }} />
                    </div>
                  </details>}
              </div>
            </div>
          </details>;
        })}</div>}
        {visibleRows && !reference && (offset > 0 || next != null) && <div className="flex gap-2 text-sm">
          {offset > 0 && <button type="button" className={toolbarControl} onClick={() => setOffset(Math.max(0, offset - 20))}>{t("ก่อนหน้า", "Previous")}</button>}
          {next != null && <button type="button" className={toolbarControl} onClick={() => setOffset(next)}>{t("ถัดไป", "Next")}</button>}
        </div>}
      </div>}
    </section>
  );
}
