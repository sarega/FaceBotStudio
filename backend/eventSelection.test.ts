import assert from "node:assert/strict";
import test from "node:test";

import {
  optionalEventList, sharedFeeAnswer,
  buildEventSelectedMessage,
  buildEventQuickReplies,
  buildEventSelectionPrompt,
  CHANGE_EVENT_QUICK_REPLY,
  getFacebookEventQuickReplyText,
  isChangeEventCommand,
  matchEventSelection,
  resolveEventMenuTurn,
} from "./eventSelection";

const events = [
  { id: "evt_1", name: "งานไทย" },
  { id: "evt_2", name: "English Summit" },
];

test("matches bilingual event selection and renders bilingual prompts", () => {
  assert.equal(matchEventSelection("2", events)?.id, "evt_2");
  assert.equal(matchEventSelection("งาน 1", events)?.id, "evt_1");
  assert.equal(matchEventSelection("english summit", events)?.id, "evt_2");
  assert.equal(isChangeEventCommand("เปลี่ยนงาน"), true);
  assert.equal(isChangeEventCommand("change event"), true);
  assert.match(buildEventSelectionPrompt(events), /กรุณาเลือกงาน/);
  assert.match(buildEventSelectionPrompt(events), /Please choose/);
  assert.match(buildEventSelectedMessage("งานไทย"), /selected/);
});

test("event selection replies in the latest customer's language", () => {
  assert.match(buildEventSelectionPrompt(events, "Which event can I join?"), /^Please choose/);
  assert.doesNotMatch(buildEventSelectionPrompt(events, "Which event can I join?"), /กรุณาเลือกงาน/);
  assert.match(buildEventSelectionPrompt(events, "จะไปงานไหนได้บ้าง"), /^กรุณาเลือกงาน/);
  assert.doesNotMatch(buildEventSelectionPrompt(events, "จะไปงานไหนได้บ้าง"), /Please choose/);
  assert.match(buildEventSelectionPrompt(events, "イベントを変更したい"), /^お問い合わせのイベント/);
  assert.match(buildEventSelectionPrompt(events, "¿Qué eventos hay?"), /^Elija el evento/);
  assert.match(buildEventSelectionPrompt(events, "请选择活动"), /^请选择/);
  assert.match(buildEventSelectionPrompt(events, "행사를 선택"), /^문의하실/);
});

test("selected event language follows the latest message, not the event title", () => {
  assert.equal(buildEventSelectedMessage("งานไทย", "Please select event 1"), "งานไทย selected. Please send your question.");
  assert.match(buildEventSelectedMessage("English Summit", "เลือกงานนี้"), /^เลือก English Summit แล้ว/);
  assert.match(buildEventSelectedMessage("งานไทย", "1"), /selected/);
});

test("numbered event choices use the displayed order and resume the original request", () => {
  const request = "สนใจลงทะเบียนค่ะ";
  assert.deepEqual(resolveEventMenuTurn(request, events), { kind: "menu", request });
  const pending = { event_id: "evt_1", menu_json: JSON.stringify({
    eventIds: ["evt_1", "evt_2"], request, expiresAt: Date.now() + 60_000,
  }) };
  for (const reply of ["2", "ข้อ 2 ค่ะ", "๒", "２", "สอง", "เอาอันที่สองครับ", "English Summit"]) {
    assert.deepEqual(resolveEventMenuTurn(reply, [...events].reverse(), pending), {
      kind: "chosen", event: events[1], request,
    });
  }
  assert.deepEqual(resolveEventMenuTurn("2", [events[0]], pending), { kind: "menu", request });
  assert.deepEqual(resolveEventMenuTurn("3", events, pending), { kind: "clarify", request });
  const selected = { event_id: "evt_2", menu_json: null };
  assert.deepEqual(resolveEventMenuTurn("1", events, selected), { kind: "continue", eventId: "evt_2" });
  assert.deepEqual(resolveEventMenuTurn("เปลี่ยนงาน", events, selected), { kind: "alternatives", eventIds: ["evt_1", "evt_2"], previousEventId: "evt_2" });
  assert.deepEqual(resolveEventMenuTurn("2", events), { kind: "menu", request: "" });
});

test("Messenger answers general openings and routes distinctive Thai place names without a tap", () => {
  const candidates = [
    { id: "center", name: "งานสมาธิที่เซ็นเตอร์กรุงเทพฯ", messengerLabel: "งานกรุงเทพ" },
    { id: "pathum", name: "งานสมาธิและกิจกรรมสำหรับผู้เริ่มต้น", messengerLabel: "งานปทุมบุรี", venueName: "ศูนย์สมาธิ ปทุมบุรี" },
  ];
  const request = "ขอลงทะเบียนค่ะ";
  const pending = { event_id: "center", menu_json: JSON.stringify({
    eventIds: ["center", "pathum"], request, expiresAt: Date.now() + 60_000,
  }) };
  assert.deepEqual(resolveEventMenuTurn("สวัสดีค่ะ", candidates), { kind: "general" });
  assert.deepEqual(resolveEventMenuTurn("อยากรู้ว่าสมาธิคืออะไร", candidates, pending), { kind: "general" });
  assert.deepEqual(resolveEventMenuTurn(request, candidates), { kind: "menu", request });
  assert.deepEqual(resolveEventMenuTurn(request, candidates, pending), { kind: "clarify", request });
  for (const place of ["กรุงเทพ", "งานกรุงเทพครับ"]) {
    assert.deepEqual(resolveEventMenuTurn(place, candidates, pending), { kind: "chosen", event: candidates[0], request });
  }
  assert.deepEqual(resolveEventMenuTurn("ปทุมบุรีค่ะ", candidates, pending), { kind: "chosen", event: candidates[1], request });
  const question = "จัดที่ปทุมบุรีใช่ไหมคะ";
  assert.deepEqual(resolveEventMenuTurn(question, candidates, pending), { kind: "chosen", event: candidates[1], request: question });
  assert.deepEqual(resolveEventMenuTurn("กรุงเทพหรือปทุมบุรี", candidates, pending), { kind: "clarify", request });
  const selected = { event_id: "pathum", menu_json: null };
  assert.deepEqual(resolveEventMenuTurn("กรุงเทพหรือปทุมบุรี", candidates, selected), { kind: "continue", eventId: "pathum" });
  assert.deepEqual(resolveEventMenuTurn("เดินทางยังไงคะ", candidates, selected), { kind: "continue", eventId: "pathum" });
  assert.deepEqual(resolveEventMenuTurn("ฉันชื่อ สมชาย กรุงเทพ", candidates, selected), { kind: "continue", eventId: "pathum" });
});

test("Messenger buttons use the saved menu and ignore taps from obsolete menus", () => {
  const token = "aa444528-80a5-4c21-83b2-37234ed29593";
  const request = "ขอลงทะเบียน";
  const buttons = buildEventQuickReplies(events, token);
  const stored = { event_id: events[0].id, menu_json: JSON.stringify({
    token, eventIds: events.map(event => event.id), request, expiresAt: Date.now() + 60_000,
  }) };
  assert.equal(getFacebookEventQuickReplyText({ quick_reply: buttons[1] }), buttons[1].payload);
  assert.deepEqual(resolveEventMenuTurn(buttons[1].payload, [...events].reverse(), stored), {
    kind: "chosen", event: events[1], request,
  });
  assert.deepEqual(resolveEventMenuTurn(buttons[1].payload, events, { event_id: events[0].id, menu_json: null }), {
    kind: "ignore",
  });
  assert.deepEqual(resolveEventMenuTurn(CHANGE_EVENT_QUICK_REPLY, events, { event_id: events[1].id, menu_json: null }), {
    kind: "alternatives", eventIds: ["evt_1", "evt_2"], previousEventId: "evt_2",
  });
  const many = buildEventQuickReplies(Array.from({ length: 15 }, (_, i) => ({
    id: String(i), name: "งานสมาธิและกิจกรรมที่ปราณบุรี🏖️",
  })), token);
  assert.equal(many.length, 13);
  assert.ok(many.every(button => button.title.length <= 20));
});

test("Messenger switches from the selected event on an explicit Thai question or registration request", () => {
  const candidates = [
    { id: "bangkok", name: "สัมผัสความสงบภายในกับสหจะโยคะ สมาธิ", messengerLabel: "สหจะโยคะ กทม.", venueName: "อาคารไทมส์ สแควร์" },
    { id: "pranburi", name: "กิจกรรมสหจะโยคะ สมาธิ ปราณบุรี", messengerLabel: "สหจะโยคะ ปราณบุรี" },
  ];
  const selected = { event_id: "bangkok", menu_json: null };
  for (const request of ["ขอทราบรายละเอียดกิจกรรมที่ปราณบุรีค่ะ", "ขอลง ปราณบุรีค่ะ", "เปลี่ยนไปงานปราณบุรีค่ะ"]) {
    assert.deepEqual(resolveEventMenuTurn(request, candidates, selected), {
      kind: "chosen", event: candidates[1], request,
    });
  }
  assert.deepEqual(resolveEventMenuTurn("บ้านฉันอยู่ปราณบุรี", candidates, selected), {
    kind: "continue", eventId: "bangkok",
  });
});

test("Messenger keeps the selected event while resolving another venue from five events", () => {
  const [first, second] = events;
  const selected = { event_id: first.id, menu_json: null };
  assert.deepEqual(resolveEventMenuTurn("งั้นขออีกที่แทนค่ะ", events, selected), {
    kind: "chosen", event: second, request: "",
  });
  const five = [...events, { id: "third", name: "Chiang Mai" }, { id: "fourth", name: "Phuket" }, { id: "fifth", name: "Krabi" }];
  const alternatives = five.slice(1).map(event => event.id);
  assert.deepEqual(resolveEventMenuTurn("งั้นขออีกที่แทนค่ะ", five, selected), {
    kind: "alternatives", eventIds: alternatives, previousEventId: first.id,
  });
  const pending = { ...selected, menu_json: JSON.stringify({
    eventIds: alternatives, request: "", expiresAt: Date.now() + 60_000, previousEventId: first.id,
  }) };
  assert.deepEqual(resolveEventMenuTurn("งานเดิมเริ่มกี่โมงคะ", five, pending), { kind: "continue", eventId: first.id });
  assert.deepEqual(resolveEventMenuTurn("2", [...five].reverse(), pending), { kind: "chosen", event: five[2], request: "" });
  assert.deepEqual(resolveEventMenuTurn("2", five.filter(event => event !== five[2]), pending), {
    kind: "alternatives", eventIds: [second.id, "fourth", "fifth"], previousEventId: first.id,
  });
  const expired = { ...pending, menu_json: JSON.stringify({
    eventIds: alternatives, request: "", expiresAt: 1, previousEventId: first.id,
  }) };
  assert.deepEqual(resolveEventMenuTurn("2", five, expired), {
    kind: "alternatives", eventIds: alternatives, previousEventId: first.id,
  });
});

test("short Messenger labels appear in buttons and the numbered menu without changing event names", () => {
  const labeled = [
    { id: "center", name: "งานสมาธิชื่อยาวที่เซ็นเตอร์กรุงเทพ", messengerLabel: "เซ็นเตอร์กรุงเทพ" },
    { id: "beach", name: "งานสมาธิชื่อยาวที่ปราณบุรี", messengerLabel: "ปราณบุรี" },
    events[1],
  ];
  const buttons = buildEventQuickReplies(labeled, "aa444528-80a5-4c21-83b2-37234ed29593");
  assert.deepEqual(buttons.map(button => button.title), ["เซ็นเตอร์กรุงเทพ", "ปราณบุรี", "3. English Summit"]);
  assert.match(buildEventSelectionPrompt(labeled, "ขอลงทะเบียน"), /1\. เซ็นเตอร์กรุงเทพ\n2\. ปราณบุรี/);
  assert.equal(matchEventSelection("ปราณบุรี", labeled)?.id, "beach");
  assert.equal(matchEventSelection("งานสมาธิชื่อยาวที่ปราณบุรี", labeled)?.id, "beach");
  assert.equal(matchEventSelection("ปราณบุรี", [...labeled, { id: "another", name: "Another", messengerLabel: "ปราณบุรี" }]), undefined);
});

test("page questions stay conversational before and after the optional list", () => {
  const active = [...events, { id: "third", name: "สหจะโยคะ กรุงเทพ" }];
  const pending = { event_id: active[0].id, menu_json: JSON.stringify({
    eventIds: active.map(event => event.id), request: "", expiresAt: Date.now() + 60_000,
  }) };
  for (const question of ["มีค่าใช้จ่ายไหม", "สหจะโยคะคืออะไร", "ฟรีมั้ยคะ", "เด็กเข้าร่วมได้ไหม", "จัดที่ไหน", "How much does it cost?"]) {
    assert.equal(resolveEventMenuTurn(question, active).kind, "general", question);
    assert.equal(resolveEventMenuTurn(question, active, pending).kind, "general", question);
  }
  assert.deepEqual(resolveEventMenuTurn("2", active, pending), { kind: "chosen", event: active[1], request: "" });
  assert.match(optionalEventList(active, "ฟรีไหม"), /2\. English Summit/);
  assert.doesNotMatch(optionalEventList(active, "ฟรีไหม"), /กรุณาเลือก|ตอบเป็นหมายเลข/);
});

test("only give a shared free answer when every activity explicitly supports it", () => {
  const free = { description: "เข้าร่วมฟรี", paid: false };
  const question = "มีค่าใช้จ่ายไหม";
  assert.match(sharedFeeAnswer(question, [free, free])!, /ไม่มีค่าใช้จ่าย/);
  for (const other of [{ ...free, paid: true }, { description: "ค่าอาหาร 500 บาท", paid: false }, { description: "", paid: false }]) {
    assert.equal(sharedFeeAnswer(question, [free, other]), undefined);
  }
  assert.equal(sharedFeeAnswer("ฟรีไหมและจัดที่ไหน", [free, free]), undefined);
});
