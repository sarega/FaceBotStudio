import assert from "node:assert/strict";
import { test } from "node:test";
import { readFacebookRegistrationSubmission } from "./facebookRegistration";

const customer = (text: string) => ({ role: "user" as const, parts: [{ text }] });
const bot = (text: string) => ({ role: "model" as const, parts: [{ text }] });
const request = customer("ขอลงทะเบียนที่ปทุมบุรีค่ะ");
const details = "สำลี ตัวอย่าง (ลี)๐๘๐-๐๐๐-๐๑๑๑";
const prompt = bot("ขอชื่อ-นามสกุลและเบอร์โทรศัพท์เพื่อลงทะเบียนค่ะ");

test("reads complete details after a registration request, preserving name spelling", () => {
  assert.deepEqual(readFacebookRegistrationSubmission(details, [request, prompt]), {
    first_name: "สำลี", last_name: "ตัวอย่าง", phone: "0800000111", email: undefined,
  });
});

test("requires registration intent and a matching prompt and rejects cancelled or incomplete submissions", () => {
  assert.equal(readFacebookRegistrationSubmission(details, [prompt]), null);
  assert.equal(readFacebookRegistrationSubmission(details, [request, bot("งานเริ่มบ่ายสองค่ะ")]), null);
  assert.equal(readFacebookRegistrationSubmission(details, [request, prompt, customer("ขอยกเลิกค่ะ")]), null);
  assert.equal(readFacebookRegistrationSubmission(details, [
    customer("ช่วยตรวจสอบว่าลงทะเบียนแล้วหรือยังคะ"),
    bot("ขอชื่อ-นามสกุลและเบอร์โทรสำหรับตรวจสอบการลงทะเบียนค่ะ"),
  ]), null);
  assert.equal(readFacebookRegistrationSubmission("สำลี ตัวอย่าง", [request, prompt]), null);
  assert.equal(readFacebookRegistrationSubmission("ใช่ค่ะ", [request, prompt]), null);
});

test("accepts confirmation for complete details collected by an earlier bot reply", () => {
  const confirmation = bot("ขอทวนชื่อ-นามสกุลและเบอร์โทร ถ้าถูกต้องแพรวจะลงทะเบียนให้ค่ะ");
  assert.equal(readFacebookRegistrationSubmission("ถูกต้องค่ะ", [request, prompt, customer(details), confirmation])?.phone, "0800000111");
});
