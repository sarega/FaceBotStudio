import test from "node:test";
import assert from "node:assert/strict";
import { filterSmsOffer, smsConsentQuestion } from "./publicSms";

test("disabled SMS preserves confirmation and removes offers", () => {
  const question = "ต้องการรับการแจ้งเตือน SMS ไหมคะ?";
  for (const space of [" ", "\n", ""]) {
    assert.equal(filterSmsOffer("สำเร็จค่ะ" + space + question, false, "", []), "สำเร็จค่ะ");
  }
  assert.equal(filterSmsOffer("Registered. Do you agree to receive SMS updates?", false, "", []), "Registered.");
  assert.equal(filterSmsOffer(question, true, "", []), question);
  assert.match(filterSmsOffer(question, false, "", ["R123"]), /R123/);
  assert.equal(filterSmsOffer("SMS reminders are unavailable.", false, "", []), "SMS reminders are unavailable.");
});

test("only explicit opt-in configuration adds a question", () => {
  assert.equal(smsConsentQuestion(false, true), "");
  assert.equal(smsConsentQuestion(false, false), "");
  assert.match(smsConsentQuestion(true, true), /ยินยอม/);
  assert.match(smsConsentQuestion(true, false), /Do you agree/);
});
