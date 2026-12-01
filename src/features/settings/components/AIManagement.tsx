import { useAdminCopy } from "../../../lib/adminWorkspaceCopy";
import {useEffect,useState} from "react";
import {Cpu,RefreshCw,ShieldCheck} from "lucide-react";
import type { LlmUsageSummary } from "../../../types";

type ModelFields = Record<"global_llm_model" | "admin_agent_model" | "slip_model" | "translation_model", string>;
type UsagePeriod = {
  request_count: number | string;
  prompt_tokens: number | string;
  completion_tokens: number | string;
  total_tokens: number | string;
  estimated_cost_usd: number | string;
  unknown_cost_count: number | string;
};
type ManagementData = {
  configured: boolean;
  owner: boolean;
  models: ModelFields;
  defaults: { slip_model: string; translation_model: string; embedding_model: string };
  grants: string[];
  admins: { id: string; name: string }[];
  events: { id: string; name: string; model: string }[];
  usage: LlmUsageSummary;
  details: {
    daily: Array<UsagePeriod & { period: string }>;
    monthly: Array<UsagePeriod & { period: string }>;
    sources: Array<UsagePeriod & { source: string }>;
    recent: Array<Omit<UsagePeriod, "estimated_cost_usd"> & {
      id: string; event_id: string | null; source: string; model: string; created_at: string;
      estimated_cost_usd: number | string | null;
    }>;
  };
};
type ProviderBalance = {
  account: { balance: number } | null;
  key: { usage: number; limit: number | null; remaining: number | null } | null;
};
type Props={apiFetch:(input:RequestInfo|URL,init?:RequestInit)=>Promise<Response>;language:string;llmModels:{id:string}[];onModelsChanged:()=>Promise<void>};
export function AIManagement({apiFetch,language,llmModels,onModelsChanged}:Props){
  const ui = useAdminCopy();
 const t=(th:string,en:string)=>language==="th"?th:en;
 const [data,setData]=useState<ManagementData|null>(null),[balance,setBalance]=useState<ProviderBalance|null>(null),[models,setModels]=useState<Record<string,string>>({}),[grants,setGrants]=useState<string[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(""),[balanceError,setBalanceError]=useState("");
 async function load(){setBusy(true);setError("");try{const r=await apiFetch("/api/ai-management");const d=await r.json();if(!r.ok)throw Error(d.error);setData(d);setModels(d.models);setGrants(d.grants);setBalanceError("");setBalance(null);if(!d.configured)return;const b=await apiFetch("/api/ai-management/balance");const v=await b.json();if(b.ok)setBalance(v);else setBalanceError(v.error);}catch(e){setError(String(e));}finally{setBusy(false);}}
 useEffect(()=>{void load();},[]);
 async function save(){setBusy(true);setError("");try{const r=await apiFetch("/api/ai-management",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({global_llm_model:models.global_llm_model,admin_agent_model:models.admin_agent_model,ai_slip_model:models.slip_model,ai_translation_model:models.translation_model,...(data?.owner?{grants}:{})})});if(!r.ok)throw Error((await r.json()).error);await onModelsChanged();await load();}catch(e){setError(String(e));setBusy(false);}}
 const number=(n:number|string|undefined)=>Number(n||0).toLocaleString();
 const usd=(amount:number|string|null|undefined)=>amount == null ? "—" : "$"+Number(amount).toFixed(4);
 const cost=(amount:number|string|null|undefined,unknown:number|string|undefined)=>{
   if (Number(unknown) === 0 || unknown === undefined) return usd(amount);
   return `${usd(amount)} · ${number(unknown)} ${t("ไม่ทราบค่าใช้จ่าย","unknown")}`;
 };
 const usage=data?.usage?.overall;
 const [period,setPeriod]=useState<"daily"|"monthly">("daily");
 const [eventId,setEventId]=useState(""),[eventModel,setEventModel]=useState("");
 const [notice,setNotice]=useState("");
 const trend=(data?.details?.[period]||[]).slice().reverse();
 const peak=Math.max(1,...trend.map(r=>Number(r.total_tokens||0)));
 async function saveEvent(){setBusy(true);setError("");setNotice("");try{const r=await apiFetch("/api/ai-management",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({event_model:{id:eventId,model:eventModel}})});if(!r.ok)throw Error((await r.json()).error);await onModelsChanged();await load();setNotice(t("บันทึกโมเดลอีเวนต์แล้ว","Event model saved"));}catch(e){setError(String(e));setBusy(false);}}

 return <div className="space-y-4"><section className="surface-panel rounded-2xl p-4 space-y-3">
 <div className="flex flex-wrap justify-between items-center gap-2"><h2 className="font-semibold text-lg flex items-center gap-2"><Cpu size={20}/> {ui("AI Management")}</h2><button className="registration-admin-control" disabled={busy} onClick={()=>void load()}><RefreshCw size={16}/>{t("รีเฟรช","Refresh")}</button></div>
 {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
 <h3 className="font-semibold">OpenRouter</h3><p>{data?.configured?t("API Key ตั้งค่าแล้วบน Server","API key configured on server"):t("ยังไม่ได้ตั้ง API Key","API key not configured")}</p><p className="text-sm">{t("จัดการคีย์ใน Railway Variables: OPENROUTER_API_KEY (ไม่แสดงคีย์ใน Browser)","Manage the key in Railway Variables: OPENROUTER_API_KEY (never exposed to browser)")}</p><a className="underline" href="https://openrouter.ai/settings/credits" target="_blank" rel="noreferrer">{ui("OpenRouter Credits")}</a>
 <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">{[[t("เครดิตคงเหลือ","Provider balance"),usd(balance?.account?.balance)],[t("ค่าใช้จ่ายที่บันทึก","Recorded organization cost"),cost(usage?.estimated_cost_usd,usage?.unknown_cost_count)],[t("Token เข้า","Input tokens"),number(usage?.prompt_tokens)],[t("Token ออก","Output tokens"),number(usage?.completion_tokens)]].map(([label,value])=><div key={label} className="surface-subpanel rounded-xl p-3"><p className="text-sm">{label}</p><strong className="text-xl">{value}</strong></div>)}</div>
 <p className="text-sm">{t("การใช้ API key","API key usage")} {usd(balance?.key?.usage)} · {t("วงเงิน","Limit")} {balance?.key?.limit === null ? t("ไม่จำกัด","Unlimited") : usd(balance?.key?.limit)} · {t("วงเงินคงเหลือ","Remaining limit")} {usd(balance?.key?.remaining)}</p>
 {balanceError&&<p className="text-sm">{balanceError}</p>}<p className="text-xs">{t("เครดิตแสดงยอดทั้งบัญชี ส่วนค่าใช้จ่ายในแอปแสดงเฉพาะรายการที่ผูกกับอีเวนต์ขององค์กร","Provider balance covers the entire account. Recorded app usage covers this organization’s event-attributed records.")}</p></section>
 {data&&<><section className="surface-panel rounded-2xl p-4 space-y-3"><h3 className="font-semibold">{t("กำหนดโมเดล","Model assignment")}</h3>
 {Object.entries({global_llm_model:"Chatbot default",admin_agent_model:"Admin Agent",slip_model:"Slip Scanner",translation_model:"Event Translation"}).map(([key,label])=><label key={key} className="block text-sm">{label}<input className="registration-admin-control w-full mt-1" list="ai-management-models" value={models[key]||""} onChange={e=>setModels(old=>({...old,[key]:e.target.value}))} placeholder={key === "slip_model" || key === "translation_model" ? data.defaults[key] : ui("Inherit default")}/></label>)}<datalist id="ai-management-models">{llmModels.map(m=><option key={m.id} value={m.id}/>)}</datalist>
 <p className="text-sm">{t("โมเดล Embedding จาก Server","Server embedding model")} {data.defaults.embedding_model}</p>
 <div className="border-t pt-3 space-y-2"><h4 className="font-semibold">{t("โมเดลเฉพาะอีเวนต์","Event model override")}</h4><select className="registration-admin-control w-full" value={eventId} onChange={e=>{setEventId(e.target.value);setEventModel(data.events.find(x=>x.id===e.target.value)?.model||"");}}><option value="">{t("เลือกอีเวนต์","Select event")}</option>{data.events.map(e=><option key={e.id} value={e.id}>{e.name}</option>)}</select>{eventId&&<><input className="registration-admin-control w-full" list="ai-management-models" value={eventModel} placeholder={ui("Inherit default")} onChange={e=>setEventModel(e.target.value)}/><button className="registration-admin-control" disabled={busy} onClick={()=>void saveEvent()}>{t("บันทึกโมเดลอีเวนต์","Save event model")}</button></>}</div>
 </section><section className="surface-panel rounded-2xl p-4 space-y-2"><h3 className="font-semibold">{t("การใช้งานแยกโมเดล","Recorded usage by model")}</h3><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr>{["Model","Requests","Input","Output","USD"].map(x=><th key={x} className="text-left p-2">{x}</th>)}</tr></thead><tbody>{(data.usage.overall_models||[]).map(m=><tr key={m.provider+m.model}>{[m.model,number(m.request_count),number(m.prompt_tokens),number(m.completion_tokens),cost(m.estimated_cost_usd,m.unknown_cost_count)].map((x,i)=><td key={i} className="p-2">{x}</td>)}</tr>)}</tbody></table></div></section>
 <section className="surface-panel rounded-2xl p-4 space-y-3"><div className="flex justify-between flex-wrap gap-2"><h3 className="font-semibold">{t("แนวโน้มการใช้ Token (เวลาไทย)","Token usage trend (Thailand time)")}</h3><select className="registration-admin-control" value={period} onChange={e=>setPeriod(e.target.value as "daily"|"monthly")}><option value="daily">{t("รายวัน (31 วันที่มีการใช้)","Daily (31 active days)")}</option><option value="monthly">{t("รายเดือน (12 เดือนที่มีการใช้)","Monthly (12 active months)")}</option></select></div>
 {trend.length===0&&<p>{t("ยังไม่มีข้อมูล","No recorded usage")}</p>}
 {trend.map(r=><div key={r.period} className="grid grid-cols-[6.5rem_minmax(0,1fr)_auto] gap-2 items-center text-xs"><span>{r.period}</span><div className="flex h-4 rounded overflow-hidden bg-slate-200"><div className="bg-blue-600" style={{width:100*Number(r.prompt_tokens)/peak+"%"}}/><div className="bg-emerald-500" style={{width:100*Number(r.completion_tokens)/peak+"%"}}/></div><span>{number(r.total_tokens)} · {cost(r.estimated_cost_usd,r.unknown_cost_count)}</span></div>)}<p className="text-xs">{ui("🔵 Input · 🟢 Output")}</p>
 </section><section className="surface-panel rounded-2xl p-4 space-y-2"><h3 className="font-semibold">{t("ค่าใช้จ่ายแยกตามฟังก์ชัน","Usage by function")}</h3><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr>{["Source","Requests","Input","Output","USD"].map(x=><th key={x} className="text-left p-2">{x}</th>)}</tr></thead><tbody>{(data.details?.sources||[]).map(r=><tr key={r.source}>{[r.source,number(r.request_count),number(r.prompt_tokens),number(r.completion_tokens),cost(r.estimated_cost_usd,r.unknown_cost_count)].map((x,i)=><td key={i} className="p-2">{x}</td>)}</tr>)}</tbody></table></div></section>
 <section className="surface-panel rounded-2xl p-4 space-y-2"><h3 className="font-semibold">{t("ประวัติการใช้งานล่าสุด 100 รายการ","Latest 100 usage records")}</h3><div className="overflow-x-auto"><table className="w-full text-xs"><thead><tr>{["Time (ICT)","Event","Source","Model","Input","Output","USD"].map(x=><th key={x} className="text-left p-2">{x}</th>)}</tr></thead><tbody>{(data.details?.recent||[]).map(r=><tr key={r.id}>{[new Date(/Z$|[+-]\d\d:?\d\d$/.test(String(r.created_at))?r.created_at:String(r.created_at).replace(" ","T")+"Z").toLocaleString("en-GB",{timeZone:"Asia/Bangkok"}),data.events.find(e=>e.id===r.event_id)?.name||r.event_id||"—",r.source,r.model,number(r.prompt_tokens),number(r.completion_tokens),r.estimated_cost_usd === null ? t("ไม่ทราบ","Unknown") : usd(r.estimated_cost_usd)].map((x,i)=><td key={i} className="p-2">{x}</td>)}</tr>)}</tbody></table></div></section>
 {data.owner&&<section className="surface-panel rounded-2xl p-4 space-y-2"><h3 className="font-semibold flex gap-2"><ShieldCheck size={20}/> {t("สิทธิ์เข้าถึง","Access control")}</h3><p className="text-sm">{t("Owner เท่านั้นโดยค่าเริ่มต้น เลือก Admin ที่ได้รับสิทธิ์บริหาร AI เป็นกรณีพิเศษ","Owner only by default. Grant AI management to specific unrestricted admins.")}</p>{data.admins.map(a=><label key={a.id} className="flex items-center gap-2"><input type="checkbox" checked={grants.includes(a.id)} onChange={e=>setGrants(old=>e.target.checked?[...old,a.id]:old.filter(id=>id!==a.id))}/>{a.name}</label>)}</section>}
 <button className="registration-admin-control registration-admin-control-primary" disabled={busy} onClick={()=>void save()}>{t("บันทึก AI Management","Save AI Management")}</button></>}
 </div>;
}
