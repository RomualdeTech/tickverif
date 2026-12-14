import { NextResponse } from "next/server";

type VerifyPayload = {
  couponName: string;
  couponCode: string;
  amount: string;
  purchaseDate: string;
  purchaseTime: string;
  result: "VALIDE" | "INVALIDE";
  reason?: string;
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as VerifyPayload;

    const {
      couponName,
      couponCode,
      amount,
      purchaseDate,
      purchaseTime,
      result,
      reason,
    } = body;

    // Validation minimale côté serveur
    if (!couponName || !couponCode || !purchaseDate || !purchaseTime) {
      return NextResponse.json(
        { error: "Champs obligatoires manquants." },
        { status: 400 },
      );
    }

    const serviceId = process.env.EMAILJS_SERVICE_ID;
    const templateId = process.env.EMAILJS_TEMPLATE_ID;
    const publicKey = process.env.EMAILJS_PUBLIC_KEY;
    const privateKey = process.env.EMAILJS_PRIVATE_KEY;
    const toEmail = process.env.VERIFICATION_EMAIL_TO;

    if (!serviceId || !templateId || !publicKey || !toEmail) {
      return NextResponse.json(
        { error: "Configuration EmailJS incomplète côté serveur." },
        { status: 503 },
      );
    }

    const verifiedAt = new Date().toLocaleString("fr-FR", {
      dateStyle: "full",
      timeStyle: "short",
    });

    const emailjsResponse = await fetch(
      "https://api.emailjs.com/api/v1.0/email/send",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          service_id: serviceId,
          template_id: templateId,
          user_id: publicKey,
          ...(privateKey ? { accessToken: privateKey } : {}),
          template_params: {
            to_email: toEmail,
            coupon_name: couponName,
            coupon_code: couponCode,
            amount: amount || "—",
            purchase_date: purchaseDate,
            purchase_time: purchaseTime,
            verified_at: verifiedAt,
            result,
            reason: reason || "",
          },
        }),
      },
    );

    if (!emailjsResponse.ok) {
      const errorText = await emailjsResponse.text();
      console.error("EmailJS error:", errorText);
      return NextResponse.json(
        { error: "Échec de l’envoi de l’email." },
        { status: 502 },
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Verify route error:", error);
    return NextResponse.json(
      { error: "Erreur interne." },
      { status: 500 },
    );
  }
}