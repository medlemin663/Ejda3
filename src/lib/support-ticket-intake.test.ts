import { describe, expect, it } from "vitest";
import { validateSupportTicketInput } from "./support-ticket-intake";

describe("support ticket intake", () => {
  it("accepts a complaint with reference", () => {
    expect(
      validateSupportTicketInput({
        type: "complaint",
        subject: "تأخير طلب",
        body: "الطلب لم يصل منذ يومين",
        relatedReference: "TM-ABC",
      }),
    ).toEqual([]);
  });

  it("rejects empty subject/body", () => {
    expect(
      validateSupportTicketInput({ type: "inquiry", subject: "  ", body: "" }),
    ).toEqual(expect.arrayContaining(["subject_required", "body_required"]));
  });
});
