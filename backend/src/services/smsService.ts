import db from '../db.js';

export type SmsNotificationType =
  | 'ABSENT_ALERT'
  | 'RENT_REMINDER_1ST'
  | 'LATE_FEE_REMINDER'
  | 'MANUAL_TEST';

export interface SendGuardianSmsParams {
  studentId: number;
  notificationType: SmsNotificationType;
  eventDate: string; // YYYY-MM-DD (used for deduplication)
  monthYear?: string;
  message: string;
  forceTestMode?: boolean;
}

export interface SmsDispatchResult {
  studentId: number;
  status:
    | 'TEST_SIMULATED'
    | 'SENT'
    | 'FAILED'
    | 'SKIPPED_NO_CONSENT'
    | 'SKIPPED_UNVERIFIED'
    | 'SKIPPED_NO_GATEWAY'
    | 'SKIPPED_DUPLICATE';
  provider: string;
  detail: string;
}

function normalizeIndianMobile(raw: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  return digits ? `+${digits}` : '';
}

export async function dispatchGuardianSms(
  params: SendGuardianSmsParams
): Promise<SmsDispatchResult> {
  const { studentId, notificationType, eventDate, monthYear, message, forceTestMode } = params;

  // 1. Check duplicate notification for same student + type + eventDate
  const existing = db
    .prepare(
      `SELECT id, delivery_status FROM notification_logs WHERE student_id = ? AND notification_type = ? AND event_date = ?`
    )
    .get(studentId, notificationType, eventDate) as any;

  if (existing && notificationType !== 'MANUAL_TEST') {
    return {
      studentId,
      status: 'SKIPPED_DUPLICATE',
      provider: 'dedup-guard',
      detail: `Already logged for ${eventDate} (${existing.delivery_status}).`,
    };
  }

  // 2. Load student & guardian contact verification + consent
  const student = db
    .prepare(
      `SELECT id, name, father_name, father_mobile, guardian_verified, guardian_consent FROM students WHERE id = ?`
    )
    .get(studentId) as any;

  if (!student) {
    return {
      studentId,
      status: 'FAILED',
      provider: 'system',
      detail: 'Student record not found.',
    };
  }

  const config = db.prepare(`SELECT sms_test_mode FROM attendance_settings WHERE id = 1`).get() as any;
  const envProvider = (process.env.SMS_PROVIDER || 'test').toLowerCase();
  const isTestMode = Boolean(forceTestMode) || (config ? config.sms_test_mode === 1 : true) || envProvider === 'test';
  const apiKey = (process.env.SMS_API_KEY || '').trim();
  const senderId = (process.env.SMS_SENDER_ID || 'DEVNWS').trim();

  const logResult = (
    deliveryStatus: SmsDispatchResult['status'],
    provider: string,
    providerResponse: string
  ): SmsDispatchResult => {
    if (notificationType === 'MANUAL_TEST') {
      db.prepare(
        `
        INSERT INTO notification_logs (
          student_id, recipient_mobile, recipient_name, notification_type,
          event_date, month_year, message, provider, test_mode, delivery_status, provider_response
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(student_id, notification_type, event_date) DO UPDATE SET
          message = excluded.message,
          provider = excluded.provider,
          test_mode = excluded.test_mode,
          delivery_status = excluded.delivery_status,
          provider_response = excluded.provider_response,
          created_at = CURRENT_TIMESTAMP
        `
      ).run(
        studentId,
        student.father_mobile || '',
        student.father_name || 'Guardian',
        notificationType,
        eventDate,
        monthYear || eventDate.substring(0, 7),
        message,
        provider,
        isTestMode ? 1 : 0,
        deliveryStatus,
        providerResponse
      );
    } else {
      db.prepare(
        `
        INSERT OR IGNORE INTO notification_logs (
          student_id, recipient_mobile, recipient_name, notification_type,
          event_date, month_year, message, provider, test_mode, delivery_status, provider_response
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `
      ).run(
        studentId,
        student.father_mobile || '',
        student.father_name || 'Guardian',
        notificationType,
        eventDate,
        monthYear || eventDate.substring(0, 7),
        message,
        provider,
        isTestMode ? 1 : 0,
        deliveryStatus,
        providerResponse
      );
    }
    return { studentId, status: deliveryStatus, provider, detail: providerResponse };
  };

  // Strict consent and verification gates
  if (!student.father_mobile || Number(student.guardian_verified) !== 1) {
    return logResult(
      'SKIPPED_UNVERIFIED',
      envProvider,
      'Guardian contact mobile is not verified by admin.'
    );
  }
  if (Number(student.guardian_consent) !== 1) {
    return logResult(
      'SKIPPED_NO_CONSENT',
      envProvider,
      'Guardian SMS notification consent/opt-in is disabled.'
    );
  }

  // Test mode — never send real SMS or incur charges
  if (isTestMode) {
    return logResult(
      'TEST_SIMULATED',
      `${envProvider} (test-mode)`,
      `Safe test mode: SMS simulated to ${student.father_mobile} without external carrier call.`
    );
  }

  // Production mode checks real gateway configuration
  if (!apiKey) {
    return logResult(
      'SKIPPED_NO_GATEWAY',
      envProvider,
      'Production SMS blocked: SMS_API_KEY is not configured in environment variables.'
    );
  }

  const formattedMobile = normalizeIndianMobile(student.father_mobile);

  try {
    if (envProvider === 'msg91') {
      const resp = await fetch('https://control.msg91.com/api/v2/sendsms', {
        method: 'POST',
        headers: {
          authkey: apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sender: senderId,
          route: '4',
          country: '91',
          sms: [
            {
              message,
              to: [formattedMobile.replace(/^\+91/, '')],
            },
          ],
        }),
      });
      const bodyText = await resp.text();
      if (!resp.ok) {
        return logResult('FAILED', 'msg91', `HTTP ${resp.status}: ${bodyText}`);
      }
      return logResult('SENT', 'msg91', bodyText);
    }

    if (envProvider === 'twilio') {
      const [sid, authToken] = apiKey.split(':');
      if (!sid || !authToken) {
        return logResult(
          'SKIPPED_NO_GATEWAY',
          'twilio',
          'Invalid Twilio SMS_API_KEY format; expected ACCOUNT_SID:AUTH_TOKEN.'
        );
      }
      const form = new URLSearchParams({
        To: formattedMobile,
        From: senderId,
        Body: message,
      });
      const resp = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: 'Basic ' + Buffer.from(`${sid}:${authToken}`).toString('base64'),
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: form.toString(),
        }
      );
      const bodyText = await resp.text();
      if (!resp.ok) {
        return logResult('FAILED', 'twilio', `HTTP ${resp.status}: ${bodyText}`);
      }
      return logResult('SENT', 'twilio', bodyText);
    }

    return logResult(
      'SKIPPED_NO_GATEWAY',
      envProvider,
      `Unsupported SMS_PROVIDER '${envProvider}'. Use 'test', 'msg91', or 'twilio'.`
    );
  } catch (err: any) {
    return logResult('FAILED', envProvider, err.message || 'SMS gateway network error');
  }
}
