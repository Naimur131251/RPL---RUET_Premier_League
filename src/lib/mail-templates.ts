/**
 * Branded HTML email templates (verification mails).
 *
 * Email-client reality shapes everything here: table layout, inline
 * styles only, no JavaScript, no external CSS, and no dependence on
 * images (many clients block them) — the design is carried entirely
 * by the app's colors (navy / gold / crimson) and text, so it looks
 * right even with images off. Every template is sent together with
 * its plain-text twin via sendMail's multipart support.
 */

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const FONT = "'Hind Siliguri','Noto Sans Bengali',Arial,Helvetica,sans-serif";

function layout(bodyRows: string): string {
  return `<!DOCTYPE html>
<html lang="bn">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>RPL — RUET Premier League</title>
</head>
<body style="margin:0;padding:0;background-color:#e8edf4;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#e8edf4;">
  <tr>
    <td align="center" style="padding:24px 12px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #d7dee9;">
        <tr>
          <td align="center" style="background-color:#0a1931;padding:26px 24px 20px;">
            <div style="font-family:${FONT};font-size:30px;font-weight:800;letter-spacing:4px;color:#facc15;line-height:1;">RPL</div>
            <div style="font-family:${FONT};font-size:12px;letter-spacing:2px;color:#ffffff;opacity:0.85;padding-top:6px;">RUET PREMIER LEAGUE</div>
          </td>
        </tr>
        ${bodyRows}
        <tr>
          <td align="center" style="padding:18px 32px 26px;">
            <div style="font-family:${FONT};font-size:12px;line-height:1.7;color:#8494ab;">
              এই মেইলটি RPL Tournament Management System থেকে পাঠানো হয়েছে।<br />
              আপনি এই অ্যাকাউন্ট তৈরি না করে থাকলে মেইলটি উপেক্ষা করুন।
            </div>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
}

/** Registration email-verification CODE mail (the 6-digit OTP). */
export function verificationCodeEmailHtml(code: string): string {
  return layout(`
        <tr>
          <td align="center" style="padding:30px 32px 6px;">
            <div style="font-family:${FONT};font-size:20px;font-weight:700;color:#0a1931;">ইমেইল যাচাইকরণ কোড</div>
            <div style="font-family:${FONT};font-size:14px;line-height:1.7;color:#5b6b82;padding-top:8px;">
              RPL Tournament Management System-এ নিবন্ধন সম্পূর্ণ করতে নিচের কোডটি ব্যবহার করুন:
            </div>
          </td>
        </tr>
        <tr>
          <td align="center" style="padding:18px 32px 6px;">
            <table role="presentation" cellpadding="0" cellspacing="0">
              <tr>
                <td align="center" style="background-color:#0f2547;border-radius:12px;padding:16px 34px;">
                  <span style="font-family:'Courier New',monospace;font-size:34px;font-weight:700;letter-spacing:10px;color:#facc15;">${escapeHtml(code)}</span>
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td align="center" style="padding:14px 32px 8px;">
            <div style="font-family:${FONT};font-size:13px;line-height:1.7;color:#5b6b82;">
              কোডটি <strong style="color:#d91e2a;">৫ মিনিট</strong> পর্যন্ত কার্যকর থাকবে।<br />
              কোডটি কারো সাথে শেয়ার করবেন না।
            </div>
          </td>
        </tr>`);
}

/** Forgot-PIN mail (Pack 9) — the email-OTP "forget-password" code. */
export function pinResetEmailHtml(code: string): string {
  return layout(`
        <tr>
          <td align="center" style="padding:30px 32px 6px;">
            <div style="font-family:${FONT};font-size:20px;font-weight:700;color:#0a1931;">পিন রিসেট কোড</div>
            <div style="font-family:${FONT};font-size:14px;line-height:1.7;color:#5b6b82;padding-top:8px;">
              RPL Tournament Management System-এ আপনার পিন রিসেট করতে নিচের কোডটি ব্যবহার করুন:
            </div>
          </td>
        </tr>
        <tr>
          <td align="center" style="padding:18px 32px 6px;">
            <table role="presentation" cellpadding="0" cellspacing="0">
              <tr>
                <td align="center" style="background-color:#0f2547;border-radius:12px;padding:16px 34px;">
                  <span style="font-family:'Courier New',monospace;font-size:34px;font-weight:700;letter-spacing:10px;color:#facc15;">${escapeHtml(code)}</span>
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td align="center" style="padding:14px 32px 8px;">
            <div style="font-family:${FONT};font-size:13px;line-height:1.7;color:#5b6b82;">
              কোডটি <strong style="color:#d91e2a;">৫ মিনিট</strong> পর্যন্ত কার্যকর থাকবে।<br />
              আপনি পিন রিসেটের অনুরোধ না করে থাকলে এই মেইলটি উপেক্ষা করুন — আপনার পিন আগেরটাই থাকবে।
            </div>
          </td>
        </tr>`);
}

/** Link-based verification mail (Better Auth core fallback flow). */
export function verificationLinkEmailHtml(options: {
  name: string;
  url: string;
}): string {
  const url = escapeHtml(options.url);
  return layout(`
        <tr>
          <td align="center" style="padding:30px 32px 6px;">
            <div style="font-family:${FONT};font-size:20px;font-weight:700;color:#0a1931;">স্বাগতম, ${escapeHtml(options.name)}!</div>
            <div style="font-family:${FONT};font-size:14px;line-height:1.7;color:#5b6b82;padding-top:8px;">
              RPL Tournament Management System-এ আপনার ইমেইল যাচাই করতে নিচের বোতামে চাপ দিন:
            </div>
          </td>
        </tr>
        <tr>
          <td align="center" style="padding:20px 32px 8px;">
            <table role="presentation" cellpadding="0" cellspacing="0">
              <tr>
                <td align="center" style="background-color:#d91e2a;border-radius:999px;">
                  <a href="${url}" style="display:inline-block;font-family:${FONT};font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;padding:13px 34px;">ইমেইল যাচাই করুন</a>
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td align="center" style="padding:12px 32px 8px;">
            <div style="font-family:${FONT};font-size:13px;line-height:1.7;color:#5b6b82;">
              লিংকটি <strong style="color:#d91e2a;">১ ঘণ্টা</strong> পর্যন্ত কার্যকর থাকবে।<br />
              বোতাম কাজ না করলে এই লিংকটি ব্রাউজারে খুলুন:<br />
              <a href="${url}" style="color:#0f2547;word-break:break-all;">${url}</a>
            </div>
          </td>
        </tr>`);
}
