import test from "node:test";
import assert from "node:assert/strict";
import {
  draft,
  parse,
  example,
  seed,
  update,
  usage,
  validate,
  day,
} from "../services/mock";
test("Limits and whitespace", () => {
  const d = seed();
  assert.equal(validate("  \n", d), "empty");
  assert.equal(validate("а".repeat(40001), d), "long");
  assert.equal(validate("а".repeat(40000), d), undefined);
  assert.equal(
    validate("ok", { ...d, requests: Array(10).fill(day()) }),
    "limit",
  );
});
test("Transcript, explicit decisions and missing data", () => {
  const str = "  " + example + "  ";
  const { meeting, tasks } = parse(draft(str));
  assert.equal(meeting.transcript, str);
  assert.deepEqual(meeting.speakers, ["Анна"]);
  assert.equal(meeting.keyDecisions.length, 1);
  assert.equal(meeting.openQuestions.length, 1);
  assert.equal(tasks.length, 2);
  assert.equal(tasks[0].assignee, "Илья");
  assert.equal(tasks[0].deadlineText, "до пятницы");
  assert.equal(tasks[0].dueDate, null);
  assert.equal(tasks[1].assignee, null);
  assert.equal(tasks[1].deadlineText, null);
  assert.equal(
    parse(draft("Обсудили запуск. Возможно, начнём завтра.")).tasks.length,
    0,
  );
});
test("Retry, automatic tasks, edit and cascade", () => {
  const m = draft(example);
  let d = update(seed(), { type: "start", meeting: m });
  d = update(d, { type: "start", meeting: m });
  assert.equal(d.meetings.length, 4);
  d = update(d, { type: "finish", ...parse(m) });
  assert.equal(usage(d).processed, 1);

  assert.equal(d.tasks.filter((x) => x.confirmed).length, 5);
  d = update(d, { type: "save", task: { ...d.tasks[3], status: "done" } });
  assert.equal(d.tasks[3].status, "done");
  d = update(d, { type: "remove", id: m.id });
  assert.equal(d.tasks.length, 3);
});
test("Hyphens in titles do not create an assignee", () => {
  assert.equal(parse(draft("Дизайн-ревью приложения")).tasks.length, 0);
  const rows = seed().tasks;
  assert.deepEqual(
    rows.map((t) => t.assignee),
    ["Анна", "Михаил", "Елена"],
  );
  assert.deepEqual(
    rows.map((t) => t.dueDate),
    [day(), day(1), day(2)],
  );
});
test("Local plan and summary length are independent", () => {
  const d = update(seed(), { type: "plan", plan: "Pro", period: "year" });
  assert.equal(usage(d).limit, 150);
  assert.equal(
    validate("ok", { ...d, requests: Array(10).fill(day()) }),
    undefined,
  );
  const m = draft("Заметка\n" + "Содержание обсуждения. ".repeat(120));
  assert.equal(parse({ ...m, mode: "Fast" }).meeting.summary.length, 180);
  assert.equal(parse({ ...m, mode: "Max" }).meeting.summary.length, 1800);
});
test("Plan quotas count only this calendar month", () => {
  const d = seed();
  d.requests = [...Array(4).fill(day()), "2000-01-01", "1999-12-31"];
  assert.equal(usage(d).month, 4);
  assert.equal(validate("ok", d), undefined);
  d.requests.push(day());
  assert.equal(validate("ok", d), "limit");
  assert.equal(
    usage(update(d, { type: "plan", plan: "Business", period: "month" })).limit,
    500,
  );
});

import { taskDate, urgency } from "../services/taskDates";
test("Relative deadlines use the meeting day, with no guesses for vague dates", () => {
  const task = { ...seed().tasks[0], dueDate: null, deadlineText: "до среды" };
  assert.equal(taskDate(task, "2026-12-21T12:00:00"), "2026-12-23");
  assert.equal(
    taskDate({ ...task, deadlineText: "до пятницы" }, "2026-12-26T12:00:00"),
    "2027-01-01",
  );
  assert.equal(
    taskDate(
      { ...task, deadlineText: "на следующей неделе" },
      "2026-12-21T12:00:00",
    ),
    null,
  );
  assert.equal(urgency(task, day(-1)), "late");
  assert.equal(urgency(task, day(1)), "urgent");
  assert.equal(urgency({ ...task, status: "done" }, day(-1)), "done");
});
test("A failed analysis consumes no monthly allowance", () => {
  const m = draft(example);
  const data = update(seed(), { type: "start", meeting: m });
  const failed = update(data, {
    type: "finish",
    meeting: { ...m, status: "Failed" },
    tasks: [],
  });
  assert.equal(usage(failed).month, 0);
  assert.equal(usage(update(failed, { type: "finish", ...parse(m) })).month, 1);
});

test("Weighted quota checks the selected mode before analysis",()=>{
 const d={...seed(),monthUsed:3.5,limit:5};
 assert.equal(validate("Test",d,"Fast"),undefined);
 assert.equal(validate("Test",d,"Hight"),undefined);
 assert.equal(validate("Test",d,"Max"),"limit");
});