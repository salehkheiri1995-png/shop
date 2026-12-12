import { toEnDigits } from "@/lib/format";

export type SmsProviderId = "sandbox" | "kavenegar" | "melipayamak" | "smsir" | "ippanel";

export type SmsConfig = {
  otpEnabled: boolean;
  sandbox: boolean;
  provider: SmsProviderId;
  apiKey: string;
  template: string;
  sender: string;
  ready: boolean;
};

/**
 * نرمال‌سازی شماره موبایل ایران به فرمت استاندارد 09xxxxxxxxx
 */
export function normalizeIranPhone(raw: string): string {
  const digits = toEnDigits(raw).replace(/[^\d+]/g, "");
  if (digits.startsWith("+98")) return `0${digits.slice(3)}`;
  if (digits.startsWith("0098")) return `0${digits.slice(4)}`;
  if (digits.startsWith("98") && digits.length === 12) return `0${digits.slice(2)}`;
  if (digits.startsWith("9") && digits.length === 10) return `0${digits}`;
  return digits;
}

export function isValidIranPhone(raw: string): boolean {
  return /^09\d{9}$/.test(normalizeIranPhone(raw));
}

export function resolveSmsConfig(s: Record<string, string>): SmsConfig {
  const isProd = process.env.NODE_ENV === "production";
  const allowSandbox = !isProd && process.env.ALLOW_OTP_SANDBOX !== "false";
  const otpEnabled = (s.otp_login_enabled ?? (isProd ? "false" : "true")) !== "false";
  // در محیط Production حالت Sandbox (نمایش کد تایید روی صفحه) به صورت سخت‌گیرانه غیرفعال است!
  const sandbox = allowSandbox && (s.otp_sandbox ?? "true") === "true";
  const rawProvider = (s.sms_provider || "sandbox") as SmsProviderId;
  const provider: SmsProviderId = ["sandbox", "kavenegar", "melipayamak", "smsir", "ippanel"].includes(rawProvider)
    ? rawProvider
    : "sandbox";
  const apiKey = (s.sms_api_key || process.env.SMS_API_KEY || "").trim();
  const template = (s.sms_template || process.env.SMS_TEMPLATE || "").trim();
  const sender = (s.sms_sender || process.env.SMS_SENDER || "").trim();

  const ready = otpEnabled && ((allowSandbox && sandbox) || (provider !== "sandbox" && Boolean(apiKey)));

  return { otpEnabled, sandbox, provider, apiKey, template, sender, ready };
}

export type SendOtpResult =
  | { ok: true; sandboxCode?: string }
  | { ok: false; error: string };

/**
 * ارسال کد تایید یک‌بار مصرف (OTP) از طریق پنل پیامکی انتخاب‌شده یا حالت آزمایشی
 */
export async function sendOtpSms(
  phone: string,
  code: string,
  settings: Record<string, string>
): Promise<SendOtpResult> {
  const cfg = resolveSmsConfig(settings);
  if (!cfg.otpEnabled) {
    return { ok: false, error: "ورود با شماره موبایل در تنظیمات فروشگاه غیرفعال است." };
  }

  // حالت آزمایشی (Sandbox) فقط در محیط لوکال/توسعه مجاز است و هرگز در Production اجرا نمی‌شود
  if (cfg.sandbox || cfg.provider === "sandbox") {
    if (process.env.NODE_ENV === "production") {
      return {
        ok: false,
        error: "پنل پیامک واقعی هنوز توسط مدیر سایت پیکربندی نشده است. لطفاً با ایمیل وارد شوید.",
      };
    }
    console.info(`[OTP-SANDBOX] Phone: ${phone} | Code: ${code}`);
    return { ok: true, sandboxCode: code };
  }

  if (!cfg.apiKey) {
    return {
      ok: false,
      error: "کلید API پنل پیامکی هنوز در تنظیمات مدیریت وارد نشده است.",
    };
  }

  try {
    if (cfg.provider === "kavenegar") {
      // مستندات کاوه‌نگار: verify/lookup
      const template = cfg.template || "verify";
      const url = `https://api.kavenegar.com/v1/${encodeURIComponent(cfg.apiKey)}/verify/lookup.json?receptor=${encodeURIComponent(phone)}&token=${encodeURIComponent(code)}&template=${encodeURIComponent(template)}`;
      const res = await fetch(url, { method: "GET", cache: "no-store" });
      if (!res.ok) return { ok: false, error: "خطا در ارسال پیامک از طریق کاوه‌نگار" };
      return { ok: true };
    }

    if (cfg.provider === "smsir") {
      // مستندات SMS.ir v1 verify
      const templateId = Number(cfg.template) || 0;
      const res = await fetch("https://api.sms.ir/v1/send/verify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "x-api-key": cfg.apiKey,
        },
        body: JSON.stringify({
          mobile: phone,
          templateId,
          parameters: [{ name: "CODE", value: code }],
        }),
      });
      if (!res.ok) return { ok: false, error: "خطا در ارسال پیامک از طریق SMS.ir" };
      return { ok: true };
    }

    if (cfg.provider === "melipayamak") {
      // مستندات ملی‌پیامک (shared/otp)
      const res = await fetch(`https://console.melipayamak.com/api/send/shared/${encodeURIComponent(cfg.apiKey)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bodyId: Number(cfg.template) || cfg.template,
          to: phone,
          args: [code],
        }),
      });
      if (!res.ok) return { ok: false, error: "خطا در ارسال پیامک از طریق ملی‌پیامک" };
      return { ok: true };
    }

    if (cfg.provider === "ippanel") {
      // مستندات IPPanel / FarazSMS pattern
      const res = await fetch("https://api2.ippanel.com/api/v1/sms/pattern/normal/send", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: cfg.apiKey,
        },
        body: JSON.stringify({
          code: cfg.template,
          sender: cfg.sender,
          recipient: phone,
          variable: { "verification-code": code, code },
        }),
      });
      if (!res.ok) return { ok: false, error: "خطا در ارسال پیامک از طریق IPPanel / فرازاس‌ام‌اس" };
      return { ok: true };
    }

    return { ok: false, error: "سرویس‌دهنده پیامک پشتیبانی نمی‌شود" };
  } catch {
    return { ok: false, error: "عدم دسترسی به سرور پنل پیامک؛ لطفاً لحظاتی بعد تلاش کنید" };
  }
}
